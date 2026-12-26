import type {
  Mesh,
  BufferGeometry,
  Material,
  Object3D,
  ShaderMaterial,
} from "three"
import type { Config } from "@/src/sim/config"
import { roomAt, type RoomMap, type World } from "@/src/sim/world"
import type { conditionOf } from "./condition"
import { shadeWindowLight, type createLights } from "./lights"
import { screenShapes } from "./ornaments"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { buildingRoom, type BuiltRoom } from "./room"
import { fireShapes, type createShine } from "./shine"
import type { createStirring } from "./stirring"
import type { createSurfaces } from "@/src/shared/render/surfaces"
import { sharedWalls } from "./walls"
import { buildWallThings } from "./windowsAndLamps"

/*
 * The rooms of the inn as they are built, each with its windows and lamps.
 */

/** A room as it is built, with what lights it. */
export type InnRoom = BuiltRoom &
  Readonly<{
    /** What it was built from, by which its light goes. */
    room: RoomMap
    /** What is in this room only is drawn with it. */
    material: Material
    /** The light in its air, which is gone while it is dark. */
    air: readonly Object3D[]
    /** Of phones: each is there only while it is on. */
    screens: readonly Mesh[]
    /** Makes another material like its own. */
    makeMaterial: () => Material
    /** Frees its materials. Its shapes are freed by who has the scene. */
    dispose: () => void
  }>

/** Gives what builds any room of an inn, bit by bit. */
export const createRoomBuilder = (
  config: Config,
  conditionIn: typeof conditionOf,
  {
    surfaces,
    lights,
    shine,
    stirring,
  }: Readonly<{
    surfaces: ReturnType<typeof createSurfaces>
    lights: ReturnType<typeof createLights>
    shine: ReturnType<typeof createShine>
    stirring: ReturnType<typeof createStirring>
  }>,
) =>
  function* (world: World, map: string): Generator<undefined, InnRoom> {
    const room = world.rooms[map]
    const materials: Material[] = []
    /**
     * What is in one room only is lit by its windows alone, which is quicker to
     * work out than going by where each spot of it is.
     */
    const makeMaterial = () => {
      const own = surfaces.roomMaterial()
      lights.light(own, room)
      materials.push(own)
      return own
    }
    const material = makeMaterial()
    // What hangs on its walls is lit as the rest of it.
    const hung = makeMaterial()
    stirring.stir(hung, map === roomAt(world, world.desk))

    const { pane, shade } = shine
    const shared = sharedWalls(world, map, config)
    const built = yield* buildingRoom(
      ...([room, material, config, shared, pane] as const),
      ...([conditionIn(map), hung, surfaces.mask] as const),
    )
    const { group, furniture, walls } = built
    if (furniture) shadeWindowLight(furniture)
    const air: Object3D[] = []
    for (const { part, into } of walls) {
      into.add(buildWallThings(part, { solid: material, pane, shade }))
      const inIt = shine.inAir(part)
      into.add(inIt)
      air.push(inIt)
      yield
    }
    const addShining = (
      name: string,
      shape: BufferGeometry,
      own: ShaderMaterial,
    ) => {
      const mesh = readyMesh(shape, own, name)
      group.add(mesh)
      return mesh
    }
    const screens = screenShapes(room).map((shape) =>
      addShining("screen", shape, shine.screen),
    )
    for (const shape of fireShapes(room)) addShining("fire", shape, shine.fire)
    return {
      ...built,
      ...{ room, material, air, screens, makeMaterial },
      dispose() {
        for (const each of materials) each.dispose()
      },
    }
  }
