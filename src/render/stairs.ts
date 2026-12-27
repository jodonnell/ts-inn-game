import { BoxGeometry, Mesh, type Material, type BufferGeometry } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import { isOnSteps } from "@/src/sim/stairs"
import {
  type Descent,
  type Point,
  type Rect,
  type RoomMap,
  type Stairs,
  type World,
} from "@/src/sim/world"
import { areaOf, areaRound } from "./areas"
import { flatten, type ScreenPoint } from "@/src/shared/render/camera"
import {
  block,
  cover,
  join,
  mixed,
  rod,
  varnished,
  WALNUT,
  type Area,
} from "@/src/shared/render/shapes"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { WALL_HEIGHT, WALL_THICKNESS } from "./wallSize"

/*
 * Stairs between two floors. Each floor is somewhere else on the map, and all of a staircase
 * is in both of its rooms: see src/sim/stairs.ts. So in the lower room it goes up as high as
 * walls are drawn, and in the upper one down through the floor. Who sees it sees everybody
 * on it, also those who are on the half of it that is walked in the other room.
 */

const STEPS = 10

/** Steps that go up to the left: a staircase, or those down in a room. */
type Flight = Pick<Stairs, "steps" | "leads" | "rise">

/** How far up a staircase something is, from 0 at its foot to 1 at its head. */
const shareUp = ({ steps }: Flight, { x }: Point) =>
  Math.min(1, Math.max(0, (steps.x + steps.width - x) / steps.width))

/** How many tiles over the floor of its room its foot is. */
const footOf = ({ leads, rise }: Flight, { unitsPerTile }: Config) =>
  leads === "up" ? 0 : -rise / unitsPerTile

/** Steps down in a room, as a flight like any other. */
const flightOf = ({ steps, rise }: Descent): Flight => ({
  ...{ steps, rise },
  leads: "down",
})

/** How many tiles the floor of a room is lower than its doors: 0 for all but one with steps down. */
export const depthOf = (
  { descent }: Pick<RoomMap, "descent">,
  { unitsPerTile }: Config = CONFIG,
): number => (descent ? descent.rise / unitsPerTile : 0)

/** All stairs of an inn, in each of their rooms, and the rooms with steps down, worked out once. */
const known = new WeakMap<
  World["rooms"],
  Readonly<{ flights: readonly Flight[]; sunk: readonly RoomMap[] }>
>()
const stairsIn = ({ rooms }: World) => {
  const before = known.get(rooms)
  if (before) return before
  const all = Object.values(rooms)
  const sunk = all.filter(({ descent }) => descent !== undefined)
  const flights = [
    ...all.flatMap(({ stairs = [] }) => stairs),
    ...sunk.map(({ descent }) => flightOf(descent!)),
  ]
  known.set(rooms, { flights, sunk })
  return { flights, sunk }
}

/** How high the floor is there: that of a room with steps down is lower, but for their landing. */
const floorAt = (world: World, place: Point, config: Config): number => {
  const room = stairsIn(world).sunk.find((each) =>
    isOnSteps(place, { steps: each }),
  )
  if (!room) return 0
  const { landing } = room.descent!
  const isUp =
    place.x <= landing.x + landing.width &&
    place.y <= landing.y + landing.height
  return isUp ? 0 : -depthOf(room, config)
}

/** How many tiles over the floor of its room a staircase is there, or at the end of it that is nearer. */
const heightOn = (stairs: Flight, place: Point, config: Config): number => {
  const along = shareUp(stairs, place) * STEPS
  const step = Math.min(STEPS - 1, Math.floor(along))
  // They get onto each step with the first half of its tread.
  const onto = Math.min(1, 2 * (along - step))
  const up = (step + onto * onto * (3 - 2 * onto)) / STEPS
  return footOf(stairs, config) + (up * stairs.rise) / config.unitsPerTile
}

const stairsUnder = (world: World, place: Point): Flight | undefined =>
  stairsIn(world).flights.find((each) => isOnSteps(place, each))

