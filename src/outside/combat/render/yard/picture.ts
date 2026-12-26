import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { ScreenPoint } from "@/src/shared/render/camera"
import type { SpacePoint } from "@/src/shared/render/space"

/** A picture of the fight that was drawn, for what is over it. */
export type YardPicture = Readonly<{
  arena: Arena
  yard: Yard
  /** Of the window. */
  size: Readonly<{ width: number; height: number }>
  /** The moment that is drawn, in steps. */
  now: number
  /** Where somebody or something is in the window. */
  toScreen: (point: SpacePoint) => ScreenPoint
  pixelsPerTile: number
  /** Where a fighter or a guest is drawn, in tiles, by their id. */
  placeOf: (id: string) => SpacePoint | undefined
}>
