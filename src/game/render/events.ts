import { Group } from "three"
import { HOSE } from "@/src/game/sim/events/numbers"
import { besideGenerator } from "@/src/game/sim/places"
import type { WholeState } from "@/src/game/sim/state"
import { areaOf } from "@/src/render/areas"
import type { MoreView, Stage } from "@/src/render/stage"
import { glazed, join, rod, spindle } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { generatorIn } from "@/src/sim/power"
import { findRoom } from "@/src/sim/world"
import { can } from "./generator"
import { createPantryView } from "./pantry"

/* What is seen in the inn of what a day brings, besides people: see events/ in src/game/sim. */

const [WET, RUBBER] = [0x3a2a14, 0x23262b]

/** What dripped out of a can, and a smaller one that went beside it. */
const drop = () =>
  join(
    [
      { x: 0, z: 0, size: 1 },
      { x: 0.17, z: 0.09, size: 0.45 },
    ].map(({ x, z, size }) =>
      glazed(
        spindle(
          { x, z },
          [
            [0.11 * size, 0.003],
            [0.085 * size, 0.014],
            [0, 0.018],
          ],
          ...([WET, 14] as const),
        ),
      ),
    ),
  )

/** A can on the floor beside the generator, and a hose out of that into it. */
const hoseIn = ({ world, config }: Stage) => {
  const [found, beside] = [generatorIn(world), besideGenerator(world, config)]
  if (!found || !beside) return null
  const { x, z, width, depth } = areaOf(found.area, config)
  const at = toSpace(beside, 0, config)
  const from = [x + 0.72 * width, 0.62, z + 0.6 * depth] as const
  const area = { x: at.x + 0.42, z: at.z - 0.12, width: 0.42, depth: 0.24 }
  const into = [area.x + 0.06, 0.41, area.z + 0.12] as const
  const middle = [
    (from[0] + into[0]) / 2 + 0.05,
    0.8,
    (from[2] + into[2]) / 2 + 0.1,
  ] as const
  return {
    room: found.room,
    shape: join([can(area), rod([from, middle, into], 0.022, RUBBER, 14)]),
  }
}

export const createEventsView = (stage: Stage): MoreView => {
  const { meshOf } = stage
  const group = new Group()
  const shape = drop()
  const drops = Array.from({ length: HOSE.drops }, (_, i) =>
    meshOf(shape, `drop ${i + 1}`),
  )
  const found = hoseIn(stage)
  const hose = found && meshOf(found.shape, "hose")
  const pantry = createPantryView(stage)
  group.add(pantry.group, ...drops, ...(hose ? [hose] : []))
  return {
    mesh: group,
    show({ town }: WholeState, shown, { frame }) {
      pantry.show(frame, shown)
      const now = town?.events?.hose
      drops.forEach((each, i) => {
        const place = now?.drops[i]
        const room = place && findRoom(stage.world, place)
        each.visible = room !== undefined && shown.includes(room)
        if (!place || !each.visible) return
        const { x, z } = toSpace(place, 0, stage.config)
        each.position.set(x, 0, z)
        // None lies quite as the one before.
        each.rotation.y = i * 2.4
      })
      if (hose && found)
        hose.visible = now?.does === "siphons" && shown.includes(found.room)
    },
  }
}