/** How high a place is, in tiles: 0 but on stairs, and in a room that lies lower than its door. */
export const groundAt = (
  world: World,
  place: Point,
  config: Config = CONFIG,
): number => {
  const stairs = stairsUnder(world, place)
  return stairs
    ? heightOn(stairs, place, config)
    : floorAt(world, place, config)
}

/**
 * How high the camera takes a place in that room to be: it goes down with who walks down there,
 * evenly rather than step by step.
 */
export const heightInView = (
  { descent }: Pick<RoomMap, "descent">,
  place: Point,
  config: Config = CONFIG,
): number => {
  if (!descent) return 0
  const { steps } = descent
  const flight = flightOf(descent)
  const deep = descent.rise / config.unitsPerTile
  return place.y <= steps.y + steps.height
    ? (shareUp(flight, place) - 1) * deep
    : -deep
}

/**
 * How high the ground is for what somebody at `from` pushes, which reaches to these places: it is on the
 * highest of them. On stairs it stays as high as those are, also where it is past their end.
 */
export const groundPushed = (
  world: World,
  from: Point,
  places: readonly Point[],
  config: Config = CONFIG,
): number => {
  const stairs = stairsUnder(world, from)
  return Math.max(
    ...places.map((place) =>
      stairs ? heightOn(stairs, place, config) : groundAt(world, place, config),
    ),
  )
}

/** A point of the map so many tiles over what one stands on there: the floor, or a step. */
export const toStanding = (
  world: World,
  place: Point,
  height = 0,
  config: Config = CONFIG,
): SpacePoint => toSpace(place, height + groundAt(world, place, config), config)

/** How deep in a state somebody's place can be: `cleaners.first.here.place` */
const DEEPEST = 4
/** How far from its corner something small is on the steps, in units */
const OFF_CORNER = CONFIG.unitsPerTile / 4

type Values = Readonly<Record<string, unknown>>
const isValues = (value: unknown): value is Values =>
  typeof value === "object" && value !== null
const isPoint = (value: Values): value is Values & Point =>
  typeof value.x === "number" && typeof value.y === "number"

/**
 * A state as it is seen in these rooms: whoever and whatever is on the half of their stairs
 * that is walked in another room is on the same step in this one. All that is somewhere has
 * its `place`, is on a `floor`, or lies there with a size, so nothing has to be named here.
 * What stays where it is isn't made anew.
 */
export const asSeenOnStairs = <T extends object>(
  world: World,
  state: T,
  shown: readonly string[],
): T => {
  const stairs = shown.flatMap((room) => world.rooms[room].stairs ?? [])
  if (stairs.length === 0) return state
  /** The same point as it is seen, if its middle so far from it is on those stairs. */
  const seen = <P extends Point>(at: P, off: Point): P => {
    const middle = { x: at.x + off.x, y: at.y + off.y }
    const from = stairs.find(({ steps, apart }) =>
      isOnSteps({ x: middle.x - apart.x, y: middle.y - apart.y }, { steps }),
    )
    if (!from) return at
    return { ...at, x: at.x - from.apart.x, y: at.y - from.apart.y }
  }
  const look = (value: Values, depth: number): Values => {
    if (isPoint(value)) {
      const { width, height, kind } = value as Partial<Rect> & Values
      if (width !== undefined && height !== undefined)
        return seen(value, { x: width / 2, y: height / 2 })
      if (kind === "floor") return seen(value, { x: OFF_CORNER, y: OFF_CORNER })
      return value
    }
    if (depth === DEEPEST) return value
    let changed: [string, unknown][] | null = null
    for (const key in value) {
      const each = value[key]
      if (!isValues(each)) continue
      const next =
        key === "place" && isPoint(each)
          ? seen(each, { x: 0, y: 0 })
          : look(each, depth + 1)
      if (next !== each) (changed ??= []).push([key, next])
    }
    if (!changed) return value
    if (!Array.isArray(value))
      return { ...value, ...Object.fromEntries(changed) }
    const copy: unknown[] = [...(value as readonly unknown[])]
    for (const [key, next] of changed) copy[Number(key)] = next
    return copy as unknown as Values
  }
  return look(state as Values, 0) as T
}

