import { stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import type { GameState } from "./state"

/*
 * The ending of the first day: somebody asks for the room they have reserved, and goes
 * to get the kids. They come at the same time in every game, and wait at the desk until
 * they have the key: see visit.ts. All else goes by the steps of play from then on, so
 * every window shows the same of it, and a loaded game goes on in the middle of it. What
 * it does to the inn is in stepEnding.ts.
 */

/** What who comes is called where people have ids. No player or guest has it. */
export const VISITOR = "visitor"

/** Its parts in order. How long each takes is in `CONFIG.ending`. */
export const ENDING_PARTS = [
  /** Headlights sweep over the windows of the lobby. */
  "headlights",
  /** Somebody comes in by the front door, up to the desk. */
  "comesIn",
  /** They wait there for their key, and ring the bell. It takes until they have it. */
  "asks",
  /** If it isn't made up, they don't mind. */
  "looks",
  /** "Let me just get the kids." */
  "getsKids",
  /** They go out again. */
  "goesOut",
  /** Nothing at all. From here on no player can do anything. */
  "quiet",
  /** The door opens, and children pour in and run everywhere, faster and faster. */
  "children",
  /** All is black at once, and silent. */
  "black",
  /** The title comes, a word at a time: see `TITLE`. */
  "word1",
  "word2",
  "word3",
] as const

export type EndingPart = (typeof ENDING_PARTS)[number]

/**
 * The words of the title, in every language, each with the part it comes with. To
 * change what it says, change it here.
 */
export const TITLE: readonly Readonly<{ part: EndingPart; word: string }>[] = [
  { part: "word1", word: "INN" },
  { part: "word2", word: "FUCKING" },
  { part: "word3", word: "SANE" },
]

/** Where the ending is. */
export type EndingMoment = Readonly<{
  part: EndingPart
  /** How far into this part it is: in seconds, and as a share from 0 to 1. */
  seconds: number
  share: number
}>

type Served = Pick<GameState, "playFrom" | "visit">
type When = Served & Pick<GameState, "step" | "players">

const WAITS = ENDING_PARTS.indexOf("asks")

const isServed = ({ visit }: Served) => visit !== null && "served" in visit

/** How long these parts take, none of which is the one that waits. */
const stepsOf = (parts: readonly EndingPart[], { ending }: Config) =>
  parts.reduce(
    (sum, part) => sum + (part === "asks" ? 0 : ending.steps[part]),
    0,
  )

/**
 * The step of play at which they have the key, or help themselves to it if nobody gives
 * it to them.
 */
const servedAt = ({ playFrom, visit }: Served, config: Config): number => {
  const { from, waits } = config.ending
  const start = playFrom ?? 0
  if (visit && "served" in visit) return visit.served - start
  if (visit) return visit.told - start + waits.answered
  const comes = stepsIn(from - config.startMinute, config)
  const before = ENDING_PARTS.slice(0, WAITS)
  return comes + stepsOf(before, config) + waits.unanswered
}

/**
 * The step of play at which a part starts in this game, counted as `playStepAt` does.
 * Those after the wait at the desk go by when that is over.
 */
export const endingStartOf = (
  part: EndingPart,
  state: Served,
  config: Config = CONFIG,
): number => {
  const i = ENDING_PARTS.indexOf(part)
  return i <= WAITS
    ? stepsIn(config.ending.from - config.startMinute, config) +
        stepsOf(ENDING_PARTS.slice(0, i), config)
    : servedAt(state, config) +
        stepsOf(ENDING_PARTS.slice(WAITS + 1, i), config)
}

/** The step of play from which it is over. */
export const endingOverAt = (state: Served, config: Config = CONFIG): number =>
  servedAt(state, config) + stepsOf(ENDING_PARTS.slice(WAITS + 1), config)

/**
 * Whether it is over. It is too for a game that has gone on past their wait without
 * anybody getting the key, as there is none of it to come.
 */
export const isEndingOver = (
  state: Omit<When, "players">,
  config: Config = CONFIG,
): boolean =>
  state.playFrom !== null &&
  state.step - state.playFrom >=
    (isServed(state) ? endingOverAt(state, config) : servedAt(state, config))

/**
 * The part of the ending that a state is in, or null before it and once it is over.
 * `alpha` is how far a picture is past the state, in steps.
 *
 * It is over for who has gone to bed: it ends that way, and games from before there was
 * one had players in bed by then.
 */
export const endingAt = (
  state: When,
  alpha = 0,
  config: Config = CONFIG,
): EndingMoment | null => {
  const { step, playFrom, players } = state
  if (playFrom === null) return null
  const now = step - playFrom
  const isOn =
    now >= endingStartOf(ENDING_PARTS[0], state, config) &&
    !isEndingOver(state, config)
  if (!isOn || players.some(({ inBed }) => inBed !== undefined)) return null
  const part = ENDING_PARTS.findLast(
    (each) => endingStartOf(each, state, config) <= now,
  )!
  const start = endingStartOf(part, state, config)
  const steps = now + alpha - start
  const lasts =
    part === "asks"
      ? servedAt(state, config) - start
      : config.ending.steps[part]
  return {
    part,
    seconds: steps / config.stepsPerSecond,
    share: steps / lasts,
  }
}

/** Whether a moment of it is in this part or a later one. */
export const isFrom = (moment: EndingMoment | null, part: EndingPart) =>
  moment !== null &&
  ENDING_PARTS.indexOf(moment.part) >= ENDING_PARTS.indexOf(part)

/** Whether the bell is for who has reserved a room, from when they drive up until they go. */
export const isBellTaken = (state: When, config: Config = CONFIG): boolean => {
  const now = endingAt(state, 0, config)
  return now !== null && !isFrom(now, "quiet")
}

/** Whether players only look on: from when all is quiet until they are in bed. */
export const isLookingOn = (state: When, config: Config = CONFIG): boolean =>
  isFrom(endingAt(state, 0, config), "quiet")

/** Whether the picture is black, and nothing of the inn is heard. */
export const isCutToBlack = (state: When, config: Config = CONFIG): boolean =>
  isFrom(endingAt(state, 0, config), "black")
