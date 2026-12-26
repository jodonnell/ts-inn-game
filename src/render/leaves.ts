import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
} from "three"
import type { Config } from "@/src/sim/config"
import { randomFrom } from "@/src/shared/sim/random"
import type { GameState } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { middleOf, roomAt, type World } from "@/src/sim/world"
import { areaOf, inset } from "./areas"
import type { Frame } from "./frame"
import { RUG_HEIGHT } from "./rugs"
import { bothSides, surface, type Area } from "@/src/shared/render/shapes"
import type { SpacePoint } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * The leaves that the wind blows in through the front door. Where each of them is goes
 * by the step alone, so it looks the same to everyone, and nothing of it is in the state.
 */

/** Wind that comes in through the open door: at which step, and with how many leaves. */
export type Gust = Readonly<{ at: number; leaves: number }>

/** How many come in as the door flies open, and with each gust after that. */
const LEAVES = { burst: 240, gust: 80 }

/**
 * The gusts that have come in by now, for as long as the front door was open: one as it
 * flew open, once and again, and one whenever the wind that rose is at its loudest.
 */
export const gustsOf = (
  { step, wind }: Pick<GameState, "step" | "wind">,
  { firstDay: { gustSteps, gustEvery } }: Config,
): readonly Gust[] => {
  if (!wind) return []
  const { blows, again, over = Infinity } = wind
  const shut = again === undefined ? over : again - gustSteps
  const open = [
    { from: blows, until: shut },
    ...(again === undefined ? [] : [{ from: again, until: over }]),
  ]
  return open.flatMap(({ from, until }) => {
    if (step < from) return []
    const last = Math.min(step, until - 1)
    const more = Math.floor((last - from - gustSteps) / gustEvery)
    return [
      { at: from, leaves: LEAVES.burst },
      ...Array.from({ length: Math.max(0, more) }, (_, i) => ({
        at: from + (i + 1) * gustEvery + gustSteps,
        leaves: LEAVES.gust,
      })),
    ]
  })
}

/** A leaf at some moment: its middle in tiles, how it is turned, and what it is like. */
export type Leaf = SpacePoint &
  Readonly<{
    pitch: number
    yaw: number
    roll: number
    size: number
    color: number
  }>

/** In seconds: how long after the first leaf of a gust the last comes in, */
const COMES_WITHIN = 1.2
/** how long each is in the air, */
const FLIES = { from: 1.1, to: 3 }
/** and how long it lies there, before it takes so long to be gone. */
const LIES = 14
const GOES = 1.5
/** How far in from the door they come to lie, in tiles. */
const REACHES = { from: 0.4, to: 9.5 }
/** How high above the floor they come in, */
const ENTERS = { from: 0.15, to: 1.9 }
/** and how much higher the wind takes some of them. */
const LIFTS = 0.7
/** How far from walls and furniture they lie. */
const CLEAR = 0.2
const SIZES = { from: 1.1, to: 2 }
const COLORS = [0xd9692a, 0xe39a2d, 0xb8432a, 0xc9b03a, 0x8f5a2e, 0xe0b04a]
/** So many are drawn at the most, the latest. */
const MOST = 800

const HALF_TURN = Math.PI

/** The way of one leaf, all of which is settled as it comes in. */
type Flight = Readonly<{
  /** Seconds after its gust */
  comes: number
  takes: number
  from: SpacePoint
  to: SpacePoint
  lifts: number
  /** How far it sways to its sides, and from where on. */
  sways: number
  phase: number
  yaw: number
  turns: number
  size: number
  color: number
}>

const isIn = (x: number, z: number, area: Area) =>
  x > area.x && x < area.x + area.width && z > area.z && z < area.z + area.depth

/**
 * Works out where every leaf is, for gusts and a step, in an inn with a front door. With
 * reduced motion they lie there at once.
 */
