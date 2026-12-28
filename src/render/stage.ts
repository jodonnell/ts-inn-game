import type { Frame } from "./frame"
import type { BufferGeometry, Group, Material, Mesh, Object3D } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { WhereTo } from "@/src/sim/whereTo"
import type { World } from "@/src/sim/world"
import type { Crowd } from "./crowd"
import type { SpacePoint } from "@/src/shared/render/space"
import type { InnRoom } from "./innRooms"

/**
 * The inn as it is now. It grows in the middle of a game: whatever goes about in all of it asks
 * for its world anew each time it is shown, and doesn't keep it.
 */
export type Here = Readonly<{ world: World }>

/** What each part of the inn is built with. */
export type Stage = Here &
  Readonly<{
    config: Config
    /** For what isn't in one room only. */
    inn: Group
    roomOf: (map: string) => InnRoom
    /** For what goes anywhere. */
    material: Material
    /** For what is in one room only, which is quicker to light. */
    materialOf: (map: string) => Material
    /** Something solid by this name, of `material` if of no other. */
    meshOf: (shape: BufferGeometry, name: string, own?: Material) => Mesh
    /** A line round a shape, as round where things go: see `mark` in goals.ts. */
    markOf: (shape: BufferGeometry, name: string) => Group
    /** What several rooms have, by its name: made by the first that asks for it. */
    shared: <T>(name: string, make: () => T) => T
  }>

/** A light in a room, by its name, that isn't one of the lamps: how far it goes in tiles. */
export type MoreGlow = Readonly<{
  map: string
  at: SpacePoint
  color: number
  strength: number
  reach: number
}>

/** How a picture is shown, for what moves in it by itself. */
export type Moment = Readonly<{
  frame: Frame
  playerId: string
  seconds: number
  isCalm: boolean
}>

/** Something that is in the inn if there is more to the game than that. */
export type MoreView = Readonly<{
  mesh: Object3D
  /** With the rooms that are seen now, and where somebody has what is in both hands. */
  show: (
    state: GameState,
    shown: readonly string[],
    moment: Moment,
    trayOf: Crowd["trayOf"],
  ) => void
  /** In which of the rooms in view the lamps are off, though there is power. */
  dark?: (
    state: GameState,
    shown: readonly string[],
    isCalm: boolean,
  ) => readonly string[]
  /** Which of the rooms in view aren't drawn themselves, but only who and what else is there. */
  unseen?: (state: GameState, shown: readonly string[]) => readonly string[]
  /**
   * Where this player is to go, in place of where what they have in hand goes. It is
   * undefined if this has no say in it.
   */
  leads?: (state: GameState, playerId: string) => WhereTo | undefined
  /** What light it gives in the last picture, while no lamps are on. */
  glows?: () => readonly MoreGlow[]
}>

/** Something worked out from the inn, which is done again only once that has grown. */
export const workedOut = <T>(here: Here, work: (world: World) => T) => {
  let last: Readonly<{ world: World; result: T }> | undefined
  return (): T => {
    if (last?.world !== here.world)
      last = { world: here.world, result: work(here.world) }
    return last.result
  }
}
