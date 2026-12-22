import type { Config } from "./config"
import type { Guest } from "./state"

/*
 * What sets one guest apart from another. The numbers of each personality are in
 * config.ts, and every rule that asks for one gets it from here, so a new kind
 * of guest is a new entry there.
 */

const MINUTES_PER_DAY = 24 * 60

/** In whole steps, as those are what is counted. */
const stepsOf = (minutes: number, { stepsPerDay }: Config) =>
  Math.round((minutes * stepsPerDay) / MINUTES_PER_DAY)

type Someone = Pick<Guest, "personality">

/** How many steps a guest who wants a room goes unanswered before they leave. */
export const patienceOf = ({ personality }: Someone, config: Config) =>
  stepsOf(config.personalities[personality].patience, config)

/** How many steps of it are gone when somebody walks off without an answer. */
export const snubOf = ({ personality }: Someone, config: Config) =>
  stepsOf(config.personalities[personality].snub, config)

/** How a guest takes it that nobody answers them. */
export type Mood = "calm" | "impatient" | "angry"

/** It is worked out from how long they went unanswered, and never kept. */
export const moodOf = (
  { personality, unanswered, answer }: Guest,
  config: Config,
): Mood => {
  if (answer === "given" || answer === "told") return "calm"
  const { impatientAt, angryAt } = config.personalities[personality]
  if (unanswered >= stepsOf(angryAt, config)) return "angry"
  return unanswered >= stepsOf(impatientAt, config) ? "impatient" : "calm"
}
