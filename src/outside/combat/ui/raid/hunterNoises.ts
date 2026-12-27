import bang from "@/assets/sfx/hunter-bang.wav"
import clinks from "@/assets/sfx/hunter-clinks.wav"
import cocks from "@/assets/sfx/hunter-cocks.wav"
import creaks from "@/assets/sfx/hunter-creaks.wav"
import gallops from "@/assets/sfx/hunter-gallops.wav"
import lumps from "@/assets/sfx/hunter-lumps.wav"
import pads from "@/assets/sfx/hunter-pads.wav"
import shatters from "@/assets/sfx/hunter-shatters.wav"
import type { Noise } from "../yard/noises"

/** All that is heard of those who hunt, made by scripts/make-hunters.mjs. */
export const HUNTER_NOISES = {
  /* Their steps: see hearing.ts */
  gallops: { src: gallops, volume: 0.95 },
  pads: { src: pads, volume: 0.6 },
  clinks: { src: clinks, volume: 0.45 },
  /* One of clay is about to lunge, and what is left of it */
  creaks: { src: creaks, volume: 0.75, varies: 0.1 },
  lumps: { src: lumps, volume: 0.8, varies: 0.1 },
  /* One of the Glazed aims, shoots and breaks. */
  cocks: { src: cocks, volume: 0.7, varies: 0.04 },
  bang: { src: bang, volume: 0.65, varies: 0.05 },
  shatters: { src: shatters, volume: 0.7, varies: 0.08 },
} as const satisfies Readonly<Record<string, Noise>>
