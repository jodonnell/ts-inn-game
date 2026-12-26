import type { BufferGeometry, Mesh, Vector3Like } from "three"
import type { GameState } from "@/src/sim/state"
import { createLampLight, litLamp } from "./machineLamps"
import {
  block,
  IRON,
  join,
  polished,
  spindle,
  type Corner,
} from "@/src/shared/render/shapes"
import type { Stage } from "./stage"

/*
 * The lamp that keeps trays warm: a copper hood over the back of the counter, with a bulb over
 * the place of each tray, on a plate of steel. A bulb shines, and the plate under it glows,
 * while something stands there.
 */

const HOOD = { up: 0.5, z: -0.26, bulb: 0.075 }
const COPPER = 0xc46a3a
const [GLOW, DULL] = [0xff8a2a, 0x7a4a3a]
/** Rounded to the front. */
const BULB: readonly Corner[] = [
  [HOOD.bulb, 0],
  [0.8 * HOOD.bulb, 0.03],
  [0.45 * HOOD.bulb, 0.045],
  [0, 0.05],
]

/** All of it that never changes, around the middle of the counter, for so many places. */
export const warmerShape = (places: readonly number[]): BufferGeometry[] => {
  const ends = [places[0] - 0.42, places[places.length - 1] + 0.42]
  const [west, width] = [ends[0], ends[1] - ends[0]]
  return [
    polished(
      block(
        { x: west, z: -0.24, width, depth: 0.56 },
        ...([0, 0.014, 0xb9bec2, 0.006] as const),
      ),
    ),
    ...[west + 0.02, ends[1] - 0.07].map((x) =>
      block(
        { x, z: HOOD.z - 0.06, width: 0.05, depth: 0.05 },
        ...([0, HOOD.up + 0.02, IRON, 0.01] as const),
      ),
    ),
    polished(
      block(
        { x: west - 0.01, z: HOOD.z - 0.08, width: width + 0.02, depth: 0.12 },
        ...([HOOD.up - 0.08, 0.19, COPPER, 0.03] as const),
      ),
    ),
    ...places.map((x) =>
      spindle(
        { x: 0, z: 0 },
        BULB.map(([out, high]): Corner => [0.94 * out, 0.9 * high]),
        ...([DULL, 16] as const),
      )
        .rotateX(Math.PI / 2)
        .translate(x, HOOD.up + 0.015, HOOD.z + 0.04),
    ),
  ]
}

/** Shows what shines of it, over places so far from the middle of its counter, which is here. */
export const createWarmerView = (
  { config, roomOf, materialOf, meshOf }: Stage,
  room: string,
  at: Vector3Like,
  places: readonly number[],
) => {
  const { group } = roomOf(room)
  const light = createLampLight()
  const add = (mesh: Mesh) => {
    mesh.position.copy(at)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const lamps = places.map((x, i) => {
    const bulb = litLamp([x, HOOD.up + 0.015, HOOD.z + 0.04], BULB, GLOW)
    const shines = add(meshOf(bulb, `lamp over tray ${i + 1}`, light))
    shines.castShadow = false
    const warm = join([
      block(
        { x: x - 0.4, z: -0.22, width: 0.8, depth: 0.52 },
        ...([0.012, 0.006, 0xffa24a, 0.002] as const),
      ),
    ])
    const glows = add(meshOf(warm, `warm place ${i + 1}`, materialOf(room)))
    return { x: x * config.unitsPerTile, shines, glows }
  })
  return {
    /** With the middle of the counter as the rules have it, for where a tray is. */
    show({ trays }: Pick<GameState, "trays">, middle: number) {
      const { width } = config.breakfast.traySize
      const warm = Object.values(trays).filter(
        (tray) => tray.warm !== undefined,
      )
      for (const { x, shines, glows } of lamps)
        shines.visible = glows.visible = warm.some(
          (tray) =>
            tray.kind === "floor" &&
            Math.abs(tray.x + width / 2 - middle - x) < width / 2,
        )
    },
    dispose: () => light.dispose(),
  }
}
