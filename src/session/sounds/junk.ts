import type { Config } from "@/src/sim/config"
import { hitsBetween, workOnJunk } from "@/src/sim/junk"
import type { GameState } from "@/src/sim/state"
import { middleOf, type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/** Through the floor it is only a dull knock. */
const HEARS_JUNK: Heard = { loud: 7, silent: 20, throughWalls: 0.35 }
/** How high each blow is after another, for them not to be all the same. */
const PITCHES = [1, 0.93, 1.06, 0.97, 1.1]
/** What is small sounds higher. */
const SIZES = { chair: 1.25, wardrobe: 0.9, bedframe: 1 } as const

type JunkEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>

/** Junk that somebody breaks up: each blow, and how it falls apart in the end. */
export const createJunkEars =
  ({
    world: { cellar, rooms },
    listener: { loudnessAt },
    play,
    config,
  }: JunkEarsOptions) =>
  (last: GameState, state: GameState) => {
    if (state.junk === last.junk || cellar === undefined) return
    const isBlow = hitsBetween(last, state, config) > 0
    for (const piece of rooms[cellar].junk ?? []) {
      const { id, kind } = piece
      if (state.junk[id] === last.junk[id]) continue
      const isGone = state.junk[id] === "gone"
      const isWorkedOn = workOnJunk(state, id) > workOnJunk(last, id)
      if (!isGone && !(isBlow && isWorkedOn)) continue
      const loudness = loudnessAt(state, middleOf(piece), HEARS_JUNK)
      if (loudness === 0) continue
      const blow = Math.floor(state.step / config.cellar.hitEvery)
      const pitch = SIZES[kind] * (isGone ? 1 : PITCHES[blow % PITCHES.length])
      const isIron = kind === "bedframe"
      if (isGone) play("crash", { loudness, pitch })
      if (isGone && isIron) play("clang", { loudness: 0.7 * loudness })
      if (!isGone) play(isIron ? "clang" : "chop", { loudness, pitch })
    }
  }
