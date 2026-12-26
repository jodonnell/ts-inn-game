import type { Config } from "./config"
import {
  BOARD,
  LAID_AGAIN,
  laidBoards,
  wrap,
} from "@/src/shared/sim/floorBoards"
import { randomFrom } from "@/src/shared/sim/random"
import { distanceSquared, isInReach, isNear } from "./reach"
import { hasUpgrade, type Equipped } from "./upgrades"
import { isStuck } from "./walking"
import {
  middleOf,
  type Door,
  type Floor,
  type OnWall,
  type Point,
  type Rect,
  type RoomMap,
} from "./world"

/*
 * What is run down about the rooms of the inn as a game starts: where cobwebs hang, and
 * which boards of the floors are broken. It is worked out from the rooms as they are, once,
 * as the world is built.
 */

/** A cobweb high on a wall. It is the floor in front of it, from where it is swept. */
export type Web = Rect &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    /**
     * In the back corner, from wall to wall, or at the other end of one of them, or
     * from the moulding of a long one.
     */
    kind: "corner" | "end" | "along"
    /** The point of its wall that it hangs from. */
    on: OnWall
  }>

const BROKEN = ["loose", "missing", "bent", "mended"] as const

/**
 * A board of a floor that is broken, or was made good with whatever was at hand. It is low
 * enough to walk over.
 */
export type LooseBoard = Rect &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    kind: (typeof BROKEN)[number]
    /** Nobody gets right beside it, so it is repaired from as far off as other jobs are done. */
    isTucked?: true
  }>

/** How far a door goes to both sides of its middle with its frame, in tiles. */
const DOOR = 0.83

type Span = Readonly<{ from: number; to: number }>

/** Where the doors of a wall are with their frames: along it, and the wall itself. */
const doorsOf = ({ doors }: RoomMap, { unitsPerTile }: Config) =>
  doors.map((door) => {
    const { x, y, width, height, facing = "south" }: Door = door
    const isAlongX = facing === "south" || facing === "north"
    const middle = isAlongX ? x + width / 2 : y + height / 2
    const half = DOOR * unitsPerTile
    const walls = { south: y, east: x, west: x + width, north: y + height }
    return {
      ...{ facing, isAlongX, wall: walls[facing] },
      ...{ from: middle - half, to: middle + half },
    }
  })

/** How much room a web takes to the side, in tiles, at the end of a wall and along it. */
const WEB = { end: 0.4, along: 0.5 }
/** Along a wall there is one for about so many tiles. */
const WEB_EACH = 5
const TO_TAP: readonly RoomMap["furniture"][number]["kind"][] = [
  ...(["linens", "towels", "washer", "dryer", "can"] as const),
  ...(["trays", "toaster", "cooker", "sink", "rack", "trash"] as const),
]

/** What there always is to tap in a room, or to work on. */
const tapsIn = (
  { doors, fixtures, furniture }: RoomMap,
  hooks: readonly Rect[],
): readonly Rect[] => [
  ...[doors, fixtures, hooks].flat(),
  ...furniture.filter(({ kind }) => TO_TAP.includes(kind)),
]

/**
 * How far off one can be swept, in tiles: from as near as one can stand with nothing there
 * that a tap is for, so that no web is ever in the way of a door.
 */
const SWEPT_FROM = [1, 1.5, 2, 2.5, 3, 3.5]

/** Whether somebody can stand in a room where they reach this, but none of those. */
const canReach = (
  room: RoomMap,
  thing: Rect,
  config: Config,
  others: readonly Rect[] = [],
  within = config.reach,
) => {
  const step = config.unitsPerTile / 4
  const reach = config.reach
  const isOnFloor = ({ x, y }: Point) =>
    room.floors.some(
      (floor) =>
        x >= floor.x &&
        x < floor.x + floor.width &&
        y >= floor.y &&
        y < floor.y + floor.height,
    )
  for (let x = thing.x - reach; x <= thing.x + thing.width + reach; x += step)
    for (
      let y = thing.y - reach;
      y <= thing.y + thing.height + reach;
      y += step
    ) {
      const spot = { x, y }
      if (
        isOnFloor(spot) &&
        isNear(spot, thing, within) &&
        !others.some((other) => isInReach(spot, other, config)) &&
        !isStuck(spot, room, config)
      )
        return true
    }
  return false
}

