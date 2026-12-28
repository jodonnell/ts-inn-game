import { Group } from "three"
import { TANK } from "@/src/game/sim/generator"
import { pieceIn as pieceOf } from "@/src/game/sim/places"
import type { WholeState } from "@/src/game/sim/state"
import { areaOf } from "@/src/render/areas"
import { pilotOf, placesOnPallet, tubeOf } from "@/src/render/generator"
import type { MoreView, Stage } from "@/src/render/stage"
import {
  ball,
  block,
  glazed,
  join,
  polished,
  rod,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The cans of fuel that were brought home, on the pallet in the supply closet, and what the
 * generator in the lean-to shows: how much is in it, and that it runs.
 */

const [RED, CAP, AMBER, GREEN] = [0xb8402f, 0x2b2f35, 0xe8a33a, 0x7dff9a]
/** How high a can is, without its handle. */
const HIGH = 0.4

/** A small one is so much less high and wide. */
const SMALL = 0.62

/** A jerrycan, whose narrow side is to the front. */
export const can = ({ x, z, width, depth }: Area) => {
  const middle = z + depth / 2
  const [left, right] = [x + 0.3 * width, x + 0.8 * width]
  return join([
    glazed(block({ x, z, width, depth }, 0, HIGH, RED, 0.04)),
    // Its handle, and the cap beside that
    rod(
      [
        [left, HIGH - 0.02, middle],
        [left + 0.03, HIGH + 0.07, middle],
        [right - 0.03, HIGH + 0.07, middle],
        [right, HIGH - 0.02, middle],
      ],
      ...([0.018, CAP] as const),
    ),
    polished(ball({ x: x + 0.12 * width, z: middle }, HIGH, 0.035, CAP)),
  ])
}

/** A small one on the floor of this place. */
export const smallCanAt = ({ x, z, width, depth }: Area) =>
  can({
    ...{ x: x / SMALL, z: z / SMALL },
    ...{ width: width / SMALL, depth: depth / SMALL },
  }).scale(SMALL, SMALL, SMALL)

/** Where a piece of furniture of this kind is drawn, if there is one. */
export const pieceIn = (
  { world, config }: Pick<Stage, "world" | "config">,
  kind: "fuel" | "generator" | "scrubber" | "shelves" | "barrel",
) => {
  const found = pieceOf(world, kind)
  return found && { room: found.room, area: areaOf(found.area, config) }
}

export const createGeneratorView = (stage: Stage): MoreView => {
  const { meshOf } = stage
  const group = new Group()
  const pallet = pieceIn(stage, "fuel")
  const cans = (pallet ? placesOnPallet(pallet.area) : []).map(
    ({ area, bottom }, i) =>
      meshOf(can(area).translate(0, bottom, 0), `can of fuel ${i + 1}`),
  )
  const small = (pallet ? placesOnPallet(pallet.area) : []).map(
    ({ area, bottom }, i) => {
      const { x, z, width, depth } = area
      const less = { x, z, width: SMALL * width, depth }
      return meshOf(
        can(less).scale(1, SMALL, 1).translate(0, bottom, 0),
        `can of fuel, small ${i + 1}`,
      )
    },
  )
  const generator = pieceIn(stage, "generator")
  const tube = generator && tubeOf(generator.area)
  // One high, to be as high as there is fuel
  const fuel =
    tube &&
    meshOf(glazed(block(tube.area, 0, 1, AMBER, 0)), "fuel in the generator")
  if (fuel) fuel.position.y = tube.bottom
  const pilot = generator && pilotOf(generator.area)
  const light =
    pilot &&
    meshOf(
      glazed(ball(pilot, pilot.up, 0.045, GREEN)),
      "light of the generator",
    )
  group.add(
    ...cans,
    ...small,
    ...(fuel ? [fuel] : []),
    ...(light ? [light] : []),
  )
  return {
    mesh: group,
    show({ town }: WholeState, shown: readonly string[]) {
      const isInView = (at: { room: string } | null) =>
        town !== undefined && at !== null && shown.includes(at.room)
      const { fuel: large = 0, littleFuel: little = 0 } = town?.stock ?? {}
      cans.forEach((each, i) => {
        each.visible = isInView(pallet) && i < large
      })
      small.forEach((each, i) => {
        each.visible = isInView(pallet) && i >= large && i < large + little
      })
      const full = (town?.tank ?? 0) / TANK.holds
      const isOn = isInView(generator) && full > 0
      if (fuel) {
        fuel.visible = isOn
        if (isOn) fuel.scale.y = tube.height * full
      }
      if (light) light.visible = isOn
    },
  }
}
