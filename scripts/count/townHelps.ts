import { breakfastTable, todays } from "@/src/game/sim/breakfast"
import { actOf, type Act } from "@/src/game/sim/acts"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { lacksFor } from "@/src/game/sim/generator"
import { generatorIn } from "@/src/sim/power"
import { isAsleep } from "@/src/sim/beds"
import { hasCart } from "@/src/sim/cart"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { keyCarriedBy } from "@/src/sim/keys"
import { allCarriedBy } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type Rect } from "@/src/sim/world"
import type { Does, More, Target } from "./bot"

/* What a bot sees to at the inn that only a game with a town has. */

const config = TOWN_CONFIG
/** They are asleep before, and see to who is leaving first. */
const BEGINS = 7 * 60 + 15

const boxAt = ({ x, y }: Place): Rect => ({
  ...{ x: x - 1, y: y - 1, width: 2, height: 2 },
})

const target = (
  does: Does,
  of: string,
  id: string,
  at: Rect,
  isIt: (act: Act) => boolean,
): Target => ({
  ...{ does, of, isUrgent: true },
  spots: [{ room: roomAt(innWorld, middleOf(at)), at }],
  can: (_, place, state) => {
    const act = actAt(state, id, place)
    return act !== null && isIt(act)
  },
})

/** They set out all of a box, and clear up after it. */
const breakfastFor = (state: WholeState, id: string): Target[] => {
  const town = state.town!
  const now = timeOf(state, config)
  const { carries, set, isOver } = todays(town, dayOf(now, config))
  const table = breakfastTable(innWorld)!
  const at = (place: Rect) =>
    target(
      "breakfast",
      "breakfast",
      id,
      place,
      (act) => act.kind === "breakfast",
    )
  if (carries !== undefined) return carries === id ? [at(table)] : []
  if (town.dishes && (!set || isOver)) return [at(table)]
  const isEmpty =
    allCarriedBy(state, id).length === 0 &&
    !hasCart(state, id) &&
    keyCarriedBy(state.keys, id) === undefined
  if (set || !isEmpty || minutesIntoDay(now, config) < BEGINS) return []
  const larder = Object.values(innWorld.rooms)
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "larder")!
  return [at(larder)]
}

/** A can of fuel, as soon as there is room for it. */
const fuelFor = (state: WholeState, id: string): Target[] => {
  const at = generatorIn(innWorld)?.area
  return at && lacksFor(state.town!, id) === null
    ? [target("event", "generator", id, at, (act) => act.kind === "refuel")]
    : []
}

/** What a guest has asked for: they have it, so it only has to be handed over. */
const favorFor = (state: WholeState, id: string): Target[] => {
  const { favor } = state.town!
  const guest = state.guests.find((each) => each.id === favor?.guest)
  if (!favor || favor.over || !guest || guest.room === null) return []
  if (guest.plan === "out" || isAsleep(guest)) return []
  const isIt = (act: Act) => act.kind === "give"
  return [target("wish", `favor ${guest.id}`, id, boxAt(guest.place), isIt)]
}

const actAt = (state: GameState, id: string, place: Place): Act | null => {
  const me = state.players.find((each) => each.id === id)!
  return actOf(innWorld, state as WholeState, { ...me, place }, config)
}

/** They hear out whoever has something to say as they pass by, as E does nothing else there. */
const talkTo = (state: WholeState, id: string): Target[] => {
  const { place } = state.players.find((each) => each.id === id)!
  const act = actAt(state, id, place)
  const isNow = (each: Act) => each.kind === "talk" || each.kind === "goOn"
  if (!act || !isNow(act)) return []
  return [target("desk", "a talk", id, boxAt(place), isNow)]
}

export const helpsInTown: More = {
  targets(state, id) {
    const whole = state as WholeState
    return [
      ...talkTo(whole, id),
      ...breakfastFor(whole, id),
      ...fuelFor(whole, id),
      ...favorFor(whole, id),
    ]
  },
  takesE: (state, id, place) => actAt(state, id, place) !== null,
}
