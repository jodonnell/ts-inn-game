import { DataTexture, LinearFilter, RedFormat, UnsignedByteType } from "three"
import {
  isSeen,
  type Eyes,
  type Ground,
  type Look,
} from "@/src/outside/combat/sim/raid/sight"

const UNITS = 3200
/** It is looked at so often, in seconds, and takes so long until a place is known. */
const EVERY = 0.08
const TAKES = 0.5

/** Which places have been seen by now, as a picture of the map with a dot for each tile. */
export const createKnown = (ground: Ground) => {
  const width = Math.ceil(ground.size.width / UNITS)
  const depth = Math.ceil(ground.size.height / UNITS)
  const all = new Uint8Array(width * depth)
  const texture = new DataTexture(
    ...([all, width, depth, RedFormat, UnsignedByteType] as const),
  )
  texture.magFilter = texture.minFilter = LinearFilter
  // A row is as many bytes as it has dots.
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  let waited = EVERY

  return {
    texture,
    look(eyes: readonly (Eyes & Readonly<{ look: Look }>)[], passed: number) {
      waited += passed
      if (waited < EVERY) return
      const more = Math.ceil(Math.min(1, waited / TAKES) * 255)
      waited = 0
      let isNew = false
      for (const each of eyes) {
        const reach = Math.ceil(each.look.far / UNITS)
        const [x, y] = [each.x, each.y].map((at) => Math.floor(at / UNITS))
        const last = Math.min(depth - 1, y + reach)
        const right = Math.min(width - 1, x + reach)
        for (let row = Math.max(0, y - reach); row <= last; row += 1)
          for (let at = Math.max(0, x - reach); at <= right; at += 1) {
            const dot = row * width + at
            if (all[dot] === 255) continue
            const middle = { x: (at + 0.5) * UNITS, y: (row + 0.5) * UNITS }
            if (!isSeen(ground, each, each.look, middle)) continue
            all[dot] = Math.min(255, all[dot] + more)
            isNew = true
          }
      }
      if (isNew) texture.needsUpdate = true
    },
    /** For another try, in which nothing is known yet. */
    forget() {
      all.fill(0)
      texture.needsUpdate = true
    },
  }
}
export type Known = ReturnType<typeof createKnown>
