import { Group } from "three"
import { eruptionIn, isGurgling } from "@/src/sim/erupting"
import { floodIn } from "@/src/sim/flood"
import { toiletOf } from "@/src/sim/jobs"
import { BOWL } from "./flood"
import { secondsOf, type Frame } from "./frame"
import { cover, surface, type Corner } from "./shapes"
import { toSpace } from "./space"
import type { Stage } from "./stage"

/*
 * What shoots up out of a toilet that erupts, or bubbles up in one that gurgles: a column
 * of water that spreads at its top like a mushroom, and turns. How it moves goes by the
 * time alone. The water on the floor is in flood.ts.
 */

/** How far out it is at which height, of 1: up the column, round under its top, and over. */
const PROFILE: readonly Corner[] = [
  [0.15, 0],
  [0.12, 0.2],
  [0.11, 0.4],
  [0.11, 0.6],
  [0.14, 0.76],
  [0.27, 0.83],
  [0.41, 0.76],
  [0.48, 0.68],
  [0.5, 0.75],
  [0.42, 0.9],
  [0.25, 1],
  [0, 1.03],
]
const SIDES = 24
const WATER = { blue: 0x4aa8de, white: 0xe4f6ff }

const createShape = () =>
  cover(
    surface(
      ...([SIDES, PROFILE.length - 1] as const),
      (u, v) => {
        const [out, up] = PROFILE[Math.round(v * (PROFILE.length - 1))]
        const way = 2 * Math.PI * u
        return [out * Math.sin(way), up, out * Math.cos(way)]
      },
      // White streaks wind up it.
      (u, v) => ((u * 4 + v * 2) % 1 < 0.34 ? WATER.white : WATER.blue),
    ),
    ...(["plain", 1] as const),
  )

/** Where it leaves the bowl, how high it goes at first and at last, and how fast it turns. */
const JET = { from: 0.4, most: 1.8, least: 0.6, turns: 5 }
/** And what bubbles: how high at least, how much higher, how wide, and how often a second. */
const BUBBLES = { least: 0.12, more: 0.16, wide: 0.5, often: 1.4 }

export const createGeyserView = ({ world, config, inn, meshOf }: Stage) => {
  const shape = createShape()
  const group = new Group()
  inn.add(group)
  const jets = Object.entries(world.guestRooms).flatMap(
    ([room, { bathroom }]) => {
      const toilet = toiletOf(world, room)
      if (bathroom === undefined || !toilet) return []
      const mesh = meshOf(shape, "geyser")
      mesh.castShadow = false
      const corner = toSpace(toilet, 0, config)
      const middle = corner.x + toilet.width / config.unitsPerTile / 2
      mesh.position.set(middle, JET.from, corner.z + BOWL)
      group.add(mesh)
      return [{ room, bathroom, mesh }]
    },
  )

  return (frame: Frame, maps: readonly string[], isCalm: boolean) => {
    const { current } = frame
    const seconds = isCalm ? 0 : secondsOf(frame, config)
    for (const { room, bathroom, mesh } of jets) {
      const isUp = eruptionIn(current, room) !== undefined
      const isSeen = isUp || isGurgling(current, room)
      mesh.visible = isSeen && maps.includes(bathroom)
      if (!mesh.visible) continue
      mesh.rotation.y = -JET.turns * seconds
      if (isUp) {
        const level = floodIn(current, room, config)
        const high = JET.least + (JET.most - JET.least) * level
        const sways =
          0.07 * Math.sin(11 * seconds) + 0.04 * Math.sin(17 * seconds)
        mesh.scale.set(1, high * (1 + sways), 1)
      } else {
        const swells = Math.abs(Math.sin(Math.PI * BUBBLES.often * seconds))
        const high = BUBBLES.least + BUBBLES.more * swells
        mesh.scale.set(BUBBLES.wide, high, BUBBLES.wide)
      }
    }
  }
}
