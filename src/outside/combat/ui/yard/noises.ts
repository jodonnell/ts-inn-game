import breath from "@/assets/sfx/yard-breath.wav"
import burst from "@/assets/sfx/yard-burst.wav"
import crash from "@/assets/sfx/yard-crash.wav"
import gargle from "@/assets/sfx/yard-gargle.wav"
import hit from "@/assets/sfx/yard-hit.wav"
import hurt from "@/assets/sfx/yard-hurt.wav"
import knock from "@/assets/sfx/yard-knock.wav"
import loaded from "@/assets/sfx/yard-loaded.wav"
import lost from "@/assets/sfx/yard-lost.wav"
import reload from "@/assets/sfx/yard-reload.wav"
import roll from "@/assets/sfx/yard-roll.wav"
import shot from "@/assets/sfx/yard-shot.wav"
import shout from "@/assets/sfx/yard-shout.wav"
import spit from "@/assets/sfx/yard-spit.wav"
import splash from "@/assets/sfx/yard-splash.wav"
import up from "@/assets/sfx/yard-up.wav"
import wave from "@/assets/sfx/yard-wave.wav"
import won from "@/assets/sfx/yard-won.wav"

export type Noise = Readonly<{
  src: string
  volume: number
  /** How much higher or lower than itself it may be, so that no two are the same. */
  varies?: number
  /** How much higher than itself all of it is, if it isn't itself. */
  rate?: number
}>

/** All that is heard of a fight, made by scripts/make-yard.mjs. */
export const NOISES = {
  shot: { src: shot, volume: 0.42, varies: 0.06 },
  hit: { src: hit, volume: 0.55, varies: 0.12 },
  knock: { src: knock, volume: 0.35, varies: 0.15 },
  burst: { src: burst, volume: 0.75, varies: 0.14 },
  crash: { src: crash, volume: 0.95 },
  shout: { src: shout, volume: 0.42, varies: 0.22 },
  gargle: { src: gargle, volume: 0.4, varies: 0.18 },
  spit: { src: spit, volume: 0.5, varies: 0.12 },
  splash: { src: splash, volume: 0.35, varies: 0.15 },
  roll: { src: roll, volume: 0.45, varies: 0.08 },
  hurt: { src: hurt, volume: 0.85, varies: 0.04 },
  reload: { src: reload, volume: 0.5 },
  loaded: { src: loaded, volume: 0.6 },
  wave: { src: wave, volume: 0.55 },
  breath: { src: breath, volume: 0.45 },
  won: { src: won, volume: 0.65 },
  lost: { src: lost, volume: 0.65 },
  up: { src: up, volume: 0.6 },
} as const satisfies Readonly<Record<string, Noise>>
export type NoiseName = keyof typeof NOISES
