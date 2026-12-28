import { Howl } from "howler"
import car from "@/assets/sfx/car.wav"
import cough from "@/assets/sfx/cough.wav"
import ill from "@/assets/sfx/ill.wav"
import patter from "@/assets/sfx/patter.wav"
import scrubber from "@/assets/sfx/scrubber.wav"
import siphon from "@/assets/sfx/siphon.wav"
import knock from "@/assets/sfx/yard-knock.wav"
import type { World } from "@/src/sim/world"
import { heardOfEvents, type EventNoise } from "../session/eventEars"
import type { WholeState } from "../sim/state"

/* Plays what is heard of what a day brings in a game with a town. */

type Noise = Readonly<{ src: string; volume: number; rate?: number }>
const NOISES: Readonly<Record<EventNoise, Noise>> = {
  knocks: { src: knock, volume: 0.8 },
  siphons: { src: siphon, volume: 0.7 },
  // Made by scripts/make-cough.mjs
  coughs: { src: cough, volume: 0.6 },
  // Both made by scripts/make-ill.mjs
  coughsInBed: { src: ill, volume: 0.7 },
  car: { src: car, volume: 0.6 },
  // A fan, and a colander
  whirs: { src: scrubber, volume: 0.6, rate: 1.7 },
  // Many small feet
  patters: { src: patter, volume: 0.7, rate: 1.5 },
}

export const createEventAudio = (world: World, playerId: string) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([name, { src, volume, rate = 1 }]) => [
      name,
      new Howl({ src: [src], volume, rate }),
    ]),
  ) as Record<EventNoise, Howl>
  let last: WholeState | undefined
  return {
    /** To be told of each state of the game. */
    follow(now: WholeState) {
      // Nobody hears in a hidden window what went on meanwhile.
      if (!document.hidden)
        for (const { name, loudness } of heardOfEvents(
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
