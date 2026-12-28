import { Group } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { areaOf } from "@/src/render/areas"
import { pilotOf } from "@/src/render/generator"
import type { MoreGlow, MoreView, Stage } from "@/src/render/stage"
import { generatorIn } from "@/src/sim/power"
import {
  ball,
  block,
  glazed,
  IRON,
  join,
  polished,
  rod,
  type Corner3,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { thingsIn, THINGS } from "../sim/openingActs"
import type { OpeningThing } from "../sim/state"
import { smallCanAt } from "./generator"

/*
 * What lies in the lean-to in the opening until somebody takes it, and the lamp of the
 * generator, which runs on its battery and goes on and off while that has no fuel.
 */

const [RUBBER, STRIPE, WOOD, STEEL] = [0x8fb0a2, 0xd9a441, 0x6b3627, 0x9aa2aa]

/** A hose in a coil on its hook on the left wall, with both ends hanging down. */
const siphon = () => {
  const loops: Corner3[] = Array.from({ length: 33 }, (_, i) => {
    const turn = (i / 32) * 2 * 2 * Math.PI
    const wide = 0.2 - 0.02 * (i / 32)
    return [
      0.05 + 0.06 * (i / 32),
      1.05 + wide * Math.cos(turn),
      wide * Math.sin(turn),
    ]
  })
  const end = (z: number, low: number): Corner3[] => [
    [0.08, 1.22, 0.5 * z],
    [0.13, 1.1, 1.2 * z],
    [0.14, low, z],
  ]
  return join([
    glazed(rod(loops, 0.028, RUBBER, 64)),
    glazed(rod(end(0.2, 0.45), 0.026, RUBBER)),
    glazed(rod(end(-0.17, 0.6), 0.026, STRIPE)),
    polished(ball({ x: 0.07, z: 0 }, 1.24, 0.045, IRON)),
  ])
}

/** On its side on a little shelf of its own, with its barrel to the front. */
const pistol = () => {
  const high = 0.78
  return join([
    block(
      { x: -0.28, z: -0.32, width: 0.34, depth: 0.64 },
      high - 0.05,
      0.05,
      WOOD,
    ),
    polished(
      block(
        { x: -0.16, z: -0.16, width: 0.1, depth: 0.38 },
        high,
        0.07,
        STEEL,
        0.02,
      ),
    ),
    polished(
      block(
        { x: -0.15, z: -0.1, width: 0.12, depth: 0.12 },
        high,
        0.09,
        IRON,
        0.02,
      ),
    ),
    glazed(
      block(
        { x: -0.06, z: -0.2, width: 0.16, depth: 0.1 },
        high,
        0.065,
        WOOD,
        0.03,
      ),
    ),
  ])
}

/** Each as it lies there, from its place. */
export const THING_SHAPES = {
  siphon,
  pistol,
  can: () => smallCanAt({ x: -0.16, z: -0.2, width: 0.32, depth: 0.4 }),
} satisfies Record<OpeningThing, unknown>

const LAMP = { color: 0xff5b2e, strength: 5, reach: 5.5 }
/** It goes on and off once in so many seconds, and never quite off. */
const BLINKS = { every: 1.7, least: 0.3 }

export const createOpeningThings = (stage: Stage): MoreView => {
  const group = new Group()
  const things = THINGS.map((what) => {
    const mesh = stage.meshOf(THING_SHAPES[what](), `to take: ${what}`)
    group.add(mesh)
    return { what, mesh }
  })
  const generator = generatorIn(stage.world)
  const pilot = generator && pilotOf(areaOf(generator.area, stage.config))
  let glows: readonly MoreGlow[] = []
  return {
    mesh: group,
    show(state: WholeState, shown, { seconds, isCalm }) {
      const isHere = generator !== null && shown.includes(generator.room)
      const lie = isHere ? thingsIn(stage.world, state) : []
      for (const { what, mesh } of things) {
        const at = lie.find((each) => each.what === what)?.place
        mesh.visible = at !== undefined
        if (at) mesh.position.copy(toSpace(at, 0, stage.config))
      }
      const isLit =
        isHere && pilot && state.town?.opening && state.town.tank === 0
      const wave = 0.5 + 0.5 * Math.cos((2 * Math.PI * seconds) / BLINKS.every)
      const share = isCalm ? 0.7 : BLINKS.least + (1 - BLINKS.least) * wave
      glows = isLit
        ? [
            {
              ...{ ...LAMP, map: generator.room },
              at: { x: pilot.x, y: 1.1, z: pilot.z + 0.35 },
              strength: LAMP.strength * share,
            },
          ]
        : []
    },
    glows: () => glows,
  }
}
