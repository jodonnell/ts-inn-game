import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { suiteOf } from "@/src/sim/housework"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { isLyleHere, LYLES_DAY, lyleIn, morning, playDay } from "./lylesDay"
import { withMess } from "./sallysDay"

/** A day on which Sally has rooms to make up and floors to mop, while he is there. */
const dayOfBoth = (seed: number) => {
  const start = withMess(morning({}, seed), ["room-1"])
  const mud = Object.entries(world.rooms)
    .filter(([room]) => suiteOf(world, room) === undefined)
    .flatMap(([room, { floors }]) =>
      room === "street"
        ? []
        : [0.3, 0.5, 0.7].map((share, i) => ({
            ...{ ...CONFIG.mudPatch, id: `mud-${room}-${i}`, work: 0 },
            x: Math.round(floors[0].x + share * floors[0].width),
            y: Math.round(floors[0].y + floors[0].height / 2),
          })),
    )
  return playDay({
    ...{ ...start, mud },
    extras: { ...start.extras, fullDays: [LYLES_DAY] },
  })
}
const days = [1, 2].map(dayOfBoth)
const together = days
  .flat()
  .filter((state) => isLyleHere(state) && state.maid.here)

describe("Lyle and Sally at work", () => {
  const sallysRoom = ({ maid }: GameState) => roomAt(world, maid.here!.place)
  const lylesRoom = (state: GameState) => roomAt(world, lyleIn(state).place)

  it("are never at it in the same room, nor is he in one that she makes up", () => {
    expect(together.length).toBeGreaterThan(1000)
    const atWork = together.filter((state) => lyleIn(state).busy?.steps)
    expect(atWork.length).toBeGreaterThan(200)
    for (const state of atWork) {
      const { busy, room } = state.maid.here!
      if (busy) expect(lylesRoom(state)).not.toBe(sallysRoom(state))
      if (room) expect(suiteOf(world, lylesRoom(state))).not.toBe(room)
    }
  })

  it("both get on with theirs", () => {
    for (const states of days) {
      const last = states.at(-1)!
      expect(last.mud.length).toBeLessThan(states[0].mud.length)
      expect(Object.keys(last.boards).length).toBeGreaterThan(20)
      expect(isLyleHere(last)).toBe(false)
    }
  })

  it("have states that others take", () => {
    for (const state of together.filter((_, i) => i % 5 === 0))
      expect(stateOf(state, world)).toBe(state)
  })
})