/** How far on the map the same step is in the other room, if stairs lead there. */
export const apartOnStairs = (
  { rooms }: World,
  from: string,
  to: string,
): Point | undefined =>
  rooms[from]?.stairs?.find((each) => each.to === to)?.apart

/**
 * How much further on the picture the same step is in another room, for the camera to move
 * as much when somebody gets there. It is null if no stairs lead there.
 */
export const shiftOnStairs = (
  world: World,
  from: string,
  to: string,
  config: Config = CONFIG,
): ScreenPoint | null => {
  const stairs = world.rooms[from]?.stairs?.find((each) => each.to === to)
  if (!stairs) return null
  const { apart, leads, rise } = stairs
  const up = (leads === "up" ? -rise : rise) / config.unitsPerTile
  return flatten(toSpace(apart, up, config))
}

const CARPET = 0x7a2f2f
/** The banister: how far apart its rods are, in steps, and how high it is */
const RAIL = { every: 1, height: 0.72, radius: 0.028 }

/** The steps, each a block down to the foot, with a carpet over their middle. */
const stepShapes = (area: Area, foot: number, rise: number) => {
  const [run, high] = [area.width / STEPS, rise / STEPS]
  return Array.from({ length: STEPS }, (_, i) => {
    const tread = {
      ...area,
      x: area.x + area.width - (i + 1) * run,
      width: run,
    }
    const top = foot + (i + 1) * high
    const carpet = {
      ...tread,
      z: area.z + 0.42,
      depth: area.depth - 0.84,
      width: run + 0.015,
    }
    const nose = { ...tread, width: run + 0.05 }
    return [
      varnished(block(tread, foot - 0.02, top - foot, WALNUT.body, 0)),
      varnished(block(nose, top - 0.05, 0.05, WALNUT.front, 0.015)),
      cover(
        block(carpet, top - high, high + 0.012, CARPET, 0.01),
        ...(["plain", 0.95] as const),
      ),
    ]
  }).flat()
}

/**
 * What one sees of stairs from their end, with the middle of their area at the origin: the
 * steps that go up, or the opening in the floor that they go down through.
 */
export const stepsSolid = (stairs: Stairs, config: Config): BufferGeometry => {
  const { width, height } = stairs.steps
  const area = areaRound({ width, height }, config)
  if (stairs.leads === "down") return block(area, 0, 0.02, WALNUT.body, 0)
  return join(stepShapes(area, 0, stairs.rise / config.unitsPerTile))
}

/** Rods and a rail over them, through these feet. */
const banister = (feet: readonly (readonly [number, number, number])[]) => {
  const over = feet.map(([x, y, z]) => [x, y + RAIL.height, z] as const)
  return [
    ...feet.map(([x, y, z], i) =>
      varnished(
        rod(
          [
            [x, y, z],
            [x, y + RAIL.height, z],
          ],
          i === 0 || i === feet.length - 1 ? 0.045 : 0.018,
          i === 0 || i === feet.length - 1 ? WALNUT.dark : WALNUT.front,
        ),
      ),
    ),
    ...(over.length > 1
      ? [varnished(rod(over, RAIL.radius, WALNUT.dark))]
      : []),
  ]
}

/** Old stone, worn on top, and darker the further down. */
const STONE = { top: 0xa89e8f, side: 0x8a7f72, dark: 0x2c2723, darkens: 0.055 }

