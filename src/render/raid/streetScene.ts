import {
  DirectionalLight,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  PointLight,
  type BufferGeometry,
  type Material,
} from "three"
import type { TownMap, TownThing } from "@/src/sim/town/place"
import { lump } from "../bodies"
import { readyMesh, SHADED } from "../readyMesh"
import {
  block,
  cover,
  IRON,
  join,
  mixed,
  post,
  varnished,
  type Area,
} from "../shapes"
import { MAKERS, type ArenaScene } from "../yard/arenaScene"

/*
 * A plain street to try seeing and hearing in: blocks, and no more. The town of
 * src/render/town/ is to take its place.
 */

const UNITS = 3200
type Box = Readonly<{ x: number; y: number; width: number; height: number }>
const areaOf = ({ x, y, width, height }: Box): Area => ({
  ...{ x: x / UNITS, z: y / UNITS },
  ...{ width: width / UNITS, depth: height / UNITS },
})
const mess = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const SOLID: Readonly<Record<string, readonly [tall: number, color: number]>> =
  {
    ...{ shelf: [1.5, 0x7a5636], cupboard: [1.4, 0x8a5a3c] },
    ...{ sacks: [0.7, 0xc9b48a], counter: [0.8, 0x9a6a44] },
    ...{ oven: [1.2, 0x8d4a3a], table: [0.62, 0xa87848] },
    ...{ bench: [0.4, 0x7a5a3a], fountain: [0.6, 0x8f949e] },
  }

const shapesOf = (thing: TownThing): BufferGeometry[] => {
  const area = areaOf(thing)
  const { x, z, width, depth } = area
  switch (thing.kind) {
    case "wall":
      // Cut off at the height of a chest, for one to see into the room
      return [
        cover(block(area, 0, 1.3, 0xc9a58c, 0), "plaster", 0),
        block(area, 1.3, 0.04, 0x5b4a48, 0),
      ]
    case "hedge":
    case "inn": {
      const [tall, color] =
        thing.kind === "inn" ? [2.6, 0xb98d74] : [1.9, 0x5f5568]
      return [
        cover(block(area, 0, tall, color, 0), "plaster", 0),
        block(area, tall, 0.12, 0x4d3a42, 0),
      ]
    }
    case "car":
      return [
        block(
          { x, z: z + 0.1, width, depth: depth - 0.2 },
          ...([0.22, 0.5, 0x5d7f95, 0.12] as const),
        ),
        block(
          {
            x: x + width * 0.2,
            z: z + 0.2,
            width: width * 0.5,
            depth: depth - 0.4,
          },
          ...([0.7, 0.45, 0x2b3a48, 0.12] as const),
        ),
      ]
    case "crate":
    case "crates":
    case "cart":
    case "tree":
      return MAKERS[thing.kind](area)
    default: {
      const [tall, color] = SOLID[thing.kind] ?? [1, 0x888888]
      return [varnished(block(area, 0, tall, color, 0.03))]
    }
  }
}

const GROUNDS: Readonly<Record<string, readonly [number, number]>> = {
  road: [0x6a6874, 0x5b5966],
  square: [0x8f8579, 0x7c7268],
  floor: [0x9b7450, 0x8a6544],
}

/** Slabs a tile wide, by which one sees how fast one goes. */
const groundOf = ({ size, grounds }: TownMap) => {
  const shapes: BufferGeometry[] = []
  for (let z = 0; z < size.height / UNITS; z += 1)
    for (let x = 0; x < size.width / UNITS; x += 1) {
      const kind = grounds.findLast(
        ({ area }) =>
          (x + 0.5) * UNITS > area.x &&
          (x + 0.5) * UNITS < area.x + area.width &&
          (z + 0.5) * UNITS > area.y &&
          (z + 0.5) * UNITS < area.y + area.height,
      )?.kind
      const [one, other] = GROUNDS[kind ?? ""] ?? [0x5f7a4a, 0x4f6a40]
      const color = mixed(one, other, mess(x * 57 + z * 131))
      shapes.push(block({ x, z, width: 1, depth: 1 }, -0.1, 0.1, color, 0))
    }
  return shapes
}

export const createStreetScene = (
  map: TownMap,
  material: Material,
): ArenaScene => {
  const width = map.size.width / UNITS
  const depth = map.size.height / UNITS
  const group = new Group()
  const shapes: BufferGeometry[] = []
  const add = (
    made: readonly BufferGeometry[],
    name: string,
    by = material,
    shaded = SHADED,
  ) => {
    const shape = join(made)
    shapes.push(shape)
    group.add(readyMesh(shape, by, name, shaded))
  }
  add(groundOf(map), "ground", material, { receives: true })
  add(map.things.flatMap(shapesOf), "things")
  const glows = new MeshBasicMaterial()
  glows.color.setRGB(4, 2.4, 0.9)
  const lamps = map.lamps.map(({ x, y, up }) => ({
    ...{ x: x / UNITS, y: up, z: y / UNITS },
  }))
  add(
    lamps.map(({ x, y, z }) => lump([x, y, z], [0.11, 0.15, 0.11], 0xffffff)),
    ...(["lanterns", glows, {}] as const),
  )
  add(
    lamps.map(({ x, y, z }) => post({ x, z }, 0.05, 0.04, 0, y, IRON)),
    "posts",
  )

  const sky = new HemisphereLight(0x8fa6e0, 0x3a3448, 1.9)
  const moon = new DirectionalLight(0xc3d2ff, 2.5)
  moon.position
    .set(-9, 17, 5)
    .add(moon.target.position.set(width / 2, 0, depth / 2))
  moon.castShadow = true
  moon.shadow.mapSize.set(4096, 2048)
  Object.assign(moon.shadow.camera, {
    ...{ left: -width / 2, right: width / 2, top: 26, bottom: -26 },
    ...{ near: 1, far: 90 },
  })
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.03
  const lights = lamps.map(({ x, y, z }) => {
    const light = new PointLight(0xffb45e, 14, 10, 1.6)
    light.position.set(x, y + 0.2, z + 0.3)
    return light
  })
  group.add(sky, moon, moon.target, ...lights)
  return {
    group,
    size: { width, depth },
    setPlain(isPlain: boolean) {
      moon.castShadow = !isPlain
    },
    dispose() {
      for (const shape of shapes) shape.dispose()
      glows.dispose()
      moon.dispose()
    },
  }
}
