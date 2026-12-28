import clunk from "@/assets/sfx/clunk.wav"
import gust from "@/assets/sfx/gust.wav"
import rustle from "@/assets/sfx/rustle.wav"
import sigh from "@/assets/sfx/sigh.wav"
import shout from "@/assets/sfx/yard-shout.wav"
import reload from "@/assets/sfx/yard-reload.wav"
import shot from "@/assets/sfx/yard-shot.wav"
import up from "@/assets/sfx/yard-up.wav"
import type { Noise } from "../yard/noises"
import { HUNTER_NOISES } from "./hunterNoises"

/** What a fight has only where one goes out, all by sounds that are there for something else. */
export const RAID_NOISES = {
  shotgun: { src: shot, volume: 0.95, varies: 0.05, rate: 0.55 },
  nailer: { src: clunk, volume: 0.5, varies: 0.08, rate: 1.6 },
  /** What they sound like once they are bettered: see BETTERED. */
  quietShot: { src: shot, volume: 0.15, varies: 0.06, rate: 1.7 },
  greatShotgun: { src: shot, volume: 1, varies: 0.05, rate: 0.43 },
  greatNailer: { src: clunk, volume: 0.7, varies: 0.08, rate: 1.15 },
  quickReload: { src: reload, volume: 0.5, rate: 1.4 },
  quickSwing: { src: gust, volume: 0.35, varies: 0.12, rate: 3.3 },
  /** The hammer of something empty */
  click: { src: clunk, volume: 0.4, varies: 0.05, rate: 2.6 },
  swing: { src: gust, volume: 0.35, varies: 0.12, rate: 2.6 },
  bind: { src: rustle, volume: 0.6, rate: 0.8 },
  bound: { src: up, volume: 0.45, rate: 1.2 },
  /** Somebody draws their breath, and then calls for the manager. */
  gasps: { src: sigh, volume: 0.6, rate: 1.9 },
  calls: { src: shout, volume: 1, rate: 0.72, varies: 0.05 },
  ...HUNTER_NOISES,
} as const satisfies Readonly<Record<string, Noise>>
export type RaidNoiseName = keyof typeof RAID_NOISES

/** What else is heard in place of a sound from so many steps on. */
export const BETTERED: Readonly<
  Partial<Record<string, Readonly<{ from: number; name: RaidNoiseName }>>>
> = {
  shot: { from: 3, name: "quietShot" },
  shotgun: { from: 3, name: "greatShotgun" },
  nailer: { from: 3, name: "greatNailer" },
  reload: { from: 2, name: "quickReload" },
  swing: { from: 1, name: "quickSwing" },
}
