import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { WORLD } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import type { PilotInput } from "./input"
import { GADGETS, gadgetAt, type Gadget } from "./places"

/*
 * What who watches flies. It goes by its own state and their input alone, so that their window
 * can foresee it without waiting.
 */

const TILE = 3200

export type Drone = Point &
  Readonly<{
    /** How high it is, from 0 to `topOf` it. */
    up: number
    /** How far it goes in each step. */
    goes: Point & Readonly<{ up: number }>
    /** It was knocked down: for so many steps it lies there, and then can't be hit yet. */
    down?: number
    /** It has the longer aerial, and goes all the way up. */
    high?: true
    /** It has a cage about it, and is sooner back up. */
    caged?: true
  }>

export const DRONE = {
  /** So high it goes at most, and only so high without the longer aerial. */
  ...{ top: 1000, usual: 700 },
  starts: 240,
  /** Low down it is quicker than anybody runs, and at the top so many times as quick. */
  speed: 1500,
  topSpeed: 4,
  // Some 3 seconds from the ground to the top
  climbs: 18,
  /** It gets so much nearer to the speed that it is to have in each step. */
  gives: 0.25,
  /** So near and so low it has to be to set something off. */
  reaches: 7 * TILE,
  reachesFrom: 650,
  /** and so near to look into something. */
  searches: 4 * TILE,
  /** It lies there for so long once it was hit, and nobody hits it again for a while after that. */
  // 15 seconds, and 3
  ...{ lies: 300, liesCaged: 140, spared: 60 },
  /** and falls so far in each step. */
  falls: 80,
  /** How large all looks from the ground and from the top: 1 is what the walker sees. */
  zoom: { low: 1.05, high: 0.095 },
} as const

/** `level` is that of what was made for it. */
export const beginDrone = ({ x, y }: Point, level = 0): Drone => ({
  ...{ x, y, up: DRONE.starts, goes: { x: 0, y: 0, up: 0 } },
  ...(level > 0 && { high: true }),
  ...(level > 1 && { caged: true }),
})

export const topOf = ({ high }: Pick<Drone, "high">): number =>
  high ? DRONE.top : DRONE.usual

/** The same, knocked out of the air. */
export const knockedDown = (drone: Drone): Drone => ({
  ...drone,
  down: (drone.caged ? DRONE.liesCaged : DRONE.lies) + DRONE.spared,
})
export const isDown = ({ down = 0 }: Drone): boolean => down > DRONE.spared
/** For how many steps it lies there yet. */
export const liesFor = ({ down = 0 }: Drone): number =>
  Math.max(0, down - DRONE.spared)

/** Each bit further up makes all smaller by the same share. */
export const zoomAt = (up: number) =>
  DRONE.zoom.low * (DRONE.zoom.high / DRONE.zoom.low) ** (up / DRONE.top)

/** Whole, never the zero below zero, and there at last. */
const nearer = (from: number, to: number) => {
  const by = Math.round((to - from) * DRONE.gives)
  return (by === 0 ? Math.round(to) : from + by) + 0
}
const within = (value: number, most: number) =>
  Math.max(0, Math.min(most, value))

export const stepDrone = (before: Drone, input: PilotInput): Drone => {
  const { down = 0, ...drone } = before
  const left = down > 1 && { down: down - 1 }
  if (!isDown(before)) return { ...flown(drone, input), ...left }
  const up = Math.max(0, drone.up - DRONE.falls)
  return { ...drone, up, goes: { x: 0, y: 0, up: 0 }, ...left }
}

const flown = (
  { x, y, up, goes, high, caged }: Drone,
  { moveX, moveY, climbs }: PilotInput,
): Drone => {
  const speed = DRONE.speed * (1 + ((DRONE.topSpeed - 1) * up) / DRONE.top)
  const across = speed / (Math.hypot(moveX, moveY) || 1)
  const by = {
    x: nearer(goes.x, moveX * across),
    y: nearer(goes.y, moveY * across),
    up: nearer(goes.up, (climbs ?? 0) * DRONE.climbs),
  }
  const at = {
    x: within(x + by.x, WORLD * TILE),
    y: within(y + by.y, WORLD * TILE),
    up: within(up + by.up, topOf({ high })),
  }
  // What it runs into stops it.
  const stopped = (key: "x" | "y" | "up", from: number) =>
    at[key] === from + by[key] ? by[key] : 0
  return {
    ...{ ...at, ...(high && { high }), ...(caged && { caged }) },
    goes: { x: stopped("x", x), y: stopped("y", y), up: stopped("up", up) },
  }
}

/** What can be set off from there: the nearest of what is in reach. */
export const gadgetBy = (map: TwistedId, drone: Drone): Gadget | undefined =>
  drone.up > DRONE.reachesFrom
    ? undefined
    : GADGETS.map((gadget, i) => ({
        ...{ gadget, far: farBetween(gadgetAt(map, i), drone) },
      }))
        .filter(({ far }) => far < DRONE.reaches)
        .toSorted((one, other) => one.far - other.far)[0]?.gadget
