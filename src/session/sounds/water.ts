import { isNight } from "@/src/sim/bedtime"
import type { Config } from "@/src/sim/config"
import { floodIn } from "@/src/sim/flood"
import { toiletOf } from "@/src/sim/jobs"
import type { GameState } from "@/src/sim/state"
import { middleOf, type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/**
 * The water of a toilet that has run over, which is this much softer by the time
 * it is nearly gone. It gurgles down if so little of it was left before, of 1.
 */
const HEARS_FLOOD: Heard = { loud: 3, silent: 16, throughWalls: 0.35 }
const FLOOD_SOFTENS = 0.5
const LAST_OF_FLOOD = 0.25

type WaterEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>

export const createWaterEars = ({
  world,
  listener: { roomIn, loudnessAt },
  play,
  config,
}: WaterEarsOptions) => {
  /** How loud water would be that runs over the toilet of a guest room. */
  const toiletLoudness = (state: GameState, room: string) => {
    const toilet = toiletOf(world, room)
    return toilet ? loudnessAt(state, middleOf(toilet), HEARS_FLOOD) : 0
  }
  /** How loud the water is that does. */
  const floodHeard = (state: GameState) => {
    if (roomIn(state) === undefined || isNight(state)) return 0
    return Math.max(
      0,
      ...state.guests.map(({ room }) => {
        const level = room === null ? 0 : floodIn(state, room, config)
        if (room === null || level === 0) return 0
        const share = 1 - FLOOD_SOFTENS * (1 - level)
        return share * toiletLoudness(state, room)
      }),
    )
  }
  /** The last of it as it goes down, but not if it left with its guest. */
  const hearDrain = (last: GameState, state: GameState) => {
    for (const { room } of state.guests) {
      if (room === null || floodIn(state, room, config) > 0) continue
      const before = floodIn(last, room, config)
      if (before === 0 || before > LAST_OF_FLOOD) continue
      const loudness = toiletLoudness(state, room)
      if (loudness > 0) play("drain", { loudness })
    }
  }

  return { floodHeard, hearDrain }
}
