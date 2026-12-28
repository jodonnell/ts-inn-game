import { Howl } from "howler"
import coughs from "@/assets/sfx/generator-coughs.wav"
import clunk from "@/assets/sfx/clunk.wav"
import latch from "@/assets/sfx/latch.wav"
import neon from "@/assets/sfx/neon.wav"
import powerOn from "@/assets/sfx/power-on.wav"
import powerOut from "@/assets/sfx/power-out.wav"
import rustle from "@/assets/sfx/rustle.wav"
import { heardInOpening, type OpeningNoise } from "../session/openingEars"
import type { WholeState } from "../sim/state"
import type { World } from "@/src/sim/world"

/* Plays what is heard of the opening. */

type Noise = Readonly<{ src: string; volume: number; rate?: number }>
const NOISES: Readonly<Record<OpeningNoise, Noise>> = {
  powerOut: { src: powerOut, volume: 0.8 },
  lantern: { src: latch, volume: 0.6, rate: 1.4 },
  takes: { src: rustle, volume: 0.7 },
  // Made by scripts/make-generator.mjs
  coughs: { src: coughs, volume: 0.75 },
  lights: { src: clunk, volume: 0.5 },
  letter: { src: clunk, volume: 0.35, rate: 1.7 },
  // All of it at once: the tubes hum, and the power comes on.
  sign: { src: neon, volume: 1 },
  blaze: { src: powerOn, volume: 0.8 },
}

export const createOpeningAudio = (world: World, playerId: string) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([name, { src, volume, rate = 1 }]) => [
      name,
      new Howl({ src: [src], volume, rate }),
    ]),
  ) as Record<OpeningNoise, Howl>
  let last: WholeState | undefined
  return {
    /** To be told of each state of the game. */
    follow(now: WholeState) {
      // Nobody hears in a hidden window what went on meanwhile.
      if (!document.hidden)
        for (const { name, loudness } of heardInOpening(
          ...([world, last, now, playerId] as const),
        )) {
          const howl = howls[name]
          howl.volume(NOISES[name].volume * loudness, howl.play())
        }
      last = now
    },
    dispose: () => Object.values(howls).forEach((howl) => howl.unload()),
  }
}