/** The landing and the steps down from it in a room, with the rail along their open side. */
export const descentShapes = (
  room: RoomMap,
  config: Config,
): BufferGeometry[] => {
  if (!room.descent) return []
  const deep = depthOf(room, config)
  const [landing, steps] = [room.descent.landing, room.descent.steps].map(
    (each) => areaOf(each, config),
  )
  const [run, high] = [steps.width / STEPS, deep / STEPS]
  const slab = (area: Area, top: number, down: number) => {
    const color = (of: number) => mixed(of, STONE.dark, STONE.darkens * down)
    return [
      cover(
        block(area, -deep, top + deep - 0.03, color(STONE.side), 0),
        ...(["cobbles", 0] as const),
      ),
      cover(
        block(
          { ...area, width: area.width + 0.04, depth: area.depth + 0.02 },
          ...([top - 0.06, 0.06, color(STONE.top), 0.02] as const),
        ),
        ...(["plaster", 0] as const),
      ),
    ]
  }
  const at = landing.z + landing.depth - 0.05
  const [start, end] = [landing.x + 0.08, landing.x + landing.width - 0.08]
  const level = [start, (start + end) / 2, end].map((x) => [x, 0, at] as const)
  const along = Array.from({ length: STEPS - 1 }, (_, i) => i).map(
    (i) => [steps.x + (i + 0.5) * run, -(i + 1) * high, at] as const,
  )
  return [
    ...slab(landing, 0, 0),
    ...along.flatMap(([, top], i) =>
      slab({ ...steps, x: steps.x + i * run, width: run }, top, i + 1),
    ),
    ...banister(level),
    ...banister([level.at(-1)!, ...along]),
  ]
}

/** All stairs of a room, with their banisters. */
export const stairsShapes = (room: RoomMap, config: Config) =>
  (room.stairs ?? []).flatMap((stairs): BufferGeometry[] => {
    const area = areaOf(stairs.steps, config)
    const rise = stairs.rise / config.unitsPerTile
    const foot = footOf(stairs, config)
    const steps = stepShapes(area, foot, rise)
    const { x, z, width, depth } = area
    const [run, high] = [width / STEPS, rise / STEPS]
    if (stairs.leads === "down") {
      const along = Array.from(
        { length: STEPS },
        (_, i) => [x + (i + 1) * run, 0, z + 0.05] as const,
      )
      const end = [0.25, 0.5, 0.75, 1].map(
        (share) => [x + width - 0.05, 0, z + share * depth] as const,
      )
      return [
        ...steps,
        // The wall of the hole at its back, which goes on down from the floor
        cover(
          block(
            { x, z: z - 0.08, width, depth: 0.1 },
            ...([foot, -foot, 0x9c8a72, 0] as const),
          ),
          ...(["plain", 0.9] as const),
        ),
        ...banister(along),
        ...banister([along.at(-1)!, ...end]),
      ]
    }
    // From their foot as high as walls are drawn, and no higher
    const drawn = Array.from({ length: STEPS }, (_, i) => i).filter(
      (i) => (i + 1) * high + RAIL.height <= WALL_HEIGHT + 0.1,
    )
    const side = (at: number) =>
      banister(
        drawn.map((i) => [x + width - (i + 0.5) * run, (i + 1) * high, at]),
      )
    const floor = areaOf(
      room.floors.find((each) => isOnSteps(stairs.steps, { steps: each }))!,
      config,
    )
    return [
      ...steps,
      // What they come up onto, as far as the wall
      varnished(
        block(
          { ...area, x: floor.x, width: x - floor.x },
          ...([0, rise, WALNUT.body, 0] as const),
        ),
      ),
      ...side(z + 0.06),
      ...side(z + depth - 0.06),
    ]
  })

/**
 * What hides the lower end of stairs that go down, as the ground before a room does: nothing
 * of it is seen but that, so it is drawn before all else.
 */
export const maskBelow = (
  room: RoomMap,
  config: Config,
  mask: Material,
): Mesh | null => {
  const down = room.stairs?.find(({ leads }) => leads === "down")
  if (!down) return null
  const { x, z, width, depth } = areaOf(room.floors[0], config)
  const deep = down.rise / config.unitsPerTile + 0.5
  const shape = new BoxGeometry(
    width + 2 * WALL_THICKNESS,
    deep,
    WALL_THICKNESS,
  )
  shape.translate(
    x + width / 2,
    -0.1 - deep / 2,
    z + depth + WALL_THICKNESS / 2,
  )
  const mesh = new Mesh(shape, mask)
  mesh.name = "below"
  mesh.renderOrder = -1
  return mesh
}