export const createLeaves = (world: World, config: Config) => {
  const [door, inside] = [frontDoorOf(world), insideFrontDoor(world)]
  if (!door || !inside) return () => []
  const { floors, furniture } = world.rooms[roomAt(world, world.desk)]
  const free = floors.map((floor) => inset(areaOf(floor, config), CLEAR))
  const taken = furniture.map((each) => inset(areaOf(each, config), -CLEAR))
  const middle = middleOf(door)
  const start = {
    x: middle.x / config.unitsPerTile,
    z: middle.y / config.unitsPerTile,
  }
  const width = Math.max(door.width, door.height) / config.unitsPerTile
  const far = Math.hypot(inside.x - middle.x, inside.y - middle.y)
  /** Straight in through the door */
  const way = { x: (inside.x - middle.x) / far, z: (inside.y - middle.y) / far }
  /** A spot so far in, and so far to the side. */
  const spot = (along: number, aside: number) => ({
    x: start.x + way.x * along - way.z * aside,
    z: start.z + way.z * along + way.x * aside,
  })
  const isFree = ({ x, z }: { x: number; z: number }) =>
    free.some((area) => isIn(x, z, area)) &&
    !taken.some((area) => isIn(x, z, area))

  const flightsOf = ({ at, leaves }: Gust): readonly Flight[] => {
    const random = randomFrom(at)
    const between = ({ from, to }: { from: number; to: number }) =>
      from + (to - from) * random()
    const landing = () => {
      for (let tries = 0; tries < 12; tries += 1) {
        const along = between(REACHES)
        const found = spot(along, (random() + random() - 1) * (1 + 1.3 * along))
        if (isFree(found)) return found
      }
      return spot(far / config.unitsPerTile, 0)
    }
    return Array.from({ length: leaves }, (_, i): Flight => {
      const enters = spot(0, (random() - 0.5) * 0.8 * width)
      return {
        // Most come at once.
        ...{ comes: COMES_WITHIN * random() ** 2, takes: between(FLIES) },
        from: { ...enters, y: between(ENTERS) },
        // None lies in quite the same plane as another.
        to: { ...landing(), y: RUG_HEIGHT + 0.012 + 0.00005 * i },
        ...{ lifts: LIFTS * random(), sways: 0.15 + 0.4 * random() },
        phase: 2 * HALF_TURN * random(),
        yaw: 2 * HALF_TURN * random(),
        turns: (random() < 0.5 ? -1 : 1) * (1 + Math.floor(3 * random())),
        size: between(SIZES),
        color: COLORS[Math.floor(COLORS.length * random())],
      }
    })
  }
  const known = new Map<number, readonly Flight[]>()
  const flightsIn = (gust: Gust) => {
    const found = known.get(gust.at)
    if (found?.length === gust.leaves) return found
    const flights = flightsOf(gust)
    known.set(gust.at, flights)
    return flights
  }

  const leafAt = (
    flight: Flight,
    seconds: number,
    isCalm: boolean,
  ): Leaf | null => {
    const { from, to, comes, takes, size, color } = flight
    const age = seconds - comes
    const over = age - takes - LIES
    if (age < 0 || over > GOES) return null
    const share = isCalm ? 1 : Math.min(1, age / takes)
    const left = 1 - share
    // The wind has it at first, and then it only falls.
    const gone = 1 - left ** 2.4
    const sway =
      flight.sways * left * Math.sin(flight.phase + 3 * HALF_TURN * share)
    const tumbles = HALF_TURN * flight.turns * left * 1.5
    return {
      x: from.x + (to.x - from.x) * gone - way.z * sway,
      y:
        to.y +
        (from.y - to.y) * left ** 1.3 +
        flight.lifts * Math.sin(HALF_TURN * share) * left,
      z: from.z + (to.z - from.z) * gone + way.x * sway,
      pitch: 1.3 * tumbles,
      yaw: flight.yaw + tumbles,
      roll: 0.7 * tumbles,
      size: isCalm ? size : size * (1 - Math.max(0, over) / GOES),
      color,
    }
  }

  return (gusts: readonly Gust[], step: number, isCalm: boolean): Leaf[] =>
    gusts
      .flatMap((gust) => {
        const seconds = (step - gust.at) / config.stepsPerSecond
        const isOver = seconds > COMES_WITHIN + FLIES.to + LIES + GOES
        if (seconds < 0 || isOver) return []
        return flightsIn(gust).map((flight) => leafAt(flight, seconds, isCalm))
      })
      .filter((leaf) => leaf !== null)
      .slice(-MOST)
}

