import { Group } from "three"
import { airIs } from "@/src/game/sim/air"
import { hasStep } from "@/src/game/sim/scrubber"
import { paceOf, QUARTERS, quartersLeft } from "@/src/game/sim/scrubberPace"
import type { WholeState } from "@/src/game/sim/state"
import { fanOf, lampOf } from "@/src/render/scrubber"
import { batteryLampsOf, SCRUBBER_STEPS } from "./scrubberSteps"
import type { Moment, MoreView, Stage } from "@/src/render/stage"
import { ball, block, glazed, join, polished } from "@/src/shared/render/shapes"
import { pieceIn } from "./generator"

/* What the scrubber in the lean-to shows: its fan turns while it runs, and a lamp says what the air is
 * like, and that its filter is full. It has one thing more to it after each step that it is made better
 * by, and lamps for what its battery has left. */

const [STEEL, GREEN, AMBER] = [0xb4bcc0, 0x7dff9a, 0xff9a2e]
const BLADES = 4
/** How far it turns in a step. */
const TURNS = 0.42

const fanShape = (radius: number) =>
  join([
    ...Array.from({ length: BLADES }, (_, i) =>
      polished(
        block(
          { x: -0.055, z: -0.008, width: 0.11, depth: 0.012 },
          0,
          1,
          STEEL,
          0,
        ),
      )
        .scale(1, 0.95 * radius, 1)
        .rotateY(0.35)
        .rotateZ((i / BLADES) * 2 * Math.PI),
    ),
    polished(ball({ x: 0, z: 0 }, 0, 0.05, STEEL)),
  ])

export const createScrubberView = (stage: Stage): MoreView => {
  const { meshOf } = stage
  const group = new Group()
  const found = pieceIn(stage, "scrubber")
  if (!found) return { mesh: group, show: () => {} }
  const { x, up, z, radius } = fanOf(found.area)
  const fan = meshOf(fanShape(radius), "scrubber's fan")
  fan.position.set(x, up, z)
  const at = lampOf(found.area)
  const [good, bad] = (
    [
      ["good", GREEN],
      ["bad", AMBER],
    ] as const
  ).map(([name, color]) =>
    meshOf(glazed(ball(at, at.up, 0.045, color)), `scrubber's lamp, ${name}`),
  )
  const steps = SCRUBBER_STEPS.map(([step, shapeOf]) => ({
    step,
    mesh: meshOf(shapeOf(found.area), `scrubber's ${step}`),
  }))
  const spots = batteryLampsOf(found.area, QUARTERS)
  const lampFor = (i: number, color: number, name: string) =>
    meshOf(
      glazed(ball(spots[i], spots[i].up, 0.026, color)),
      `scrubber's battery, lamp ${name}`,
    )
  const lamps = spots.map((_, i) => lampFor(i, GREEN, `${i + 1}`))
  /** In place of the first once no other is lit. */
  const low = lampFor(0, AMBER, "low")
  group.add(fan, good, bad, ...steps.map(({ mesh }) => mesh), ...lamps, low)
  return {
    mesh: group,
    show(state: WholeState, shown: readonly string[], moment: Moment) {
      group.visible = state.town !== undefined && shown.includes(found.room)
      if (!group.visible) return
      for (const { step, mesh } of steps) mesh.visible = hasStep(state, step)
      const left = quartersLeft(state)
      lamps.forEach((lamp, i) => {
        lamp.visible = i < left && left > 1
      })
      low.visible = left === 1
      const pace = paceOf(state)
      const isOn = pace > 0
      const { filter } = state.town?.events ?? {}
      const isFull = filter !== undefined && filter.doneAt === undefined
      const isGood = airIs(state) === "good" && !isFull
      good.visible = isOn && isGood
      bad.visible = isOn && !isGood
      if (isOn && !moment.isCalm)
        fan.rotation.z = -TURNS * pace * (state.step - 1 + moment.frame.alpha)
    },
  }
}
