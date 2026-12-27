import type { House, Piece } from "@/src/outside/town/sim/map/kinds"
import { isInPiece } from "@/src/outside/town/sim/map/places"

/* What of a house is in the way of the camera, which looks from the south-east. */

type At = Readonly<{ x: number; z: number }>

/** How far it is from there to where a house covers it, towards the camera, or null if it doesn't. */
const coveredAfter = (
  { x, y, width, depth }: Piece,
  at: Readonly<{ x: number; z: number }>,
) => {
  const from = Math.max(x - at.x, y - at.z)
  const to = Math.min(x + width - at.x, y + depth - at.z)
  return to <= Math.max(0, from) ? null : Math.max(0, from)
}
/** So much higher one sees with each tile, along x and z, towards the camera. */
const RISES = 1.685
const ABOUT = [
  [1.5, -1.5],
  [-1.5, 1.5],
  [-1.2, -1.2],
] as const
/** One is to see so many tiles in under a roof on posts, before one stands there. */
const UNDER = 5

const isAbout = ({ x, y, width, depth }: Piece, at: At) =>
  at.x > x - UNDER &&
  at.x < x + width + UNDER &&
  at.z > y - UNDER &&
  at.z < y + depth + UNDER

/** Whether its near walls and its roof have to go, and its far walls, for these to be seen. */
export const coversOf = (
  house: Piece & Pick<House, "isRoof">,
  { ground, top }: Readonly<{ ground: number; top: number }>,
  { own, foes }: Readonly<{ own: At | null; foes: readonly At[] }>,
) => {
  let [near, far] = [false, false]
  if (house.isRoof && own && isAbout(house, own)) near = true
  // Not only this player is to be seen, but also a little of what is about them.
  const about = own
    ? ABOUT.map(([dx, dz]) => ({ x: own.x + dx, z: own.z + dz })).filter(
        ({ x, z }) => !isInPiece(house, { x, y: z }),
      )
    : []
  for (const at of own ? [own, ...about, ...foes] : foes) {
    const isIn = isInPiece(house, { x: at.x, y: at.z })
    const after = coveredAfter(house, at)
    if (after === null) continue
    if (isIn || (after + 0.2) * RISES < top) near = true
    if (!isIn && after * RISES < ground + 0.4) far = true
  }
  return { near, far }
}
