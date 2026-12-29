import type { Material, Mesh } from "three"
import type {
  HouseId,
  Piece,
  ThingKind,
} from "@/src/outside/town/sim/map/kinds"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import type { Tools } from "./building"
import { DRESSING, dressHouses } from "./dressing"
import { paintStreets } from "./ground"
import { createLife, type Heard, type Life } from "./life"
import type { Mason } from "./mason"
import { REFUGE_SCENERY, ROADSIDE_SCENERY } from "./roadsideScenery"
import { twistedScenery } from "./twistedScenery"

/** What a town looks like besides its houses and what stands there. */
export type Scenery = Readonly<{
  /** Where mist lies, besides that at the lake. */
  mistyWoods?: readonly Piece[]
  /** The moon is on all its trees, seen or not, and not only on those at the lake. */
  isWoodland?: true
  /** What is lit so well, or shines so, that it is seen wherever one looks, as home is. */
  staysLit?: ReadonlySet<ThingKind | HouseId>
  /** The light that lies about it, seen from everywhere. */
  createGlow?: () => Readonly<{
    mesh: Mesh
    shine: (bright: number) => void
    dispose: () => void
  }>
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
  /** All that moves by itself. */
  createLife: (
    material: Material,
    toolsOf: (m: Mason) => Tools,
    hears: (heard: Heard) => void,
    /** For what is to be seen wherever one looks. */
    lit: Material,
  ) => Life
}>

const OLD_SCENERY: Scenery = {
  ...{ dressing: DRESSING, dressHouses, createLife },
  paint: paintStreets,
}

export const sceneryOf = ({ id, twists }: Plan): Scenery =>
  twists
    ? twistedScenery()
    : id === "old"
      ? OLD_SCENERY
      : id === "refuge"
        ? REFUGE_SCENERY
        : ROADSIDE_SCENERY
