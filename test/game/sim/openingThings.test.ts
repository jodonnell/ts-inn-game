import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import { openingActOf, thingsIn, THINGS } from "@/src/game/sim/openingActs"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { openingHudOf } from "@/src/game/ui/openingHud"
import { generatorIn } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { placeOf, roomAt } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { after, withAt, withTown } from "./days"
import { goAndPress, pressing, walkTo } from "./openingBot"

/* What lies in the lean-to for whoever finds the way there in the dark. */

const awakeFor = (players: readonly string[]): WholeState => {
  const state = openingInTown(innWorld, { seed: 5, players })
  const opening = { ...state.town!.opening!, at: "seeks" as const }
  return withTown(state, { opening })
}
const alone = awakeFor(["ann"])
const two = awakeFor(["ann", "bob"])
const takenIn = ({ town }: WholeState) => town!.opening!.took

/** Plays on with one who knows the way until all is taken. */
const fetched = (from: WholeState, onStep?: (state: WholeState) => void) => {
  let state = from
  for (let i = 0; i < 1200; i += 1) {
    onStep?.(state)
    const left = thingsIn(innWorld, state)
    if (left.length === 0) return { state, steps: i }
    const input = goAndPress(state, "ann", left[0].place)
    state = tick(innWorld, state, { ann: input })
  }
  throw new Error("They are never all taken")
}

describe("what lies in the lean-to", () => {
  it("is all in the room of the generator", () => {
    const things = thingsIn(innWorld, alone)
    expect(things.map(({ what }) => what)).toEqual(THINGS)
    const { area } = generatorIn(innWorld)!
    for (const { place } of things)
      expect(roomAt(innWorld, place)).toBe(roomAt(innWorld, middleOf(area)))
  })

  it("is there for who walks there from their bed, piece by piece", () => {
    const seen = new Set<number>()
    const { state, steps } = fetched(alone, (now) => {
      seen.add(takenIn(now).length)
      if (now.step % 50 === 0) expect(stateOf(now, innWorld)).not.toBeNull()
    })
    expect([...seen]).toEqual([0, 1, 2, 3])
    expect(takenIn(state).toSorted()).toEqual(THINGS.toSorted())
    // Half a minute, for who knows the way
    expect(steps).toBeLessThan(30 * TOWN_CONFIG.stepsPerSecond)
  })

  it("is taken for both by either of two", () => {
    const { state } = fetched(two)
    expect(takenIn(state)).toHaveLength(THINGS.length)
    expect(openingActOf(innWorld, state, state.players[1])).toBeNull()
  })

  it("isn't taken twice by two who press at once", () => {
    const [{ place }] = thingsIn(innWorld, two)
    const there = withAt(two, place)
    const next = tick(innWorld, there, { ann: pressing, bob: pressing })
    expect(new Set(takenIn(next)).size).toBe(takenIn(next).length)
  })

  it("is all that E does there, but for doors", () => {
    const chest = placeOf(innWorld.rooms, {
      ...{ room: "supply-closet", marker: "entrance" },
    })
    for (const place of [chest, innWorld.desk]) {
      const at = "x" in place ? place : placeOf(innWorld.rooms, place)
      const next = tick(innWorld, withAt(alone, at), { ann: pressing })
      const { doors: _, players: __, ahead: ___, town, ...rest } = next
      void [_, __, ___]
      expect(alone).toMatchObject(rest)
      expect(town).toEqual({ ...alone.town, opening: town!.opening })
    }
  })
})

describe("who goes astray", () => {
  const isAstray = (state: WholeState) =>
    openingHudOf(innWorld, state, "ann")!.astray !== null

  it("is told where to go after a while, and no sooner", () => {
    expect(isAstray(after(alone, OPENING.astray - 5))).toBe(false)
    expect(isAstray(after(alone, OPENING.astray + 5))).toBe(true)
  })

  it("isn't told anything on the way there", () => {
    fetched(alone, (state) => expect(isAstray(state)).toBe(false))
  })

  it("isn't told any more once they are a room further", () => {
    const lost = after(alone, OPENING.astray + 5)
    const { area } = generatorIn(innWorld)!
    let state = lost
    for (let i = 0; i < 200 && isAstray(state); i += 1)
      state = tick(innWorld, state, {
        ann: walkTo(state, "ann", middleOf(area)),
      })
    expect(isAstray(state)).toBe(false)
    expect(roomAt(innWorld, state.players[0].place)).toBe("lobby")
  })
})
