import { CONFIG, type Config } from "@/src/sim/config"
import { SENTENCE_LENGTHS } from "@/src/sim/dialogue"
import type { GameState } from "@/src/sim/state"
import { gotBackBy } from "@/src/sim/talking"
import type { World } from "@/src/sim/world"
import { frozenTick } from "./frozen"

/** A line, or the way a guest who got money back says `reassigned`. */
export type Said = keyof typeof SENTENCE_LENGTHS

/**
 * The step on which a line said from `since` has had its last sentence said:
 * each stays as long as the config says, by its length.
 */
export const saidOut = (
  said: Said,
  since: number,
  { sentence }: Config = CONFIG,
) => {
  const { steps, stepsPerCharacter } = sentence
  const all = SENTENCE_LENGTHS[said].reduce(
    (sum, each) => sum + steps + stepsPerCharacter * each,
    0,
  )
  return since + Math.ceil(all)
}

/**
 * The step from which the answers to a line said from `since` can be picked:
 * once all but its last sentence have been said, and the last, the question,
 * has typed out.
 */
export const askedAt = (
  said: Said,
  since: number,
  { sentence }: Config = CONFIG,
) => {
  const { steps, stepsPerCharacter } = sentence
  const lengths = SENTENCE_LENGTHS[said]
  const before = lengths
    .slice(0, -1)
    .reduce((sum, each) => sum + steps + stepsPerCharacter * each, 0)
  return since + Math.ceil(before + stepsPerCharacter * lengths.at(-1)!)
}

/**
 * The game once a player has heard out what they are told, with nobody
 * pressing anything meanwhile.
 */
export const heardOut = (
  world: World,
  state: GameState,
  playerId: string,
  config: Config = CONFIG,
) => {
  const talk = state.players.find(({ id }) => id === playerId)?.talk
  if (!talk) throw new Error(`${playerId} isn't talking`)
  const isPaidBack =
    talk.line === "reassigned" && gotBackBy(state.payments, talk.guest) > 0
  const end = saidOut(isPaidBack ? "paidBack" : talk.line, talk.since, config)
  let heard = state
  while (heard.step < end) heard = frozenTick(world, heard, {}, config)
  return heard
}
