import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import { dayOf, MINUTES_PER_DAY, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Place, World } from "@/src/sim/world"
import { withTip } from "../barter"
import { breakfastTable, setOutOf, todays, without } from "../breakfast"
import { portionsOf, withFewer } from "../portions"
import type { WholeState } from "../state"
import { standingRoom } from "./housing"
import { told } from "./now"
import { NO_DINER } from "./numbers"
import type { Visit } from "./state"
import type { TownEvent } from "./townEvent"
import { arriving, seenOff, stepVisit, visitOf } from "./visit"

/*
 * Some come in who take the inn for a diner, and would like breakfast. Served, they leave a tip:
 * where something lies. Otherwise they sit down to what is set out for the guests, as long as they
 * are there. So one can also keep it back until they have gone.
 */

const known = new WeakMap<World, readonly Place[]>()

/** Where they stand: round the table, apart, and not right in front of it. */
const roundTable = (world: World, config: Config): readonly Place[] => {
  const before = known.get(world)
  if (before) return before
  const table = breakfastTable(world)
  const all: Place[] = []
  if (table) {
    const middle = middleOf(table)
    const { unitsPerTile: tile } = config
    const near = standingRoom(world, config)
      .filter((each) => farBetween(each, middle) >= NO_DINER.fromTable * tile)
      .toSorted(
        (one, other) => farBetween(one, middle) - farBetween(other, middle),
      )
    for (const place of near)
      if (
        all.length < NO_DINER.many &&
        all.every((each) => farBetween(each, place) >= tile)
      )
        all.push(place)
  }
  known.set(world, all)
  return all
}

const start: TownEvent["start"] = (world, state, config) => {
  if (roundTable(world, config).length < NO_DINER.many) return state
  if (portionsOf(state.town!) < NO_DINER.many) return state
  const came = arriving(world, state, "noDiner", NO_DINER.many)
  return came ? told(came, "noDinerCame") : state
}

/**
 * The state once they have sat down to what is set out, or null if nothing is. To what stood there
 * before them they do so only after a while, so that one can still serve them.
 */
const helpedThemselves = (
  state: WholeState,
  { does, since }: Visit,
  config: Config,
): WholeState | null => {
  const town = state.town!
  const breakfast = todays(town, dayOf(timeOf(state, config), config))
  const { set } = breakfast
  if (does !== "asks" || !set || breakfast.isOver) return null
  const patience = (NO_DINER.patience * config.stepsPerDay) / MINUTES_PER_DAY
  if (set.since < since && state.step - since < patience) return null
  // What was to make it a proper one is what they eat.
  const { more } = setOutOf(state, config)
  const eaten = set.how === "proper" && more > 0 ? town : withFewer(town, more)
  return told(
    seenOff({
      ...state,
      town: {
        ...eaten,
        breakfast: { ...without(breakfast), set: { ...set, how: "thin" } },
      },
    }),
    "noDinerAte",
  )
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const visit = visitOf(state, "noDiner")
  if (!visit) return state
  if (visit.does !== "goes") {
    const helped = helpedThemselves(state, visit, config)
    if (helped) return helped
    const now = timeOf(state, config)
    const isLate =
      minutesIntoDay(now, config) >= NO_DINER.gone ||
      dayOf(now, config) > dayOf(timeOf({ step: visit.since }, config), config)
    if (isLate) return told(seenOff(state), "noDinerLeft")
  }
  return stepVisit(
    ...([world, state, "noDiner"] as const),
    { stands: roundTable(world, config), waits: Infinity },
    ...([many, config] as const),
  )
}

const talkers: TownEvent["talkers"] = (_, state, config, playerId) => {
  const visit = visitOf(state, "noDiner")
  if (visit?.does !== "asks") return []
  const [{ id: who, place }] = visit.ones
  const town = state.town!
  // Whoever has their hands full of breakfast is there to set it out.
  const day = dayOf(timeOf(state, config), config)
  if (todays(town, day).carries === playerId) return []
  const isEnough = portionsOf(town) >= NO_DINER.many
  const line = isEnough ? "noDinerAsks" : "noDinerWaits"
  return [{ who, place, line, isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const visit = visitOf(state, "noDiner")
  const town = state.town!
  if (line !== "noDinerAsks" || visit?.does !== "asks") return state
  if (portionsOf(town) < NO_DINER.many) return state
  const fed = withTip(withFewer(town, NO_DINER.many), `diners ${visit.since}`)
  return told(seenOff({ ...state, town: fed }), "noDinerFed")
}

export const noDiner: TownEvent = {
  id: "no-diner",
  fromDay: 2,
  comes: NO_DINER.comes,
  // There has to be something to lose.
  may: ({ town }) => town !== undefined && portionsOf(town) >= NO_DINER.many,
  ...{ start, step, talkers, heardOut },
}
