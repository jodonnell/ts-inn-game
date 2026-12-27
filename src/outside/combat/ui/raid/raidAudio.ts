import { Howl } from "howler"
import patter from "@/assets/sfx/patter.wav"
import rumble from "@/assets/sfx/rumble.wav"
import snore from "@/assets/sfx/snore.wav"
import voice from "@/assets/sfx/voice.wav"
import shout from "@/assets/sfx/yard-shout.wav"
import type { Ground } from "@/src/outside/combat/sim/raid/ground"
import { heardFrom, type Sound } from "@/src/outside/combat/sim/raid/hearing"
import { isHunter } from "@/src/outside/combat/sim/raid/moods"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import type { Point } from "@/src/shared/sim/places"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { HUNTER_NOISES } from "./hunterNoises"
import { panOf } from "./signs"

type Noise = Readonly<{
  src: string
  volume: number
  rate: number
  /** Only so much of it, from there on, in ms. */
  part?: readonly [number, number]
}>

/** What they are heard by, each by a sound that the inn has. */
const NOISES: Readonly<Record<Sound | "notices", Noise>> = {
  wheels: { src: rumble, volume: 0.55, rate: 1.7, part: [900, 1250] },
  shuffles: { src: patter, volume: 0.6, rate: 0.62 },
  snores: { src: snore, volume: 0.5, rate: 0.9 },
  mutters: { src: voice, volume: 0.5, rate: 0.72 },
  gallops: { ...HUNTER_NOISES.gallops, rate: 1 },
  pads: { ...HUNTER_NOISES.pads, rate: 1 },
  clinks: { ...HUNTER_NOISES.clinks, rate: 1 },
  notices: { src: shout, volume: 0.6, rate: 1.25 },
}
const TILE = 3200
/** Whoever notices somebody is heard from so far, in tiles. */
const NOTICES = 16
/** More at once would only be a din. */
const MOST = 5

/** What is heard of those who are about, each from its side. */
export const createRaidAudio = (ground: Ground) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([name, { src, volume, part }]) => [
      name,
      new Howl({
        ...{ src: [src], volume },
        ...(part && { sprite: { part: [part[0], part[1]] } }),
      }),
    ]),
  ) as Record<Sound | "notices", Howl>
  /** The last slot of each that was played, and what they were at. */
  const slots = new Map<string, number>()
  const moods = new Map<string, Mood>()

  const play = (
    name: Sound | "notices",
    loud: number,
    pan: number,
    varies: number,
  ) => {
    const howl = howls[name]
    if (howl.state() !== "loaded") return
    const { volume, rate, part } = NOISES[name]
    const id = howl.play(part && "part")
    howl.volume(volume * loud, id)
    howl.rate(rate * (0.94 + 0.12 * varies), id)
    howl.stereo(pan, id)
  }

  return {
    /** Plays what is to be heard at a moment, as heard from there. Call it for each picture. */
    hear(yard: Pick<Yard, "seed" | "foes">, now: number, ear: Point) {
      for (const id in yard.foes) {
        const foe = yard.foes[id]
        const mood = foe.mind?.mood
        const was = moods.get(id)
        if (!mood || mood === was) continue
        moods.set(id, mood)
        const far = farBetween(foe, ear) / TILE
        // Those who hunt say nothing: their steps tell.
        const isLoud = mood === "chases" && was && !isHunter(foe.kind)
        if (isLoud && far < NOTICES)
          play("notices", 1 - far / NOTICES, panOf(ear, foe), Math.random())
      }
      for (const each of heardFrom(ground, yard, now, ear).slice(0, MOST)) {
        const { id, sound, slot, says, loud, at } = each
        // What they say is one sound, however long they are at it.
        const key = sound === "mutters" ? -1 - says : slot
        if (slots.get(id) === key) continue
        slots.set(id, key)
        play(sound, loud, panOf(ear, at), Math.random())
      }
    },
    dispose() {
      for (const howl of Object.values(howls)) howl.unload()
    },
  }
}
export type RaidAudio = ReturnType<typeof createRaidAudio>
