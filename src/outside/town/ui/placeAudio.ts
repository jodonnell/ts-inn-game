import { Howl } from "howler"
import neon from "@/assets/sfx/neon.wav"
import pump from "@/assets/sfx/pump.wav"
import tubes from "@/assets/sfx/tubes.wav"
import type { Hum } from "./humming"
import type { Point } from "@/src/shared/sim/places"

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
  pump: { src: pump, volume: 0.55, half: 9, far: 45 },
}
const loudAt = (what: Hum["what"], far: number) => {
  const { volume, half, far: most } = HUMS[what]
  return ((volume * half) / (half + far)) * Math.max(0, 1 - far / most)
}

export const createPlaceAudio = () => {
  const hums = new Map<Hum["what"], Readonly<{ howl: Howl; id: number }>>()
  return {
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
      for (const { howl } of hums.values()) howl.unload()
    },
  }
}
