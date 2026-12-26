import {
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
  type ShaderMaterial,
} from "three"
import type { Config } from "@/src/sim/config"
import { roomAt, type World } from "@/src/sim/world"
import type { conditionOf } from "./condition"
import { shadeWindowLight, type createLights } from "./lights"
import { screenShapes } from "./ornaments"
import { readyMesh, SHADED } from "./readyMesh"
import { buildRoom, type BuiltRoom } from "./room"
import { fireShapes, type createShine } from "./shine"
import type { Stage } from "./stage"
import { createStirring } from "./stirring"
import type { createSurfaces } from "./surfaces"
import { sharedWalls } from "./walls"
import { buildWallThings } from "./windowsAndLamps"

/*
 * The rooms of the inn as they are built, each with its windows and lamps, and what the
 * parts of the inn are made with.
 */

/** Builds every room, and adds it to the inn. */
export const createInnRooms = (
  world: World,
  config: Config,
  conditionIn: typeof conditionOf,
  {
    inn,
    surfaces,
    lights,
    shine,
    stillHere,
  }: Readonly<{
    inn: Group
    surfaces: ReturnType<typeof createSurfaces>
    lights: ReturnType<typeof createLights>
    shine: ReturnType<typeof createShine>
    /** Called after each room. */
    stillHere: () => void
  }>,
) => {
  const { material } = surfaces
  /**
   * What is in one room only is lit by its windows alone, which is quicker to
   * work out than going by where each spot of it is.
   */
  const materials = new Map(
    Object.entries(world.rooms).map(([map, room]) => {
      const own = surfaces.roomMaterial()
      lights.light(own, room)
      return [map, own]
    }),
  )
  const materialOf = (map: string) => materials.get(map)!
  const meshOf = (
    shape: BufferGeometry,
    name: string,
    own: Material = material,
  ) => {
    const mesh = readyMesh(shape, own, name, SHADED)
    shadeWindowLight(mesh)
    return mesh
  }

  const stirring = createStirring(config)
  /** What hangs on the walls of a room, which is lit as the rest of it. */
  const hungIn = (map: string) => {
    const hung = surfaces.roomMaterial()
    lights.light(hung, world.rooms[map])
    stirring.stir(hung, map === roomAt(world, world.desk))
    return hung
  }

  const rooms = new Map<string, BuiltRoom>()
  /** The light in the air of each room, which is gone while it is dark. */
  const airOf = new Map<string, Object3D[]>()
  /** What is left out of the plainest picture. */
  const inTheAir: Object3D[] = []
  /** Of phones: each is there only while it is on. */
  const screens: Mesh[] = []
  for (const [map, room] of Object.entries(world.rooms)) {
    const { pane, shade } = shine
    const shared = sharedWalls(world, map, config)
    const built = buildRoom(
      ...([room, materialOf(map), config, shared, pane] as const),
      ...([conditionIn(map), hungIn(map)] as const),
    )
    rooms.set(map, built)
    const { group, furniture, walls } = built
    if (furniture) shadeWindowLight(furniture)
    for (const { part, into } of walls) {
      into.add(buildWallThings(part, { solid: materialOf(map), pane, shade }))
      const air = shine.inAir(part)
      into.add(air)
      airOf.set(map, [...(airOf.get(map) ?? []), air])
      inTheAir.push(...air.children)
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
    for (const shape of screenShapes(room)) {
      screens.push(addShining("screen", shape, shine.screen))
    }
    for (const shape of fireShapes(room)) {
      addShining("fire", shape, shine.fire)
    }
    inn.add(group)
    stillHere()
  }

  const stage: Stage = {
    ...{ world, config, inn, material, meshOf, materialOf },
    roomOf: (map) => rooms.get(map)!,
  }
  return { stage, rooms, airOf, inTheAir, screens, stirring }
}
