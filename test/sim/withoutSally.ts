import type { World } from "@/src/sim/world"

/** The inn without the maid, for tests of what happens when nobody helps. */
export const withoutSally = (world: World): World => {
  const { smokingSpot: _, ...others } = world
  void _
  return others
}
