import { Howl } from "howler"
import bark from "@/assets/sfx/bark.wav"
import jukebox from "@/assets/sfx/jukebox.wav"
import neon from "@/assets/sfx/neon.wav"
import patter from "@/assets/sfx/patter.wav"
import pump from "@/assets/sfx/pump.wav"
import ring from "@/assets/sfx/ring.wav"
import slam from "@/assets/sfx/slam.wav"
import tubes from "@/assets/sfx/tubes.wav"
import type { Heard } from "@/src/outside/town/render/life"
import type { Hum } from "./humming"
import type { Point } from "@/src/shared/sim/places"

/* What the town itself is heard by, besides a fight and what players do in it: see yardAudio.ts and townAudio.ts. */

const TILE = 3200
/** From so many tiles away something is half as loud, and from so many it isn't heard. */
const HALF = 5
const FAR = 26

const NOISES: Readonly<
  Record<Heard["what"], Readonly<{ src: string; volume: number }>>
> = {
  bark: { src: bark, volume: 0.3 },
  bang: { src: slam, volume: 0.16 },
  ring: { src: ring, volume: 0.32 },
}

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

export const createPlaceAudio = ({ rain }: Readonly<{ rain: number }>) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([what, { src, volume }]) => [
      what,
      new Howl({ src: [src], volume }),
    ]),
  ) as Record<Heard["what"], Howl>
  const falls =
    rain > 0
      ? new Howl({ src: [patter], volume: 0.3 * rain, loop: true })
      : null
  falls?.play()
  const hums = new Map<Hum["what"], Readonly<{ howl: Howl; id: number }>>()
  return {
    /** Plays it as heard from where this player is. */
    hear({ what, x, z }: Heard, from: Point) {
      const far = Math.hypot(x - from.x / TILE, z - from.y / TILE)
      const howl = howls[what]
      if (far > FAR || howl.state() !== "loaded") return
      const id = howl.play()
      howl.volume((NOISES[what].volume * HALF) / (HALF + far), id)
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
      for (const howl of [...Object.values(howls), falls, ...going])
        howl?.unload()
    },
  }
}
