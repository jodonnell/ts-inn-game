import { roomAt } from "@/src/sim/world"
import { areaOf } from "./areas"
import { smooth } from "@/src/shared/render/easing"
import type { Frame } from "./frame"
import { TOPS } from "./furniture"
import {
  BRASS,
  join,
  polished,
  spindle,
  type Corner,
} from "@/src/shared/render/shapes"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import type { Stage } from "./stage"

/*
 * A few coins that hop over the front desk as a guest pays, and are soon put away. How
 * many there are says nothing of how much it was: that is for the report.
 */

export const COINS = { count: 5, seconds: 2.4 }

/** In tiles */
const COIN = { radius: 0.055, thick: 0.016 }
/** In seconds: one after another, up and down, once more but lower, and then put away. */
const HOP = { apart: 0.08, takes: 0.5, again: 0.22, goes: 0.3 }
const HIGH = { first: 0.42, second: 0.07 }
const TURNS = 2
/** East of where they pay, clear of the bell. */
const ASIDE = 0.6
/** Where each comes to lie around there, east and south. */
const LIES: readonly Corner[] = [
  [-0.17, 0.08],
  [0.02, -0.02],
  [0.17, 0.1],
  [-0.07, -0.13],
  [0.14, -0.14],
]

const coinShape = () => {
  const { radius, thick } = COIN
  return join([
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0],
          [radius, 0],
          [radius, thick],
          [0.76 * radius, thick],
          [0.72 * radius, 0.75 * thick],
          [0, 0.75 * thick],
        ],
        ...([BRASS, 14] as const),
      ),
    ),
  ])
}

type Coin = Readonly<{
  /** How far it is from where it is thrown to where it lies, from 0 to 1. */
  share: number
  up: number
  /** How far it is tipped over, in radians. */
  tip: number
  size: number
}>

const LYING: Coin = { share: 1, up: 0, tip: 0, size: 1 }

/** One of them, so many seconds after they paid, or null before it is thrown and after all. */
const coinAt = (index: number, seconds: number, isCalm: boolean) => {
  if (seconds < 0 || seconds >= COINS.seconds) return null
  if (isCalm) return LYING
  const since = seconds - index * HOP.apart
  if (since < 0) return null
  const arc = (share: number) => 4 * share * (1 - share)
  if (since < HOP.takes) {
    const share = since / HOP.takes
    const tip = 2 * Math.PI * TURNS * share
    return { share: 0.9 * share, up: HIGH.first * arc(share), tip, size: 1 }
  }
  const again = (since - HOP.takes) / HOP.again
  if (again < 1)
    return { ...LYING, share: 0.9 + 0.1 * again, up: HIGH.second * arc(again) }
  return { ...LYING, size: smooth((COINS.seconds - seconds) / HOP.goes) }
}

/** The coins of whoever has paid last, on the desk. */
export const createCoinsView = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
) => {
  if (map !== roomAt(world, world.desk)) return undefined
  const desk = world.rooms[map].furniture.find(({ kind }) => kind === "desk")
  if (!desk) return undefined
  const area = areaOf(desk, config)
  const middle: SpacePoint = {
    x: toSpace(world.desk, 0, config).x + ASIDE,
    y: TOPS.desk,
    z: area.z + area.depth / 2,
  }
  const shape = coinShape()
  const coins = LIES.slice(0, COINS.count).map(([east, south]) => {
    const mesh = meshOf(shape, "coin", materialOf(map))
    mesh.castShadow = false
    roomOf(map).group.add(mesh)
    const to = { x: middle.x + east, z: middle.z + south }
    // From the hand of who stands before the desk
    const thrown = {
      x: middle.x - 0.3 + 0.3 * east,
      z: area.z + area.depth - 2 * COIN.radius,
    }
    return { mesh, thrown, to }
  })
  return ({ current, alpha }: Frame, isCalm: boolean) => {
    const paidAt = Math.max(
      -Infinity,
      ...current.payments.map((each) => each.paidAt),
    )
    const seconds = (current.step + alpha - paidAt) / config.stepsPerSecond
    coins.forEach(({ mesh, thrown, to }, index) => {
      const coin = coinAt(index, seconds, isCalm)
      mesh.visible = coin !== null
      if (!coin) return
      const { share, up, tip, size } = coin
      mesh.position.set(
        thrown.x + (to.x - thrown.x) * share,
        // On its edge it needs more room.
        middle.y + up + COIN.radius * Math.abs(Math.sin(tip)),
        thrown.z + (to.z - thrown.z) * share,
      )
      mesh.rotation.x = tip
      mesh.scale.setScalar(size)
    })
  }
}
