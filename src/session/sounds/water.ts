import { isNight } from "@/src/sim/bedtime"
import { bucketUnder } from "@/src/sim/buckets"
import type { Config } from "@/src/sim/config"
import { floodIn } from "@/src/sim/flood"
import { toiletOf } from "@/src/sim/jobs"
import { DROP, leakSpots, roundsOf } from "@/src/sim/leaks"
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
/** How near a drop from the roof is heard, and how high: on a floor, and in a bucket. */
const HEARS_DRIPS: Heard = { loud: 1.5, silent: 10, throughWalls: 0.2 }
const DRIP_PITCH = { floor: 0.7, bucket: 0.95, full: 1.5 }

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

  /** Each drop through the roof as it lands: higher in a bucket, and more so in a full one. */
  const hearDrips = (last: GameState, state: GameState) => {
    Object.entries(state.leaks).forEach(([id, wait], i) => {
      const [before, now] = [last, state].map(({ step }) =>
        Math.floor(roundsOf(step, i) - DROP.lands),
      )
      if (wait < 0 || before === now) return
      const spot = leakSpots(world, config).find((each) => each.id === id)
      if (!spot) return
      const loudness = loudnessAt(state, spot, HEARS_DRIPS)
      if (loudness <= 0) return
      const under = bucketUnder(state, spot, config)
      const { floor, bucket, full } = DRIP_PITCH
      const pitch =
        under === undefined
          ? floor
          : bucket +
            ((full - bucket) * state.buckets[under].water) / config.leaks.holds
      play("drip", { loudness, pitch })
    })
  }

  return { floodHeard, hearDrain, hearDrips }
}
