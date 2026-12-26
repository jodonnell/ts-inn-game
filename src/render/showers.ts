import type { BufferGeometry } from "three"
import type { GameState } from "@/src/sim/state"
import { suiteOf } from "@/src/sim/world"
import { areaOf } from "./areas"
import { CLOTH } from "./linen"
import {
  ball,
  BRASS,
  join,
  polished,
  rod,
  surface,
  type Area,
} from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * What is seen of a guest who showers while the hot water is short: see hotWater.ts in
 * src/sim. The curtain is drawn all along the bath, so nothing of them is, and steam
 * rises over it. And the towel that they come out in if it turns cold.
 */

const CHINA = 0xfdfbf6
const STEAM = 0xf4f7f7

/** The curtain drawn along the open side of a bath and round its end, on its rail. */
const drawnCurtain = ({ x, z, width, depth }: Area): BufferGeometry => {
  const [bottom, top] = [0.32, 1.62]
  const [from, to] = [z + 0.12, z + depth - 0.06]
  const [west, east] = [x + 0.04, x + width - 0.03]
  const long = to - from
  const all = long + east - west
  /** Where it hangs so far along, and so far out from there. */
  const at = (far: number, out: number): readonly [number, number] =>
    far < long ? [east + out, from + far] : [east - (far - long), to + out]
  return join([
    polished(
      rod(
        [
          [east, top, from],
          [east, top, to - 0.06],
          [east - 0.06, top, to],
          [west, top, to],
        ],
        ...([0.016, BRASS] as const),
      ),
    ),
    surface(
      128,
      4,
      (u, v) => {
        const out = (0.02 + 0.02 * (1 - v)) * Math.sin(u * 16 * 2 * Math.PI)
        const [across, along] = at(all * (1 - u), out)
        return [across, bottom + v * (top - bottom), along]
      },
      (u, v) =>
        v < 0.2 ? 0x8c9457 : Math.floor(u * 32) % 2 === 0 ? CHINA : 0xe9f0f0,
    ),
  ])
}

const cloud = () =>
  join([
    ball({ x: 0, z: 0 }, 0, 0.13, STEAM),
    ball({ x: 0.1, z: 0.04 }, 0.05, 0.09, STEAM),
    ball({ x: -0.09, z: 0.03 }, 0.03, 0.08, STEAM),
  ])
const CLOUDS = 5
/** How many seconds each lasts, and how far it rises. */
const [LASTS, RISES] = [3.2, 0.8]

/** Builds a curtain and steam for the bath of each guest room, and shows them in use. */
export const createShowerViews = (stage: Stage, map: string) => {
  const { config, roomOf, materialOf, meshOf } = stage

  const room = suiteOf(stage.world, map)
  const baths = stage.world.rooms[map].furniture
    .filter(({ kind }) => kind === "bath" && room !== undefined && room !== map)
    .map((bath) => {
      const area = areaOf(bath, config)
      const own = materialOf(map)
      const curtain = meshOf(
        ...([drawnCurtain(area), `${map}: shower curtain`, own] as const),
      )
      const shape = cloud()
      const clouds = Array.from({ length: CLOUDS }, () => {
        const mesh = meshOf(shape, `${map}: steam`, own)
        mesh.castShadow = mesh.receiveShadow = false
        return mesh
      })
      roomOf(map).group.add(curtain, ...clouds)
      return { area, curtain, clouds }
    })
  return ({ guests }: GameState, seconds: number, isCalm: boolean) => {
    for (const { area, curtain, clouds } of baths) {
      const isInUse = guests.some(
        (guest) => guest.room === room && guest.plan === "showers",
      )
      curtain.visible = isInUse
      clouds.forEach((mesh, i) => {
        mesh.visible = isInUse
        // Calm, it hangs in the air.
        const share = ((isCalm ? 0 : seconds / LASTS) + (i + 0.5) / CLOUDS) % 1
        mesh.position.set(
          area.x + area.width / 2 + 0.12 * Math.sin(5 * share + 2 * i),
          1.35 + RISES * share,
          area.z + (area.depth * (((i * 2) % CLOUDS) + 0.5)) / CLOUDS,
        )
        mesh.scale.setScalar(Math.max(0.01, Math.sin(Math.PI * share)))
      })
    }
  }
}

/** A towel wrapped around somebody, from under their arms to their knees. */
export const towelAround = (): BufferGeometry => {
  const [bottom, top] = [0.2, 0.66]
  return surface(
    40,
    8,
    (u, v) => {
      const turn = u * 2 * Math.PI
      const fold = 0.008 * Math.sin(9 * turn)
      const wide = 0.225 - 0.045 * v + fold
      return [
        -Math.cos(turn) * wide,
        bottom + v * (top - bottom),
        Math.sin(turn) * wide * 0.9,
      ]
    },
    (_, v) =>
      (v > 0.1 && v < 0.2) || (v > 0.28 && v < 0.36) ? CLOTH.blue : CLOTH.white,
  )
}
