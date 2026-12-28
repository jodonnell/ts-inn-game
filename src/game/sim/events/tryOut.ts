import type { GameOptions } from "@/src/sim/createGame"
import { timeOf } from "@/src/sim/clock"
import { pickAsked } from "@/src/sim/pickEvents"
import type { World } from "@/src/sim/world"
import { firstWeather } from "@/src/shared/sim/weather"
import { afternoonInTown } from "../begin"
import { FIRST_DAY, TOWN_CONFIG } from "../config"
import type { WholeState } from "../state"
import { tick } from "../tick"
import { weatherFrom } from "../weather"
import { drawsBy } from "./draw"
import { TOWN_EVENTS } from "./list"

/*
 * A game with a town that begins shortly before one of its events, to try that out: see
 * laterDay.ts in src/sim for one without a town.
 */

/** How long before the event it begins, in minutes of the clock, unless that says. */
// 19 seconds
const BEFORE = 30

/** What such a game is asked for by, for each event. */
export const TOWN_TRIALS: Readonly<Record<string, string>> = Object.fromEntries(
  TOWN_EVENTS.map(({ id }) => [`town-${id}`, id]),
)

export const eventInTown = (
  world: World,
  { event: id, ...options }: GameOptions & Readonly<{ event: string }>,
): WholeState => {
  const event = TOWN_EVENTS.find((each) => each.id === id)!
  const { before = BEFORE, prepare } = event.tryOut ?? {}
  const isInRain = "inRain" in event.comes
  const weather = isInRain
    ? weatherFrom(options.seed)
    : firstWeather(options.seed, FIRST_DAY, [])
  const nothing = { random: options.seed >>> 0, seen: [], due: [] }
  const drawn = pickAsked(
    ...([TOWN_EVENTS, id, FIRST_DAY, nothing] as const),
    ...([drawsBy(TOWN_CONFIG), weather] as const),
  )
  const { at } = drawn.due[0]
  let state = afternoonInTown(world, options, TOWN_CONFIG, {
    // The event has to begin in it too.
    begins: Math.min(at - before, at - 1),
    prepare(morning) {
      const troubles = { ...drawn, day: FIRST_DAY }
      const next = { ...morning, weather, troubles }
      return prepare?.(world, next, TOWN_CONFIG) ?? next
    },
  })
  while (timeOf(state, TOWN_CONFIG) < at - before)
    state = tick(world, state, {})
  return state
}
