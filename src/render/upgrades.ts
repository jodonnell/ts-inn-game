import type { BufferGeometry } from "three"
import { bedOf } from "@/src/sim/beds"
import { bedIdOf } from "@/src/sim/betterBeds"
import { isCatOn } from "@/src/sim/cat"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { spotOf, STANDING, type Standing } from "@/src/sim/upgradeSpots"
import { middleOf, type Point, type World } from "@/src/sim/world"
import { TOPS } from "./furniture"
import { OF_MANAGER, picture } from "./paintings"
import {
  ball,
  block,
  BRASS,
  cover,
  cutout,
  glazed,
  IRON,
  join,
  mixed,
  polished,
  rod,
  spindle,
  turnedSouth,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * What the inn has bought in the shop and one can see. All of it is made at the start, and
 * shown once the inn has it. It is only looks, and blocks nobody.
 */

const HERE = { x: 0, z: 0 }

/** Greenish and pale, as nothing here is seen through. */
const GLASS = 0xb9d3c6

/** A jar with a few coins and a note in it, and a brass rim. */
const tipJar = (): BufferGeometry[] => [
  glazed(
    spindle(
      HERE,
      [
        [0.085, 0],
        [0.1, 0.03],
        [0.1, 0.1],
      ],
      mixed(GLASS, BRASS, 0.65),
      16,
    ),
  ),
  glazed(
    spindle(
      HERE,
      [
        [0.1, 0.1],
        [0.1, 0.19],
        [0.075, 0.235],
      ],
      GLASS,
      16,
    ),
  ),
  polished(
    spindle(
      HERE,
      [
        [0.078, 0.23],
        [0.09, 0.24],
        [0.088, 0.265],
        [0.07, 0.265],
        [0, 0.24],
      ],
      BRASS,
      16,
    ),
  ),
  // The corner of a note that somebody has left
  cover(ball({ x: 0.02, z: 0 }, 0.27, 0.035, 0x6f9a6a, 0.6), "plain", 0),
]

/** A green parrot on a perch of brass, with its beak to the south-east. */
const parrot = (): BufferGeometry[] => {
  const [green, dark, red, yellow] = [0x3f9a4a, 0x2b6f3a, 0xd8433b, 0xf0be57]
  const perch = 0.2
  const bird = [
    // Its tail, below the perch, and its body and head over it
    cover(
      block(
        { x: -0.03, z: -0.1, width: 0.06, depth: 0.03 },
        ...([perch - 0.13, 0.2, dark, 0.012] as const),
      ),
      "plain",
      0,
    ),
    cover(ball(HERE, perch + 0.12, 0.085, green, 1.35), "plain", 0),
    ...[-1, 1].map((side) =>
      cover(
        ball({ x: side * 0.07, z: -0.015 }, perch + 0.11, 0.045, dark, 1.9),
        "plain",
        0,
      ),
    ),
    cover(ball({ x: 0, z: 0.03 }, perch + 0.27, 0.072, red), "plain", 0),
    cover(
      ball({ x: 0, z: 0.1 }, perch + 0.255, 0.032, yellow, 1.3),
      "plain",
      0,
    ),
    ...[-1, 1].map((side) =>
      glazed(ball({ x: side * 0.045, z: 0.08 }, perch + 0.295, 0.017, IRON)),
    ),
  ].map((shape) => shape.rotateY(0.6))
  return [
    polished(
      spindle(
        HERE,
        [
          [0.1, 0],
          [0.09, 0.02],
          [0.014, 0.03],
          [0.014, perch],
          [0, perch],
        ],
        BRASS,
        16,
      ),
    ),
    polished(
      rod(
        [
          [-0.13, perch, 0],
          [0, perch, 0],
          [0.13, perch, 0],
        ],
        0.014,
        BRASS,
      ),
    ),
    ...bird,
  ]
}

/** The colours of the cat in the picture on the wall, as it is the same one. */
const [GINGER, CREAM] = [0xd98a3c, 0xfbeedb]

/** The cat, curled up around its middle, with its head to the south. */
const curledCat = (): BufferGeometry[] => {
  const matt = (shape: BufferGeometry) => cover(shape, "plain", 0)
  const head = { x: 0.08, z: 0.13 }
  return [
    matt(ball(HERE, 0.09, 0.19, GINGER, 0.62)),
    matt(
      ball({ x: -0.05, z: 0.06 }, 0.09, 0.13, mixed(GINGER, CREAM, 0.25), 0.6),
    ),
    matt(ball(head, 0.11, 0.095, GINGER, 0.9)),
    matt(ball({ x: head.x, z: head.z + 0.065 }, 0.09, 0.045, CREAM, 0.8)),
    ...[-1, 1].map((side) =>
      matt(
        spindle(
          { x: head.x + side * 0.055, z: head.z },
          [
            [0.035, 0.16],
            [0, 0.24],
          ],
          GINGER,
          8,
        ),
      ),
    ),
    // Shut eyes, and its tail around it
    ...[-1, 1].map((side) =>
      matt(
        block(
          {
            x: head.x + side * 0.04 - 0.018,
            z: head.z + 0.082,
            width: 0.036,
            depth: 0.012,
          },
          ...([0.125, 0.01, 0x3a2418, 0] as const),
        ),
      ),
    ),
    matt(
      rod(
        [
          [0.17, 0.05, -0.04],
          [0.1, 0.045, -0.18],
          [-0.1, 0.045, -0.18],
          [-0.2, 0.045, -0.02],
          [-0.15, 0.045, 0.14],
        ],
        0.034,
        GINGER,
      ),
    ),
  ]
}

const cushion = (width: number, depth: number): BufferGeometry[] => [
  cover(
    block({ x: 0, z: 0, width, depth }, 0, 0.1, 0x3f86ad, 0.05),
    "plain",
    0,
  ),
]

const DRAPE = 0x8b2f3a
/** How high the drapes over a better bed hang from, clear of its headboard. */
const CROWN = 1.6

/** Drapes that part from a gilded crown to both posts of a headboard, over a bed so wide. */
const bedCrown = (width: number): BufferGeometry[] => {
  const middle = width / 2
  const drape = (side: -1 | 1) => {
    const at = (out: number, up: number) => [middle + side * out, up] as const
    const corners = [
      at(0.03, CROWN),
      at(0.2, CROWN),
      at(middle - 0.12, 1.3),
      at(middle - 0.02, 0.92),
      at(middle - 0.2, 0.92),
      at(middle - 0.36, 1.22),
      at(0.03, CROWN - 0.12),
    ]
    // Seen from the south, whichever side it is on
    return cutout(
      side === 1 ? corners.toReversed() : corners,
      0.05,
      0.05,
      DRAPE,
    )
  }
  return [
    cover(drape(-1), "plain", 0),
    cover(drape(1), "plain", 0),
    polished(
      block(
        { x: middle - 0.26, z: 0.02, width: 0.52, depth: 0.16 },
        CROWN - 0.03,
        0.09,
        BRASS,
      ),
    ),
    ...[-0.2, 0, 0.2].map((out) =>
      polished(ball({ x: middle + out, z: 0.1 }, CROWN + 0.1, 0.05, BRASS)),
    ),
  ]
}

/** The colours of what is in the vending machine, from its top shelf down. */
const SNACKS = [
  [0xd8433b, 0xf0be57, 0x3f86ad, 0x6f9a6a],
  [0xf0be57, 0x6f9a6a, 0xd8433b, 0xb8543f],
  [0x3f86ad, 0xe06a50, 0xf0be57, 0x8c303d],
]

/** A flat machine on the wall at the back, so wide and so deep. */
const vendingMachine = (width: number, depth: number): BufferGeometry[] => {
  const [red, dark, tall] = [0xb7352f, 0x2b2f35, 1.6]
  const bag = 0.15
  const front = depth - 0.04
  return [
    glazed(block({ x: 0, z: 0, width, depth: front }, 0, tall, red)),
    // The window that one sees them through, and the light over it
    glazed(
      block(
        { x: 0.07, z: front - 0.01, width: width - 0.32, depth: 0.03 },
        ...([0.55, 0.88, dark, 0.01] as const),
      ),
    ),
    cover(
      block(
        { x: 0.07, z: front - 0.01, width: width - 0.14, depth: 0.03 },
        ...([1.46, 0.09, 0xfff3d0, 0.01] as const),
      ),
      "plain",
      0.3,
    ),
    ...SNACKS.flatMap((shelf, row) =>
      shelf.map((color, i) =>
        glazed(
          block(
            { x: 0.09 + i * bag, z: front, width: bag - 0.03, depth: 0.04 },
            ...([1.2 - row * 0.28, 0.19, color, 0.012] as const),
          ),
        ),
      ),
    ),
    // Where the money goes in, and the snack comes out
    polished(
      block(
        { x: width - 0.18, z: front - 0.01, width: 0.1, depth: 0.04 },
        ...([0.95, 0.22, BRASS, 0.01] as const),
      ),
    ),
    block(
      { x: 0.14, z: front - 0.01, width: width - 0.28, depth: 0.03 },
      ...([0.2, 0.2, dark, 0.01] as const),
    ),
  ]
}

/** A small tin with two foam plugs in it, around its middle. */
const earplugs = (): BufferGeometry[] => [
  polished(
    spindle(
      HERE,
      [
        [0.085, 0],
        [0.085, 0.035],
        [0.07, 0.035],
        [0, 0.02],
      ],
      0xc9cdd0,
      16,
    ),
  ),
  ...[-0.03, 0.03].map((x) =>
    cover(ball({ x, z: 0 }, 0.05, 0.028, 0xf08a3c), "plain", 0),
  ),
]

/** A cabinet with a screen between two speakers, so wide, and a microphone on top of it. */
const karaoke = (width: number, depth: number): BufferGeometry[] => {
  const [purple, dark, pink] = [0x54306f, 0x211a2b, 0xf07ab0]
  const top = 0.95
  const middle = width / 2
  return [
    glazed(block({ x: 0, z: 0, width, depth: depth - 0.04 }, 0, top, purple)),
    glazed(
      block(
        { x: 0.2, z: depth - 0.05, width: width - 0.4, depth: 0.03 },
        ...([0.5, 0.34, 0x5fc4d8, 0.01] as const),
      ),
    ),
    // The words that one sings along to
    ...[0.75, 0.67, 0.59].map((up, i) =>
      cover(
        block(
          {
            x: 0.26,
            z: depth - 0.022,
            width: width - 0.52 - 0.06 * i,
            depth: 0.006,
          },
          ...([up, 0.03, 0xfff6dc, 0] as const),
        ),
        "plain",
        0,
      ),
    ),
    ...[0.1, width - 0.1].flatMap((x) =>
      [0.24, 0.62].map((up) =>
        cover(
          turnedSouth(
            [x, up, depth - 0.045],
            [
              [0.075, 0],
              [0.07, 0.02],
              [0.02, 0.008],
              [0, 0.02],
            ],
            dark,
            14,
          ),
          "plain",
          0.4,
        ),
      ),
    ),
    ...[0x3f86ad, pink, 0xf0be57, pink, 0x3f86ad].map((color, i) =>
      glazed(
        ball(
          { x: middle + (i - 2) * 0.15, z: depth - 0.05 },
          top - 0.045,
          0.024,
          color,
        ),
      ),
    ),
    polished(
      rod(
        [
          [middle, top, 0.14],
          [middle, top + 0.1, 0.14],
          [middle + 0.03, top + 0.16, 0.17],
        ],
        0.012,
        BRASS,
      ),
    ),
    glazed(ball({ x: middle + 0.035, z: 0.175 }, top + 0.185, 0.036, dark)),
  ]
}

/** Of something made to face the south, along a wall that faces the east. */
const turnedEast = (shapes: BufferGeometry[], width: number) =>
  shapes.map((shape) => shape.rotateY(Math.PI / 2).translate(0, 0, width))

/** What one sees of something the inn has, and where: the corner of it on the map. */
type Seen = Readonly<{
  id: GameState["innOwns"][number]
  name: string
  room: string
  at: Point
  /** How high over the floor it stands or hangs. */
  height: number
  shapes: () => BufferGeometry[]
  /** Whether it is there in an inn that has it, if it isn't always. */
  isThere?: (state: GameState) => boolean
}>

/** How each of those looks that stand somewhere, from the corner of their area. */
const LOOKS: Readonly<
  Record<
    Standing,
    Readonly<{
      name: string
      height: number
      shapes: (width: number, depth: number) => BufferGeometry[]
    }>
  >
> = {
  cat: { ...{ name: "cat's cushion", height: 0, shapes: cushion } },
  tipJar: {
    ...{ name: "tip jar", height: TOPS.desk },
    shapes: (width, depth) =>
      tipJar().map((shape) => shape.translate(width / 2, 0, depth / 2)),
  },
  karaoke: {
    ...{ name: "karaoke machine", height: 0 },
    shapes: (depth, width) => turnedEast(karaoke(width, depth), width),
  },
  parrot: {
    ...{ name: "parrot", height: TOPS.desk },
    shapes: (width, depth) =>
      parrot().map((shape) => shape.translate(width / 2, 0, depth / 2)),
  },
  portrait: {
    ...{ name: "portrait of the manager", height: 0.06 },
    // It is made facing the south, and turned to the east.
    shapes: (_, width) =>
      picture(width, OF_MANAGER, 0, 1).map((shape) =>
        shape.rotateY(Math.PI / 2).translate(0, 0, width / 2),
      ),
  },
  vendingMachine: {
    ...{ name: "vending machine", height: 0, shapes: vendingMachine },
  },
}

const standing = (world: World, config: Config): readonly Seen[] =>
  STANDING.flatMap((id) => {
    const spot = spotOf(world, id, config)
    if (!spot) return []
    const { room, area } = spot
    const { unitsPerTile } = config
    const { name, height, shapes } = LOOKS[id]
    const [width, depth] = [area.width, area.height].map(
      (each) => each / unitsPerTile,
    )
    return [
      {
        ...{ id, name, room, at: area, height },
        shapes: () => shapes(width, depth),
      },
    ]
  })

/** How high the quilt of a made bed is. */
const ON_BED = 0.62

/** The same over the bed of each guest room, for once that is a better one. */
const overBeds = (world: World, { unitsPerTile }: Config): readonly Seen[] =>
  Object.keys(world.guestRooms).flatMap((room) => {
    const bed = bedOf(world, room)
    if (!bed) return []
    return [
      {
        ...{ id: bedIdOf(room), name: `${room}: bed crown`, room, height: 0 },
        at: bed,
        shapes: () => bedCrown(bed.width / unitsPerTile),
      },
    ]
  })

/** The cat, on its cushion or on a guest's bed. */
const cats = (world: World, config: Config): readonly Seen[] => {
  const home = spotOf(world, "cat", config)
  const lying = { id: "cat", shapes: curledCat } as const
  const onBeds = Object.keys(world.guestRooms).flatMap((room) => {
    const bed = bedOf(world, room)
    if (!bed) return []
    const { x, y, width, height } = bed
    return [
      {
        ...{ ...lying, name: `${room}: the inn's cat`, room, height: ON_BED },
        at: { x: x + 0.52 * width, y: y + 0.72 * height },
        isThere: (state: GameState) => isCatOn(state, bed.id),
      },
    ]
  })
  if (!home) return onBeds
  return [
    ...onBeds,
    {
      ...{ ...lying, name: "the inn's cat", room: home.room, height: 0.09 },
      at: middleOf(home.area),
      isThere: ({ cat }: GameState) => cat?.on === undefined,
    },
  ]
}

/** On a nightstand of each guest room, at the front of it, clear of its lamp */
const byBeds = (world: World): readonly Seen[] =>
  Object.keys(world.guestRooms).flatMap((room) => {
    const { furniture, scenery } = world.rooms[room]
    const stand = [...furniture, ...scenery.standing].find(
      ({ kind }) => kind === "nightstand",
    )
    if (!stand) return []
    const at = {
      x: stand.x + 0.78 * stand.width,
      y: stand.y + 0.82 * stand.height,
    }
    const name = `${room}: earplugs`
    return [
      {
        id: "earplugs",
        name,
        room,
        at,
        height: TOPS.nightstand,
        shapes: earplugs,
      },
    ]
  })

/** Builds all of it that is in a room, and shows what the inn has by now. */
export const createUpgradeViews = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
) => {
  const all = [
    ...standing(world, config),
    ...overBeds(world, config),
    ...byBeds(world),
    ...cats(world, config),
  ].filter(({ room }) => room === map)
  const views = all.map(({ id, name, at, height, shapes, isThere }) => {
    const mesh = meshOf(join(shapes()), name, materialOf(map))
    mesh.position.copy(toSpace(at, height, config))
    mesh.visible = false
    roomOf(map).group.add(mesh)
    return { id, mesh, isThere }
  })
  return (state: GameState) => {
    for (const { id, mesh, isThere = () => true } of views)
      mesh.visible = state.innOwns.includes(id) && isThere(state)
  }
}
