import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  type BufferGeometry,
} from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import { isOnSteps } from "@/src/sim/stairs"
import type { GameState } from "@/src/sim/state"
import {
  middleOf,
  type Place,
  type Point,
  type Rect,
  type RoomMap,
  type Stairs,
  type World,
} from "@/src/sim/world"
import { areaOf } from "./areas"
import { flatten, type ScreenPoint } from "./camera"
import { block, cover, rod, varnished, WALNUT, type Area } from "./shapes"
import { toSpace } from "./space"
import { WALL_HEIGHT, WALL_THICKNESS } from "./view"

/*
 * Stairs between two floors. Each floor is somewhere else on the map, and all of a staircase
 * is in both of its rooms: see src/sim/stairs.ts. So in the lower room it goes up as high as
 * walls are drawn, and in the upper one down through the floor. Who sees it sees everybody
 * on it, also those who are on the half of it that is walked in the other room.
 */

const STEPS = 10

/** How far up a staircase something is, from 0 at its foot to 1 at its head. */
const shareUp = ({ steps }: Stairs, { x }: Point) =>
  Math.min(1, Math.max(0, (steps.x + steps.width - x) / steps.width))

/** How many tiles over the floor of its room its foot is. */
const footOf = ({ leads, rise }: Stairs, { unitsPerTile }: Config) =>
  leads === "up" ? 0 : -rise / unitsPerTile

/** All stairs of an inn, in each of their rooms, worked out once. */
const known = new WeakMap<World["rooms"], readonly Stairs[]>()
const stairsIn = ({ rooms }: World) => {
  const all =
    known.get(rooms) ??
    Object.values(rooms).flatMap(({ stairs = [] }) => stairs)
  known.set(rooms, all)
  return all
}

/** How many tiles over the floor of its room a place is: 0 but on stairs. */
export const groundAt = (
  world: World,
  place: Point,
  config: Config = CONFIG,
): number => {
  const stairs = stairsIn(world).find((each) => isOnSteps(place, each))
  if (!stairs) return 0
  const along = shareUp(stairs, place) * STEPS
  const step = Math.min(STEPS - 1, Math.floor(along))
  // They get onto each step with the first half of its tread.
  const onto = Math.min(1, 2 * (along - step))
  const up = (step + onto * onto * (3 - 2 * onto)) / STEPS
  return footOf(stairs, config) + (up * stairs.rise) / config.unitsPerTile
}

type Lying = Readonly<{ kind: string; x?: number; y?: number }>
type Standing = Readonly<{ place: Place }>

/**
 * A state as it is seen in these rooms: whoever and whatever is on the half of their stairs
 * that is walked in another room is on the same step in this one.
 */
export const asSeenOnStairs = (
  world: World,
  state: GameState,
  shown: readonly string[],
): GameState => {
  const stairs = shown.flatMap((room) => world.rooms[room].stairs ?? [])
  if (stairs.length === 0) return state
  /** Where it is seen, or the place itself. */
  const seen = <T extends Point>(at: T): T => {
    const from = stairs.find(({ steps, apart }) =>
      isOnSteps({ x: at.x - apart.x, y: at.y - apart.y }, { steps }),
    )
    if (!from) return at
    const { x, y } = from.apart
    return { ...at, x: at.x - x, y: at.y - y }
  }
  let isChanged = false
  const person = <T extends Standing>(who: T): T => {
    const place = seen(who.place)
    if (place === who.place) return who
    isChanged = true
    return { ...who, place }
  }
  const patch = <T extends Rect>(thing: T): T => {
    const middle = middleOf(thing)
    const to = seen(middle)
    if (to === middle) return thing
    isChanged = true
    const by = { x: to.x - middle.x, y: to.y - middle.y }
    return { ...thing, x: thing.x + by.x, y: thing.y + by.y }
  }
  const lying = <T extends Lying>(thing: T): T => {
    const { kind, x, y } = thing
    if (kind !== "floor" || x === undefined || y === undefined) return thing
    const at = { x, y }
    const to = seen(at)
    if (to === at) return thing
    isChanged = true
    return { ...thing, ...to }
  }
  const things = <T extends Lying>(all: Readonly<Record<string, T>>) =>
    Object.fromEntries(
      Object.entries(all).map(([id, thing]) => [id, lying(thing)]),
    )
  const here = <T extends Readonly<{ here?: Standing }>>(who: T): T =>
    who.here ? { ...who, here: person(who.here) } : who
  const { maid, handyman, cleaners, valuer, inspector, bus, cart } = state
  const moved: GameState = {
    ...state,
    players: state.players.map(person),
    guests: state.guests.map(person),
    ...{ maid: here(maid), mud: state.mud.map(patch) },
    ...(handyman && { handyman: here(handyman) }),
    ...(cleaners && {
      cleaners: Object.fromEntries(
        Object.entries(cleaners).map(([id, each]) => [id, here(each)]),
      ),
    }),
    ...(valuer && { valuer: here(valuer) }),
    ...(inspector && { inspector: person(inspector) }),
    ...(bus && { bus: { ...bus, riders: bus.riders.map(person) } }),
    ...(cart && { cart: lying(cart) }),
    ...{ litter: things(state.litter), luggage: things(state.luggage) },
    ...{ cups: things(state.cups), keepsakes: things(state.keepsakes) },
    ...{ numbers: things(state.numbers), oldKeys: things(state.oldKeys) },
  }
  return isChanged ? moved : state
}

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
export const maskBelow = (room: RoomMap, config: Config): Mesh | null => {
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
  const mesh = new Mesh(shape, new MeshBasicMaterial({ colorWrite: false }))
  mesh.name = "below"
  mesh.renderOrder = -1
  return mesh
}
