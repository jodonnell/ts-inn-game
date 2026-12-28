import hum from "@/assets/sfx/scrubber.wav"
import surge from "@/assets/sfx/surge.wav"
import { swellOf } from "@/src/shared/render/surge"
import type { World } from "@/src/sim/world"
import { humOfScrubber, pitchOfScrubber } from "../session/scrubberEars"
import { nowOf } from "../sim/weather"
import { createHumAudio } from "./humAudio"

/* What is heard of the air: the hum of the scrubber, and a surge, which is as loud everywhere. */

const FULL = { scrubber: 0.3, surge: 0.5 }

/** In so many parts its loudness changes, so that it isn't faded anew in every step. */
const PARTS = 20

export const createAirAudio = (world: World, playerId: string) => {
  const all = [
    // Made by scripts/make-scrubber.mjs
    createHumAudio(
      ...([hum, FULL.scrubber] as const),
      (state) => humOfScrubber(world, state, playerId),
      pitchOfScrubber,
    ),
    // Made by scripts/make-surge.mjs
    createHumAudio(surge, FULL.surge, (state) => {
      const swell = swellOf(state.weather, nowOf(state), true)
      return Math.ceil(PARTS * swell) / PARTS
    }),
  ]
  type Hum = (typeof all)[number]
  return {
    /** To be told of each state of the game. */
    follow: (now: Parameters<Hum["follow"]>[0]) =>
      all.forEach(({ follow }) => follow(now)),
    /** Until it is told of another state. */
    quiet: () => all.forEach(({ quiet }) => quiet()),
    dispose: () => all.forEach(({ dispose }) => dispose()),
  }
}
