import { isAsleep, isInBed, isUpset } from "./beds"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { isUpForMouse, MOUSE_SCREAMS } from "./mice"
import { isOut } from "./outings"
import { shared, replaced } from "./shared"
import type { GameState, Guest } from "./state"
import { isInStreet, roomAt, type Place, type World } from "./world"
import { withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"

/*
 * How guests take what nobody could have seen coming: they gape at it, and one
 * of them shouts as the lights go on again. What there is to be surprised at follows from the state, so nothing
 * of it is kept, and nobody is less happy for it. Something new that happens in the inn
 * only has to be added to `surprisesIn`.
 */

export type Surprise = Readonly<{
  kind: "scream" | "light"
  /** The step of the first state in which it is there. */
  since: number
  /** Where it is, for all in that room to see, or null if it is all over the inn. */
  at: Place | null
  /** Who has more to do with it than to be surprised, if anybody. */
  by?: string
}>

/** For how many seconds they gape at it. */
export const SURPRISED = 2.2
/** What is shouted as the lights go on again, and how many seconds after it. */
const SHOUT = { line: "lightAgain", after: 0.4 } as const

type Around = Pick<GameState, "step" | "power" | "guests">

/** The power as it came back, if it has. */
const lightIn = (power: GameState["power"]): Surprise | null =>
  power && "back" in power
    ? { kind: "light", since: power.back, at: null }
    : null

/** All that there is, or was, to be surprised at. */
const surprisesIn = ({ power, guests }: Around): readonly Surprise[] => {
  const screams = guests.flatMap(({ id, place, says }): Surprise[] =>
    says?.line === MOUSE_SCREAMS[0]
      ? [{ kind: "scream", since: says.since, at: place, by: id }]
      : [],
  )
  return [...screams, ...[lightIn(power) ?? []].flat()]
}

/** Whether a guest is in a state to be surprised at something, and in sight of it. */
const notices = (world: World, { at, by }: Surprise, guest: Guest): boolean => {
  const { id, place, doing } = guest
  if (id === by || isOut(guest) || isInStreet(world, place)) return false
  if (isAsleep(guest) || isInBed(guest) || isUpset(doing)) return false
  if (isUpForMouse(doing)) return false
  return at === null || roomAt(world, at) === roomAt(world, place)
}

/** What a guest gapes at now, if anything: the last that happened. */
export const surpriseOf = (
  world: World,
  state: Around,
  guest: Guest,
  { stepsPerSecond }: Config,
): Surprise | null =>
  surprisesIn(state)
    .filter(
      (each) =>
        state.step - each.since < SURPRISED * stepsPerSecond &&
        notices(world, each, guest),
    )
    .toSorted((one, other) => other.since - one.since)[0] ?? null

/** The guests at the end of a step, one of whom shouts as the lights go on again. */
export const stepSurprise = (
  world: World,
  state: Around & Pick<GameState, "players">,
  config: Config,
): GameState["guests"] => {
  const { step, power, players } = state
  const { line, after } = SHOUT
  const guests = shared(
    state.guests,
    state.guests.map((guest) => withoutSaid(guest, [line], step, config)),
  )
  const light = lightIn(power)
  const shoutsAfter = Math.round(after * config.stepsPerSecond)
  if (!light || step - light.since !== shoutsAfter) return guests
  const shouter = guests.find(
    (guest) =>
      notices(world, light, guest) &&
      !isTalkedTo(players, guest.id) &&
      // Whatever else they say, it cuts them short.
      !(guest.says && DIALOGUE[guest.says.line].isPanicked),
  )
  const says = { line, since: step }
  return shouter ? replaced(guests, shouter, { ...shouter, says }) : guests
}
