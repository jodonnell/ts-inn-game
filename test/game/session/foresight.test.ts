// @vitest-environment jsdom
import { expect, it } from "vitest"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { nightInYard } from "@/src/game/sim/tryOut"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { doing } from "../../outside/combat/sim/yard/play"
import { openBoth as openWindows, pass } from "./windows"

/* Two windows fight over a link that takes its time. */

const openBoth = (
  change: (state: WholeState) => WholeState = (state) => state,
) =>
  openWindows((players) => change(nightInYard(innWorld, { seed: 1, players })))

it("shows a roll and shots at once to who has joined, and later to the host", async () => {
  const { one, two } = await openBoth()
  two.do(doing({ aim: 0, way: 1024, rolls: true, shoots: true }))
  await pass(60)
  expect(two.own().rolls).toBeDefined()
  expect(one.yard().fighters.p2.rolls).toBeUndefined()
  await pass(YARD.roll.steps.length * 50)
  expect(two.own().fired).toBeGreaterThan(0)
  expect(Object.values(two.yard().shots).some(({ by }) => by === "p2")).toBe(
    true,
  )
  two.do(doing({ aim: 0 }))
  await pass(1000)
  const [there, here] = [one, two].map((each) => each.yard().fighters.p2)
  expect(here).toEqual(there)
})

it("never hurts who rolled in time on their own screen, however late that is heard", async () => {
  const acid = (state: WholeState): WholeState => {
    const yard = state.yard!
    const { x, y } = yard.fighters.p2
    // It sets out once both are there.
    const far = YARD.spit.speed * 25
    const drop = { x: x + far, y, way: 2048, since: state.step + 40 }
    return { ...state, yard: { ...yard, spits: { drop } } }
  }
  const { one, two } = await openBoth(acid)
  const near = () => {
    const drop = two.yard().spits.drop
    const gone =
      Math.max(0, two.frame().current.step - drop.since) * YARD.spit.speed
    return drop.x - gone - two.own().x
  }
  while (near() > YARD.spit.radius + 3 * YARD.fighter.radius) await pass(10)
  two.do(doing({ aim: 0, way: 0, rolls: true }))
  await pass(1500)
  expect(two.own().hearts).toBe(YARD.fighter.hearts)
  expect(one.yard().fighters.p2.hearts).toBe(YARD.fighter.hearts)
})

it("has the friend walk evenly, as they were a moment ago", async () => {
  const { one, two } = await openBoth()
  one.do(doing({ aim: 9, way: 1024 }))
  await pass(500)
  const places: number[] = []
  for (let i = 0; i < 30; i += 1) {
    await pass(16)
    places.push(two.yard().fighters.p1.y)
  }
  const steps = places.slice(1).map((y, i) => y - places[i])
  const most = (YARD.fighter.speed / 50) * 16
  expect(Math.min(...steps)).toBeGreaterThan(0)
  expect(Math.max(...steps)).toBeLessThan(most * 1.6)
})
