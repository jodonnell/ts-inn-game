import { stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import type { GameState } from "./state"

/*
 * The ending of the first day: somebody asks for the room they have reserved, and goes
 * to get the kids. It comes at the same time in every game, whatever players are doing,
 * and goes by the steps of play alone, so every window shows the same of it, and a
 * loaded game goes on in the middle of it. What it does to the inn is in stepEnding.ts.
 */

/** Its parts in order. How long each takes is in `CONFIG.ending`. */
export const ENDING_PARTS = [
  /** Headlights sweep over the windows of the lobby. */
  "headlights",
  /** Somebody comes in by the front door, up to the desk. */
  "comesIn",
  /** They ring the bell: "Is my room ready?" */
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

type When = Pick<GameState, "step" | "playFrom" | "players">

/** The step of play at which a part starts, counted as `playStepAt` does. */
export const endingStartOf = (
  part: EndingPart,
  config: Config = CONFIG,
): number =>
  ENDING_PARTS.slice(0, ENDING_PARTS.indexOf(part)).reduce(
    (sum, each) => sum + config.ending.steps[each],
    stepsIn(config.ending.from - config.startMinute, config),
  )

/** The step of play from which it is over. */
export const endingOverAt = (config: Config = CONFIG): number => {
  const last = ENDING_PARTS[ENDING_PARTS.length - 1]
  return endingStartOf(last, config) + config.ending.steps[last]
}

/**
 * The part of the ending that a state is in, or null before it and once it is over.
 * `alpha` is how far a picture is past the state, in steps.
 *
 * It is over for who has gone to bed: it ends that way, and games from before there was
 * one had players in bed by then.
 */
export const endingAt = (
  { step, playFrom, players }: When,
  alpha = 0,
  config: Config = CONFIG,
): EndingMoment | null => {
  if (playFrom === null) return null
  const now = step - playFrom
  const isOn =
    now >= endingStartOf(ENDING_PARTS[0], config) && now < endingOverAt(config)
  if (!isOn || players.some(({ inBed }) => inBed !== undefined)) return null
  const part = ENDING_PARTS.findLast(
    (each) => endingStartOf(each, config) <= now,
  )!
  const steps = now + alpha - endingStartOf(part, config)
  return {
    part,
    seconds: steps / config.stepsPerSecond,
    share: steps / config.ending.steps[part],
  }
}

/** Whether a moment of it is in this part or a later one. */
export const isFrom = (moment: EndingMoment | null, part: EndingPart) =>
  moment !== null &&
  ENDING_PARTS.indexOf(moment.part) >= ENDING_PARTS.indexOf(part)

/** Whether players only look on: from when all is quiet until they are in bed. */
export const isLookingOn = (state: When, config: Config = CONFIG): boolean =>
  isFrom(endingAt(state, 0, config), "quiet")

/** Whether the picture is black, and nothing of the inn is heard. */
export const isCutToBlack = (state: When, config: Config = CONFIG): boolean =>
  isFrom(endingAt(state, 0, config), "black")