/** A leaf that lies flat, folded a little along its rib, and curled up at its tip. */
const leafShape = () =>
  bothSides(
    surface(
      2,
      2,
      (u, v) => {
        const across = 2 * u - 1
        const half = [0.02, 0.11, 0.012][Math.round(2 * v)]
        const up = 0.03 * Math.abs(across) + 0.05 * (v - 0.5) ** 2
        return [across * half, up, 0.17 - 0.34 * v]
      },
      0xffffff,
    ),
  )

/** All leaves in one shape, which is written anew as they move. */
const createLeavesShape = () => {
  const one = leafShape()
  const [places, normals] = [
    one.getAttribute("position"),
    one.getAttribute("normal"),
  ]
  const { count } = places
  const listOf = (size: number) => {
    const list = new BufferAttribute(
      new Float32Array(MOST * count * size),
      size,
    )
    return size === 3 ? list.setUsage(DynamicDrawUsage) : list
  }
  const [allPlaces, allNormals, allColors] = [listOf(3), listOf(3), listOf(3)]
  const shape = new BufferGeometry()
    .setAttribute("position", allPlaces)
    .setAttribute("normal", allNormals)
    .setAttribute("color", allColors)
    // The plain pattern, with no gloss: see `cover`.
    .setAttribute("surface", listOf(4))
  shape.setDrawRange(0, 0)
  const colors = new Map(COLORS.map((color) => [color, new Color(color)]))
  const [corner, middle, size] = [new Vector3(), new Vector3(), new Vector3()]
  const [turn, angles, put] = [new Quaternion(), new Euler(), new Matrix4()]
  return {
    shape,
    show(leaves: readonly Leaf[]) {
      leaves.forEach(({ x, y, z, pitch, yaw, roll, size: share, color }, i) => {
        turn.setFromEuler(angles.set(pitch, yaw, roll, "YXZ"))
        put.compose(middle.set(x, y, z), turn, size.setScalar(share))
        const { r, g, b } = colors.get(color)!
        for (let k = 0; k < count; k += 1) {
          const at = i * count + k
          corner.fromBufferAttribute(places, k).applyMatrix4(put)
          allPlaces.setXYZ(at, corner.x, corner.y, corner.z)
          corner.fromBufferAttribute(normals, k).applyQuaternion(turn)
          allNormals.setXYZ(at, corner.x, corner.y, corner.z)
          allColors.setXYZ(at, r, g, b)
        }
      })
      shape.setDrawRange(0, leaves.length * count)
      for (const each of [allPlaces, allNormals, allColors]) {
        each.clearUpdateRanges()
        each.addUpdateRange(0, leaves.length * count * 3)
        each.needsUpdate = true
      }
    },
    /** What only this needs. The shape itself goes with the scene. */
    dispose: () => one.dispose(),
  }
}

/** The leaves that the wind blows in, wherever they lie. */
export const createLeavesView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
  const leavesAt = createLeaves(stage.world, config)
  const leaves = createLeavesShape()
  const leavesMesh = meshOf(leaves.shape, "leaves")
  leavesMesh.castShadow = false
  inn.add(leavesMesh)
  /** The leaves that the wind has blown in through the front door. */
  const show = (
    { current, alpha }: Frame,
    shown: readonly string[],
    isCalm: boolean,
  ) => {
    const all = shown.includes(roomAt(stage.world, stage.world.desk))
      ? leavesAt(gustsOf(current, config), current.step + alpha, isCalm)
      : []
    leavesMesh.visible = all.length > 0
    if (leavesMesh.visible) leaves.show(all)
  }
  return { show, dispose: leaves.dispose }
}
