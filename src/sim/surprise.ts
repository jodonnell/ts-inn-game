import { isAsleep, isInBed, isUpset } from "./beds"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { isLooseGoose } from "./goose"
import { FIRST_SCREAMS } from "./fears"
import { isUpForMouse } from "./mice"
import { isOut } from "./outings"
import { shared, replaced } from "./shared"
import type { GameState, Guest } from "./state"
import { insideFrontDoor } from "./ways"
import { openedAt } from "./wind"
import { isInStreet, roomAt, type Place, type World, distance } from "./world"
import { withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"

/*
 * How guests take what nobody could have seen coming: they stop, gape at it, and one or
 * two of them shout. What there is to be surprised at follows from the state, so nothing
 * of it is kept, and nobody is less happy for it. Something new that happens in the inn
 * only has to be added to `surprisesIn`.
 */

export type Surprise = Readonly<{
  kind: "door" | "goose" | "bite" | "scream" | "light"
  /** The step of the first state in which it is there. */
  since: number
  /** Where it is, for all in that room to see, or null if it is all over the inn. */
  at: Place | null
  /** Who has more to do with it than to be surprised, if anybody. */
  by?: string
}>

/** For how many seconds they gape at it. */
export const SURPRISED = 2.2
/** For how many they stand still for it who were on their way. */
const STOPS = 1.5

/** What is shouted about it, and how many seconds after it. */
type Shout = Readonly<{ line: LineId; after: number }>
const SHOUTS_OF = {
  door: [
    { line: "whatWasThat", after: 0.5 },
    { line: "leafInMyMouth", after: 3.2 },
  ],
  doorAgain: [{ line: "doorAgain", after: 0.5 }],
  goose: [{ line: "isThatAGoose", after: 0.4 }],
  /** By whom it has come back for: see gooseReturns.ts. */
  gooseAgain: [{ line: "knowsMyWalk", after: 0.4 }],
  bite: [{ line: "didItBite", after: 0.8 }],
  light: [{ line: "lightAgain", after: 0.4 }],
} as const satisfies Record<string, readonly Shout[]>
/** All of it. */
export const SURPRISES: readonly LineId[] = Object.values(SHOUTS_OF).flatMap(
  (shouts) => shouts.map(({ line }) => line),
)

type Around = Pick<
  GameState,
  "step" | "wind" | "goose" | "power" | "guests" | "party"
>

/** All that there is, or was, to be surprised at. */
const surprisesIn = (world: World, state: Around): readonly Surprise[] => {
  const { goose, power, guests, party } = state
  const opened = openedAt(state)
  const inside = insideFrontDoor(world)
  const screams = guests.flatMap(({ id, place, says }): Surprise[] =>
    says && FIRST_SCREAMS.includes(says.line)
      ? [{ kind: "scream", since: says.since, at: place, by: id }]
      : [],
  )
  return [
    ...(opened !== null && inside
      ? [{ kind: "door", since: opened, at: inside } as const]
      : []),
    // It is still outside as it throws the door open.
    ...(isLooseGoose(goose) && goose.does === "storms" && inside
      ? [{ kind: "goose", since: goose.since, at: inside } as const]
      : []),
    ...(isLooseGoose(goose) && goose.does === "gloats"
      ? [
          {
            ...({ kind: "bite", since: goose.since, at: goose.place } as const),
            ...(goose.last && { by: goose.last.id }),
          },
        ]
      : []),
    ...screams,
    // At a party there is more to see than that.
    ...(power && "back" in power && !party?.ends
      ? [{ kind: "light", since: power.back, at: null } as const]
      : []),
  ]
}

/** Whether a guest is in a state to be surprised at something, and in sight of it. */
const notices = (world: World, { at, by }: Surprise, guest: Guest): boolean => {
  const { id, place, doing } = guest
  if (id === by || guest.bitten || isOut(guest) || isInStreet(world, place))
    return false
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
  surprisesIn(world, state)
    .filter(
      (each) =>
        state.step - each.since < SURPRISED * stepsPerSecond &&
        notices(world, each, guest),
    )
    .toSorted((one, other) => other.since - one.since)[0] ?? null

/** Whether a guest stops on their way through the lobby, for what comes in by the door. */
export const isStoppedShort = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): boolean => {
  // Who is in a doorway gets through it first.
  if (guest.through) return false
  const surprise = surpriseOf(world, state, guest, config)
  if (surprise?.kind !== "door" && surprise?.kind !== "goose") return false
  return state.step - surprise.since < STOPS * config.stepsPerSecond
}

const shoutsOf = ({ wind }: Around, { kind, since }: Surprise) => {
  if (kind === "scream") return []
  return SHOUTS_OF[
    kind === "door" && since === wind?.again ? "doorAgain" : kind
  ]
}

/** The guests at the end of a step, some of whom shout about what surprises them. */
export const stepSurprise = (
  world: World,
  state: Around & Pick<GameState, "players" | "grudge">,
  config: Config,
): GameState["guests"] => {
  const { step } = state
  const guests = shared(
    state.guests,
    state.guests.map((guest) => withoutSaid(guest, SURPRISES, step, config)),
  )
  return surprisesIn(world, state).reduce<GameState["guests"]>(
    (before, surprise) => {
      const { at, since } = surprise
      const shouts: readonly Shout[] = shoutsOf(state, surprise)
      const turn = shouts.findIndex(
        ({ after }) =>
          step - since === Math.round(after * config.stepsPerSecond),
      )
      if (turn === -1) return before
      const farFrom = ({ place }: Guest) => (at ? distance(at, place) : 0)
      // The nearest first, and then the next
      const there = before
        .filter(
          (guest) =>
            notices(world, surprise, guest) &&
            !isTalkedTo(state.players, guest.id) &&
            // Whatever else they say, it cuts them short.
            !(guest.says && DIALOGUE[guest.says.line].isPanicked),
        )
        .toSorted((one, other) => farFrom(one) - farFrom(other))
      const known = there.find(
        ({ id }) =>
          surprise.kind === "goose" &&
          state.grudge?.kind === "guest" &&
          state.grudge.id === id,
      )
      const shouter = known ?? (there[turn % there.length] as Guest | undefined)
      const { line } = known ? SHOUTS_OF.gooseAgain[0] : shouts[turn]
      const says = { line, since: step }
      return shouter ? replaced(before, shouter, { ...shouter, says }) : before
    },
    guests,
  )
}
