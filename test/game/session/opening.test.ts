// @vitest-environment jsdom
import { expect, it } from "vitest"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { inputFor } from "../sim/openingPlayer"
import { openBoth, pass } from "./windows"

/* Two windows go through the opening together, over a link that takes its time. */

const SEED = 5
const partOf = ({ yard, town }: WholeState) =>
  yard ? "out" : (town!.opening?.at ?? "over")

it("goes through all of it in both windows, to the same first morning", async () => {
  const windows = await openBoth((players) =>
    openingInTown(innWorld, { seed: SEED, players }),
  )
  const both = [windows.one, windows.two]
  const seen = both.map(() => new Set<string>())
  const ids = ["p1", "p2"]
  for (let i = 0; i < 20 * 150; i += 1) {
    both.forEach((each, k) => {
      const state = each.state()
      seen[k].add(partOf(state))
      if (state.town!.opening) each.do(inputFor(state, ids[k], k === 0))
    })
    if (both.every((each) => partOf(each.state()) === "over")) break
    await pass(50)
  }
  const parts = ["wakes", "seeks", "out", "pours", "lights", "title", "over"]
  seen.forEach((each) => expect([...each]).toEqual(parts))
  // The generator runs on that morning already.
  const { tank, ...town } = firstMorning(innWorld, {
    ...{ seed: SEED, players: ids },
  }).town!
  for (const each of both) {
    expect(each.state().town).toMatchObject(town)
    expect(each.state().town!.tank).toBeLessThanOrEqual(tank)
  }
})
