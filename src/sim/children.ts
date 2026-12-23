import { offOf } from "./beds"
import type { Config } from "./config"
import { endingAt } from "./ending"
import { randomFrom } from "./random"
import type { GameState } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor, leadsThrough, widerBy } from "./ways"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The children in the ending of the first day: see ending.ts. They are only a picture.
 * No rule knows of them, and where they are follows from the step, so that every window
 * shows the same.
 */

/** How many spots of the lobby they run between. */
const SPOTS = 44
/** What the chance in it comes from. */
const SEED = 77
/** How far they like to run straight on, in tiles. */
const LEG = { least: 2.5, most: 8 }
/** Corners are cut by so many tiles. */
const CUT = 0.3

/** A child's way through the lobby: its corners, and when they come in. */
type Way = Readonly<{
  corners: readonly Place[]
  /** How long it is up to each corner, in tiles. */
  lengths: readonly number[]
  /** In seconds from when the door opens. */
  comesAt: number
}>

/** A child as they run: where, which way, and how far they have come, in tiles. */
export type Child = Readonly<{
  place: Place
  /** Which way they run: so far round from south to east, in radians. */
  heading: number
  ran: number
  /** How fast they are now, in tiles a second. */
  pace: number
}>

const between = (from: Place, to: Place) =>
  Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2)

/** How far the first of them has run after so many seconds: faster and faster. */
const runAfter = (seconds: number, { children }: Config) =>
  children.speed * seconds + (children.faster * seconds ** 2) / 2

const mixed = (from: Place, to: Place, share: number): Place => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

/** All their ways. There are none without a front door. */
const waysIn = (world: World, config: Config): readonly Way[] => {
  const door = frontDoorOf(world)
  const inside = insideFrontDoor(world)
  if (!door || !inside) return []
  const { unitsPerTile, stepsPerSecond, ending, children } = config
  const { floors, walls, furniture, fixtures } =
    world.rooms[roomAt(world, world.desk)]
  const things: readonly Rect[] = [...walls, ...furniture, ...fixtures].map(
    (thing) => widerBy(offOf(config), thing),
  )
  const isClear = (from: Place, to: Place) =>
    !things.some((thing) => leadsThrough(from, to, thing))

  const chance = randomFrom(SEED)
  const isFree = (spot: Place) =>
    !things.some(
      ({ x, y, width, height }) =>
        spot.x > x && spot.x < x + width && spot.y > y && spot.y < y + height,
    )
  const [floor] = floors
  const spots: Place[] = []
  for (let tries = 0; spots.length < SPOTS && tries < 50 * SPOTS; tries += 1) {
    const spot = {
      x: Math.round(floor.x + chance() * floor.width),
      y: Math.round(floor.y + chance() * floor.height),
    }
    if (isFree(spot)) spots.push(spot)
  }

  const visits = new Map<Place, number>()
  const visitsOf = (spot: Place) => visits.get(spot) ?? 0
  const longest =
    (runAfter(ending.steps.children / stepsPerSecond, config) + 1) *
    unitsPerTile
  return Array.from({ length: children.count }, (_, i) => {
    const aside = (chance() - 0.5) * 0.4 * door.width
    const corners: Place[] = [
      { x: inside.x + aside, y: door.y - unitsPerTile },
      { x: inside.x + aside, y: inside.y },
    ]
    let long = between(corners[0], corners[1])
    while (long < longest) {
      const here = corners[corners.length - 1]
      const seen = spots.filter(
        (spot) => !corners.slice(-3).includes(spot) && isClear(here, spot),
      )
      const fit = seen.filter((spot) => {
        const far = between(here, spot) / unitsPerTile
        return far >= LEG.least && far <= LEG.most
      })
      const from = fit.length > 0 ? fit : seen
      // Of two, the one that fewer have been to, so that they are everywhere
      const [one, other] = [chance(), chance()].map(
        (share) => from[Math.floor(share * from.length)],
      )
      const wanted = visitsOf(other) < visitsOf(one) ? other : one
      // Back the way they came, if there is no other
      const next = wanted ?? corners[corners.length - 2]
      visits.set(next, visitsOf(next) + 1)
      long += between(here, next)
      corners.push(next)
    }
    const lengths = corners.reduce<number[]>(
      (sums, corner, at) => [
        ...sums,
        at === 0
          ? 0
          : sums[at - 1] + between(corners[at - 1], corner) / unitsPerTile,
      ],
      [],
    )
    return { corners, lengths, comesAt: (i * children.apart) / stepsPerSecond }
  })
}

const placeOn = ({ corners, lengths }: Way, far: number): Place => {
  const next = lengths.findIndex((length) => length > far)
  if (next === -1) return corners[corners.length - 1]
  if (next === 0) return corners[0]
  const [from, to] = [lengths[next - 1], lengths[next]]
  return mixed(corners[next - 1], corners[next], (far - from) / (to - from))
}

/**
 * Works out their ways, and then tells who is there `alpha` steps after a state: nobody
 * but in their part of the ending.
 */
export const createChildren = (world: World, config: Config) => {
  const ways = waysIn(world, config)
  return (
    state: Pick<GameState, "step" | "playFrom" | "players">,
    alpha = 0,
  ): readonly Child[] => {
    const now = endingAt(state, alpha, config)
    if (now?.part !== "children") return []
    return ways.flatMap((way) => {
      if (now.seconds < way.comesAt) return []
      const ran = runAfter(now.seconds, config) - runAfter(way.comesAt, config)
      const [behind, ahead] = [-CUT, CUT].map((by) =>
        placeOn(way, Math.max(0, ran + by)),
      )
      return [
        {
          place: mixed(behind, ahead, 0.5),
          heading: Math.atan2(ahead.x - behind.x, ahead.y - behind.y),
          ran,
          pace: config.children.speed + config.children.faster * now.seconds,
        },
      ]
    })
  }
}
