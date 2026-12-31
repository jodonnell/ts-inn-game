import { Howl } from "howler"
import jukebox from "@/assets/sfx/jukebox.wav"
import neon from "@/assets/sfx/neon.wav"
import rainfall from "@/assets/sfx/rain.wav"
import pump from "@/assets/sfx/pump.wav"
import rumble from "@/assets/sfx/rumble.wav"
import thunderclap from "@/assets/sfx/thunderclap.wav"
import tubes from "@/assets/sfx/tubes.wav"
import { airAt, thunderBetween } from "@/src/outside/town/render/air"
import type { Hum } from "./humming"
import type { Point } from "@/src/shared/sim/places"
import type { Weather } from "@/src/shared/sim/weather"

/* What the town itself is heard by, besides a fight and what players do in it: see yardAudio.ts and townAudio.ts. */

const TILE = 3200
/** What goes on all night, and from how many tiles away it is half as loud, or not heard. */
const HUMS: Readonly<
  Record<
    Hum["what"],
    Readonly<{ src: string; volume: number; half: number; far: number }>
  >
> = {
  neon: { src: neon, volume: 0.22, half: 3, far: 16 },
  tubes: { src: tubes, volume: 0.24, half: 5, far: 20 },
  jukebox: { src: jukebox, volume: 0.3, half: 6, far: 30 },
  pump: { src: pump, volume: 0.55, half: 9, far: 45 },
}
const loudAt = (what: Hum["what"], far: number) => {
  const { volume, half, far: most } = HUMS[what]
  return ((volume * half) / (half + far)) * Math.max(0, 1 - far / most)
}

/** How loud rain is that is as hard as it gets. */
const RAIN = 0.3
/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5

export const createPlaceAudio = () => {
  const thunder = {
    near: new Howl({ src: [thunderclap], volume: 0.6 }),
    far: new Howl({ src: [rumble], volume: 0.45 }),
  }
  /** The rain, once there has been any, and how loud it is. */
  let falls: Readonly<{ howl: Howl; id: number }> | null = null
  /** Up to when thunder was heard. */
  let heardBy: number | null = null
  const hums = new Map<Hum["what"], Readonly<{ howl: Howl; id: number }>>()
  return {
    /** To be told in every picture what weather it is, and at what time: see air.ts. */
    follow(weather: Weather | undefined, now: number) {
      const { rain } = airAt(weather, now, true)
      if (rain > 0 && !falls) {
        const howl = new Howl({ src: [rainfall], volume: 0, loop: true })
        falls = { howl, id: howl.play() }
      }
      if (rain > 0) falls!.howl.volume(RAIN * rain, falls!.id)
      else if (falls) {
        falls.howl.unload()
        falls = null
      }
      for (const near of thunderBetween(
        ...([weather, heardBy ?? now, now] as const),
      ))
        thunder[near >= CRACKS ? "near" : "far"].play()
      heardBy = now
    },
    /** To be told in every picture of what goes on all the time, and where one is. */
    stay(all: readonly Hum[], from: Point) {
      for (const [what, { howl, id }] of hums)
        if (!all.some((each) => each.what === what)) {
          howl.stop(id)
          howl.unload()
          hums.delete(what)
        }
      for (const { what, x, z } of all) {
        const loud = loudAt(
          what,
          Math.hypot(x - from.x / TILE, z - from.y / TILE),
        )
        let hum = hums.get(what)
        if (!hum) {
          if (loud === 0) continue
          const howl = new Howl({
            ...{ src: [HUMS[what].src], volume: 0, loop: true },
          })
          hums.set(what, (hum = { howl, id: howl.play() }))
        }
        hum.howl.volume(loud, hum.id)
      }
    },
    dispose() {
      const going = [...hums.values()].map(({ howl }) => howl)
      const all = Object.values(thunder)
      for (const howl of [...all, falls?.howl, ...going]) howl?.unload()
    },
  }
}