/**
 * What was done up as it was opened: there was none of it as a game started, so saves have
 * no cobwebs and no broken boards of it.
 */
const isNew = ({ kind }: Floor) => kind === "passage" || kind === "bar"

/** Where cobwebs are swept: not in the street, nor in the cellar, where nobody minds them. */
const isSwept = (floor: Floor) =>
  floor.kind !== "street" && floor.kind !== "cellar" && !isNew(floor)

/**
 * The cobwebs of a room: at both ends of the two walls at its back, and here and there
 * along them. There is none over a door, or that could only be reached from beside
 * something to tap: a door, shelves, a machine or one of `hooks`.
 */
export const websIn = (
  name: string,
  room: RoomMap,
  hooks: readonly Rect[],
  config: Config,
): readonly Web[] => {
  const { unitsPerTile: tile } = config
  const random = randomFrom(Math.round((room.x * 7 + room.y * 13) / tile) + 5)
  random()
  const doors = doorsOf(room, config)
  const [back] = room.floors
    .filter(isSwept)
    .toSorted((one, other) => one.x + one.y - other.x - other.y)
  if (!back) return []
  const { x, y, width, height } = back
  const walls = [
    { facing: "south" as const, wall: y, from: x, to: x + width },
    { facing: "east" as const, wall: x, from: y, to: y + height },
  ]
  const found = walls.flatMap(({ facing, wall, from, to }) => {
    const inWay = doors.filter(
      (door) => door.facing === facing && door.wall === wall,
    )
    const isFree = (span: Span) =>
      inWay.every((door) => span.to <= door.from || span.from >= door.to)
    const count = Math.floor((to - from) / tile / WEB_EACH) - 1
    const along = Array.from({ length: Math.max(0, count) }, (_, i) =>
      Math.round(
        from + ((i + 1 + 0.5 * (random() - 0.5)) * (to - from)) / (count + 1),
      ),
    ).filter((at) =>
      isFree({ from: at - WEB.along * tile, to: at + WEB.along * tile }),
    )
    return [
      ...(facing === "south" ? [{ kind: "corner" as const, at: from }] : []),
      ...along.map((at) => ({ kind: "along" as const, at })),
      ...(isFree({ from: to - WEB.end * tile, to })
        ? [{ kind: "end" as const, at: to }]
        : []),
    ].map((web) => ({ ...web, facing, wall }))
  })
  const toTap = tapsIn(room, hooks)
  return found
    .flatMap(({ kind, facing, wall, at }): Omit<Web, "id">[] => {
      /** The floor so many tiles out from it, and from its corner if it is in one. */
      const under = (tiles: number): Rect => {
        const [out, along] = [
          tiles * tile,
          kind === "along" ? tile : tiles * tile,
        ]
        const start = { corner: at, along: at - tile / 2, end: at - along }[
          kind
        ]
        return facing === "south"
          ? { x: start, y: wall, width: along, height: out }
          : { x: wall, y: start, width: out, height: along }
      }
      const from = SWEPT_FROM.map(under).find((each) =>
        canReach(room, each, config, toTap),
      )
      const spot = facing === "south" ? { x: at, y: wall } : { x: wall, y: at }
      return from ? [{ ...from, kind, on: { ...spot, facing } }] : []
    })
    .map((web, index) => ({ ...web, id: `web-${name}-${index}` }))
}

/** Whether it takes work: one that somebody mended long ago is as good as new. */
export const isBroken = ({ kind }: LooseBoard) => kind !== "mended"

/** How many steps one person takes to repair one, by what the inn has for it. */
export const stepsToMend = (
  state: Equipped,
  { board, innShop }: Config,
): number =>
  hasUpgrade(state, "goodHammer")
    ? Math.ceil(
        (board.workSteps * (100 - innShop.goodHammer.percentLess)) / 100,
      )
    : board.workSteps

/** One for so many square tiles of floor, and so far apart, in tiles. */
const BOARD_EACH = 9
const APART = 1.5
const FEWEST = 3

