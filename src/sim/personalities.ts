import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { Guest } from "./state"

/*
 * What sets one guest apart from another. The numbers of each personality are in
 * config.ts, and every rule that asks for one gets it from here, so a new kind
 * of guest is a new entry there.
 */

type Someone = Pick<Guest, "personality">

/** How many steps a guest who wants a room goes unanswered before they leave. */
export const patienceOf = ({ personality }: Someone, config: Config) =>
  stepsIn(config.personalities[personality].patience, config)

/** How many steps of it are gone when somebody walks off without an answer. */
export const snubOf = ({ personality }: Someone, config: Config) =>
  stepsIn(config.personalities[personality].snub, config)

/** How a guest takes it that nobody answers them. */
export type Mood = "calm" | "impatient" | "angry"

/** It is worked out from how long they went unanswered, and never kept. */
export const moodOf = (
  { personality, unanswered, answer }: Guest,
  config: Config,
): Mood => {
  if (answer === "given" || answer === "told") return "calm"
  const { impatientAt, angryAt } = config.personalities[personality]
  if (unanswered >= stepsIn(angryAt, config)) return "angry"
  return unanswered >= stepsIn(impatientAt, config) ? "impatient" : "calm"
}
