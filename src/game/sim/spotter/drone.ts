import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Point } from "@/src/shared/sim/places"
import type { PilotInput } from "./input"
import { layoutOf } from "./layouts"

/*
 * What who watches flies. It goes by its own state and their input alone, so that their window
 * can foresee it without waiting.
 */

const TILE = 3200

export type Drone = Point &
  Readonly<{
    /** How high it is, from 0 to `DRONE.top`. */
    up: number
    /** How far it goes in each step. */
    goes: Point & Readonly<{ up: number }>
  }>

export const DRONE = {
  top: 1000,
  starts: 240,
  /** Low down it is quicker than anybody runs, and at the top so many times as quick. */
  speed: 1500,
  topSpeed: 4,
  // Some 3 seconds from the ground to the top
  climbs: 18,
  /** It gets so much nearer to the speed that it is to have in each step. */
  gives: 0.25,
  /** So near and so low it has to be to make something ring. */
  rings: 6 * TILE,
  ringsUpTo: 650,
  /** How large all looks from the ground and from the top: 1 is what the walker sees. */
  zoom: { low: 1.05, high: 0.105 },
} as const

export const beginDrone = ({ x, y }: Point): Drone => ({
  ...{ x, y, up: DRONE.starts, goes: { x: 0, y: 0, up: 0 } },
})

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

export const stepDrone = (
  { x, y, up, goes }: Drone,
  { moveX, moveY, climbs }: PilotInput,
): Drone => {
  const speed = DRONE.speed * (1 + ((DRONE.topSpeed - 1) * up) / DRONE.top)
  const across = speed / (Math.hypot(moveX, moveY) || 1)
  const by = {
    x: nearer(goes.x, moveX * across),
    y: nearer(goes.y, moveY * across),
    up: nearer(goes.up, (climbs ?? 0) * DRONE.climbs),
  }
  const { size } = layoutOf(0)
  const at = {
    x: within(x + by.x, size.width),
    y: within(y + by.y, size.height),
    up: within(up + by.up, DRONE.top),
  }
  // What it runs into stops it.
  const stopped = (key: "x" | "y" | "up", from: number) =>
    at[key] === from + by[key] ? by[key] : 0
  return {
    ...at,
    goes: { x: stopped("x", x), y: stopped("y", y), up: stopped("up", up) },
  }
}

export const phoneBy = (drone: Drone) =>
  drone.up > DRONE.ringsUpTo
    ? undefined
    : layoutOf(0).phones.find(({ at }) => farBetween(at, drone) < DRONE.rings)
