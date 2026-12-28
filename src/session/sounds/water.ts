import { bucketUnder } from "@/src/sim/buckets"
import type { Config } from "@/src/sim/config"
import { DROP, leakSpots, roundsOf } from "@/src/sim/leaks"
import type { GameState } from "@/src/sim/state"
import { type World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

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
  listener: { loudnessAt },
  play,
  config,
}: WaterEarsOptions) => {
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

  return { hearDrips }
}
