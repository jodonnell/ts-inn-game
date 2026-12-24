import type { BufferGeometry, Group, Material, Mesh } from "three"
import type { Config } from "@/src/sim/config"
import type { World } from "@/src/sim/world"
import type { BuiltRoom } from "./room"

/** What each part of the inn is built with. */
export type Stage = Readonly<{
  world: World
  config: Config
  /** For what isn't in one room only. */
  inn: Group
  roomOf: (map: string) => BuiltRoom
  /** For what goes anywhere. */
  material: Material
  /** For what is in one room only, which is quicker to light. */
  materialOf: (map: string) => Material
  /** Something solid by this name, of `material` if of no other. */
  meshOf: (shape: BufferGeometry, name: string, own?: Material) => Mesh
}>
