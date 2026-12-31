import type { HouseId, ThingKind } from "@/src/outside/town/sim/map/kinds"
import type { Tools } from "./building"
import type { Mason } from "./mason"

/** What a town looks like besides its houses and what stands there. */
export type Scenery = Readonly<{
  /** What is lit so well, or shines so, that it is seen wherever one looks, as home is. */
  staysLit: ReadonlySet<ThingKind | HouseId>
  /** Everything that belongs to no thing of the map, by where it is. */
  dressing: readonly Readonly<{
    x: number
    z: number
    make: (tools: Tools) => void
  }>[]
  /** What is painted on its streets, and set into them. */
  paint: (m: Mason) => void
  /** What is written on its houses, and hangs there. */
  dressHouses: (tools: Tools) => void
}>
