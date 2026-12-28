import {
  breakfastTable,
  HELP_THEMSELVES,
  todays,
} from "@/src/game/sim/breakfast"
import { actOf, type Act } from "@/src/game/sim/acts"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { lacksFor } from "@/src/game/sim/generator"
import { pieceIn } from "@/src/game/sim/places"
import { headsOf } from "@/src/game/sim/portions"
import { isToPick, stoveOf } from "@/src/game/sim/stove"
import { pickedOf } from "@/src/game/sim/tonight"
import type { Dish } from "@/src/sim/dinner"
import { generatorIn } from "@/src/sim/power"
import { isAsleep } from "@/src/sim/beds"
import { hasCart } from "@/src/sim/cart"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { keyCarriedBy } from "@/src/sim/keys"
import { allCarriedBy } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { worldOf } from "@/src/sim/wings"
import {
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import type { Does, More, Target } from "./bot"

/* What a bot sees to at the inn that only a game with a town has. */

const config = TOWN_CONFIG
/** They are asleep before, and see to who is leaving first. */
const BEGINS = 7 * 60 + 15

/** The inn as it stands, which has more rooms once the wing is open. */
export const innOf = (state: GameState): World => worldOf(innWorld, state)
/** With all that it can ever have, to tell in which room something is. */
export const WHOLE = worldOf(innWorld, {
  wings: Object.fromEntries(
    Object.keys(innWorld.wings ?? {}).map((id) => [id, { isOpen: true }]),
  ),
})

const boxAt = ({ x, y }: Place): Rect => ({
  ...{ x: x - 1, y: y - 1, width: 2, height: 2 },
})

/** What E would do for them where they are, or at some place. */
export const actAt = (
  state: GameState,
  id: string,
  place?: Place,
): Act | null => {
  const me = state.players.find((each) => each.id === id)!
  return actOf(
    ...([innOf(state), state as WholeState] as const),
    { ...me, ...(place && { place }) },
    config,
  )
}

const target = (
  does: Does,
  of: string,
  id: string,
  at: Rect,
  isIt: (act: Act) => boolean,
): Target => ({
  ...{ does, of, isUrgent: true },
  spots: [{ room: roomAt(WHOLE, middleOf(at)), at }],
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
  const table = breakfastTable(innOf(state))!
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
  const larder = Object.values(innOf(state).rooms)
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "larder")!
  return [at(larder)]
}

/**
 * What they would have for dinner: soup if there would be nothing left for the next day, and a
 * feast if there is still enough for two days after it.
 */
export const dinnerOf = (state: WholeState): Dish => {
  const { food, offers } = stoveOf(state, config)
  const heads = headsOf(state).length
  const leaves = (dish: Dish) => {
    const { portions, lacks } = offers.find((each) => each.dish === dish)!
    return lacks === null ? food - portions : -1
  }
  if (leaves("feast") >= 2 * heads) return "feast"
  return leaves("usual") >= heads ? "usual" : "soup"
}

/** They go to the stove once breakfast is over, if it is to be another than was picked. */
const dinnerFor = (state: WholeState, id: string): Target[] => {
  const minute = minutesIntoDay(timeOf(state, config), config)
  const cooker = pieceIn(innOf(state), "cooker")
  if (!cooker || !isToPick(state, config) || minute < HELP_THEMSELVES) return []
  if (dinnerOf(state) === pickedOf(state, config)) return []
  const isIt = (act: Act) => act.kind === "dinner"
  return [target("event", "dinner", id, cooker.area, isIt)]
}

/** A can of fuel, as soon as there is room for it. */
const fuelFor = (state: WholeState, id: string): Target[] => {
  const at = generatorIn(innOf(state))?.area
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
      ...dinnerFor(whole, id),
      ...fuelFor(whole, id),
      ...favorFor(whole, id),
    ]
  },
  takesE: (state, id, place) => actAt(state, id, place) !== null,
}
