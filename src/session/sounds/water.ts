import { isNight } from "@/src/sim/bedtime"
import type { Config } from "@/src/sim/config"
import { isErupting, isGurgling } from "@/src/sim/erupting"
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
/** A toilet about to erupt gurgles low, once in so many steps, and far down the hallway. */
const HEARS_GURGLE: Heard = { loud: 4, silent: 26, throughWalls: 0.6 }
const GURGLE = { every: 45, pitch: 0.6 }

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
  const rooms = Object.keys(world.guestRooms)
  /** How loud water would be that runs over the toilet of a guest room. */
  const toiletLoudness = (
    state: GameState,
    room: string,
    heard = HEARS_FLOOD,
  ) => {
    const toilet = toiletOf(world, room)
    return toilet ? loudnessAt(state, middleOf(toilet), heard) : 0
  }
  /** How loud the water is that does. */
  const floodHeard = (state: GameState) => {
    if (roomIn(state) === undefined || isNight(state)) return 0
    return Math.max(
      0,
      ...rooms.map((room) => {
        const level = floodIn(state, room, config)
        if (level === 0) return 0
        const share = 1 - FLOOD_SOFTENS * (1 - level)
        return share * toiletLoudness(state, room)
      }),
    )
  }
  /** The last of it as it goes down. */
  const hearDrain = (last: GameState, state: GameState) => {
    for (const room of rooms) {
      if (floodIn(state, room, config) > 0) continue
      const before = floodIn(last, room, config)
      if (before === 0 || before > LAST_OF_FLOOD) continue
      const loudness = toiletLoudness(state, room)
      if (loudness > 0) play("drain", { loudness })
    }
  }

  /** A toilet that erupts, which shakes the whole inn, and one that is about to. */
  const hearGeyser = (last: GameState, state: GameState) => {
    if (!state.geyser) return
    if (
      rooms.some((room) => isErupting(state, room) && !isErupting(last, room))
    )
      play("rumble")
    const [then, now] = [last, state].map(({ step }) =>
      Math.floor(step / GURGLE.every),
    )
    const room = rooms.find((each) => isGurgling(state, each))
    if (room === undefined || then === now) return
    const loudness = toiletLoudness(state, room, HEARS_GURGLE)
    if (loudness > 0) play("drain", { loudness, pitch: GURGLE.pitch })
  }

  return { floodHeard, hearDrain, hearGeyser }
}