const isOfBoards = (floor: Floor) =>
  !["bathroom", "street", "kitchen", "cellar"].includes(floor.kind) &&
  !isNew(floor)

const isApart = (one: Rect, other: Rect, by: number) =>
  one.x - by >= other.x + other.width ||
  other.x >= one.x + one.width + by ||
  one.y - by >= other.y + other.height ||
  other.y >= one.y + one.height + by

/** Every whole board of a floor, as they are laid all over the inn. */
const wholeBoardsOf = (
  floor: Rect,
  { unitsPerTile: tile }: Config,
): readonly Rect[] => {
  const rows = laidBoards()
  const [deep, again] = [BOARD * tile, LAID_AGAIN * tile]
  const first = Math.ceil(floor.y / deep)
  const count = Math.floor((floor.y + floor.height) / deep) - first
  const start = Math.floor(floor.x / again) - 1
  const times = Math.ceil(floor.width / again) + 2
  return Array.from({ length: Math.max(0, count) }, (_, i) =>
    Array.from({ length: times }, (__, time) =>
      rows[wrap(first + i, rows.length)].map(({ from, to }): Rect => {
        const x = Math.round((start + time) * again + from * tile)
        return {
          ...{ x, y: Math.round((first + i) * deep) },
          width: Math.round((start + time) * again + to * tile) - x,
          height: Math.round(deep),
        }
      }),
    ).flat(),
  )
    .flat()
    .filter(
      ({ x, width }) => x >= floor.x && x + width <= floor.x + floor.width,
    )
}

/**
 * The broken boards of a room, in the open and apart from each other. Each can be reached
 * from somewhere with nothing else to tap, as webs can.
 */
export const boardsIn = (
  name: string,
  room: RoomMap,
  hooks: readonly Rect[],
  config: Config,
): readonly LooseBoard[] => {
  const { unitsPerTile: tile } = config
  const { walls, furniture, fixtures, litter, scenery } = room
  const taken: readonly Rect[] = [
    ...[walls, furniture, fixtures, scenery.rugs, scenery.standing].flat(),
    ...litter.flatMap(({ landsAt = [], ...thing }) =>
      [thing, ...landsAt].map((at) => ({ ...thing, ...at })),
    ),
    // The sills of its doors, and right in front of them
    ...doorsOf(room, config).map(({ isAlongX, wall, from, to }): Rect => {
      const [off, long] = [wall - tile / 2, to - from]
      return isAlongX
        ? { x: from, y: off, width: long, height: tile }
        : { x: off, y: from, width: tile, height: long }
    }),
  ]
  const toTap = tapsIn(room, hooks)
  const floors = room.floors.filter(isOfBoards)
  const random = randomFrom(Math.round((room.x * 3 + room.y * 17) / tile) + 1)
  random()
  const free = floors
    .flatMap((floor) => wholeBoardsOf(floor, config))
    .filter((board) =>
      taken.every((other) => isApart(board, other, 0.04 * tile)),
    )
    .map((board) => ({ board, by: random() }))
    .toSorted((one, other) => one.by - other.by)
  const size = floors.reduce((sum, each) => sum + each.width * each.height, 0)
  const wanted = Math.max(FEWEST, Math.round(size / tile ** 2 / BOARD_EACH))
  const first = Math.floor(random() * BROKEN.length)
  return free.reduce<readonly LooseBoard[]>((chosen, { board }) => {
    if (chosen.length === wanted) return chosen
    const middle = middleOf(board)
    const isFree = chosen.every((other) => {
      const far = distanceSquared(middleOf(other), middle)
      return isApart(board, other, 0.3 * tile) && far > (APART * tile) ** 2
    })
    if (!isFree || !canReach(room, board, config, toTap)) return chosen
    const { length } = chosen
    const kind = BROKEN[(first + length) % BROKEN.length]
    const isBeside = canReach(room, board, config, toTap, config.board.reach)
    return [
      ...chosen,
      {
        ...{ ...board, id: `board-${name}-${length}`, kind },
        ...(!isBeside && { isTucked: true as const }),
      },
    ]
  }, [])
}
