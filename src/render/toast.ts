import type { BufferGeometry } from "three"
import { block, join } from "@/src/shared/render/shapes"

/** Slices of toast. Burnt ones may still be on a tray of a game from when toast could burn. */
export const TOAST = {
  raw: 0xf0dcb0,
  good: 0xd08a35,
  burnt: 0x2a1d17,
} as const

/** One, standing on the floor with its middle at the origin. */
export const slice = (color: number): BufferGeometry =>
  block(
    { x: -0.085, z: -0.018, width: 0.17, depth: 0.036 },
    ...([0, 0.17, color, 0.012] as const),
  )

/** Both slices, around the middle of the slots of the toaster, up from their lower edge. */
export const toastShape = (how: "raw" | "good"): BufferGeometry =>
  join([-0.06, 0.06].map((off) => slice(TOAST[how]).translate(0, 0, off)))
