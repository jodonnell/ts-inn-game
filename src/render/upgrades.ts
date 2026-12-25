import type { BufferGeometry } from "three"
import { bedOf } from "@/src/sim/beds"
import { bedIdOf } from "@/src/sim/betterBeds"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Point, World } from "@/src/sim/world"
import { TOPS } from "./furniture"
import {
  ball,
  block,
  BRASS,
  cover,
  cutout,
  glazed,
  join,
  mixed,
  polished,
  spindle,
} from "./shapes"
import { toSpace } from "./space"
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

/** What one sees of something the inn has, and where: in tiles from the corner of a room. */
type Seen = Readonly<{
  id: GameState["innOwns"][number]
  name: string
  room: string
  at: Point
  /** How high over the floor it stands or hangs. */
  height: number
  shapes: () => BufferGeometry[]
}>

const IN_ROOMS: readonly Seen[] = [
  {
    // On the desk, between the bell and the post
    ...{ id: "tipJar", name: "tip jar", room: "lobby" },
    ...{ at: { x: 5.6, y: 7.65 }, height: TOPS.desk, shapes: tipJar },
  },
]

/** The same over the bed of each guest room, for once that is a better one. */
const overBeds = (world: World, { unitsPerTile }: Config): readonly Seen[] =>
  Object.keys(world.guestRooms).flatMap((room) => {
    const bed = bedOf(world, room)
    if (!bed) return []
    const corner = world.rooms[room]
    return [
      {
        ...{ id: bedIdOf(room), name: `${room}: bed crown`, room, height: 0 },
        at: {
          x: (bed.x - corner.x) / unitsPerTile,
          y: (bed.y - corner.y) / unitsPerTile,
        },
        shapes: () => bedCrown(bed.width / unitsPerTile),
      },
    ]
  })

/** Builds all of it, and shows what the inn has by now. */
export const createUpgradeViews = ({
  world,
  config,
  roomOf,
  materialOf,
  meshOf,
}: Stage) => {
  const all = [...IN_ROOMS, ...overBeds(world, config)]
  const views = all.flatMap(({ id, name, room, at, height, shapes }) => {
    const corner = world.rooms[room] as World["rooms"][string] | undefined
    if (!corner) return []
    const { unitsPerTile } = config
    const spot = {
      x: corner.x + at.x * unitsPerTile,
      y: corner.y + at.y * unitsPerTile,
    }
    const mesh = meshOf(join(shapes()), name, materialOf(room))
    mesh.position.copy(toSpace(spot, height, config))
    mesh.visible = false
    roomOf(room).group.add(mesh)
    return [{ id, mesh }]
  })
  return ({ innOwns }: Pick<GameState, "innOwns">) => {
    for (const { id, mesh } of views) mesh.visible = innOwns.includes(id)
  }
}
