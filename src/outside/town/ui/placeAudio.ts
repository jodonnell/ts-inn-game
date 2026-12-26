import { Howl } from "howler"
import bark from "@/assets/sfx/bark.wav"
import patter from "@/assets/sfx/patter.wav"
import ring from "@/assets/sfx/ring.wav"
import slam from "@/assets/sfx/slam.wav"
import type { Heard } from "@/src/outside/town/render/life"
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
  return {
    /** Plays it as heard from where this player is. */
    hear({ what, x, z }: Heard, from: Point) {
      const far = Math.hypot(x - from.x / TILE, z - from.y / TILE)
      const howl = howls[what]
      if (far > FAR || howl.state() !== "loaded") return
      const id = howl.play()
      howl.volume((NOISES[what].volume * HALF) / (HALF + far), id)
    },
    dispose() {
      for (const howl of [...Object.values(howls), falls]) howl?.unload()
    },
  }
}
