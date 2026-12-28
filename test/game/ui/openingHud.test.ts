import { describe, expect, it } from "vitest"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import type { Opening } from "@/src/game/sim/state"
import { openingHudOf } from "@/src/game/ui/openingHud"
import { innWorld } from "@/src/sim/rooms"
import { THINGS } from "@/src/game/sim/openingActs"
import { DAY } from "@/src/outside/town/sim/hours"
import { withTown } from "../sim/days"

const begun = (players: readonly string[], more: Partial<Opening> = {}) => {
  const state = openingInTown(innWorld, { seed: 5, players })
  return withTown(state, { opening: { ...state.town!.opening!, ...more } })
}

describe("what is said of skipping the opening", () => {
  it("is only how, to who plays alone", () => {
    expect(openingHudOf(innWorld, begun(["ann"]), "ann")!.skip).toBe("how")
  })

  it("is who else has to ask for it, of two", () => {
    const state = begun(["ann", "bob"], { skips: ["ann"] })
    expect(openingHudOf(innWorld, state, "ann")!.skip).toBe("waits")
    expect(openingHudOf(innWorld, state, "bob")!.skip).toBe("friendAsks")
  })

  it("is nothing in any other game, or once it is over", () => {
    const state = begun(["ann"])
    const { opening: _, ...town } = state.town!
    void _
    expect(openingHudOf(innWorld, { ...state, town }, "ann")).toBeNull()
    expect(
      openingHudOf(innWorld, { ...state, town: undefined }, "ann"),
    ).toBeNull()
  })
})

it("has their eyes open only until they are awake", () => {
  expect(openingHudOf(innWorld, begun(["ann"]), "ann")!.areEyesOpening).toBe(
    true,
  )
  const awake = begun(["ann"], { at: "seeks" })
  expect(openingHudOf(innWorld, awake, "ann")!.areEyesOpening).toBe(false)
})

describe("the title", () => {
  const title = (more: Partial<Opening> = {}) =>
    openingHudOf(
      innWorld,
      begun(["ann", "bob"], { at: "title", ...more }),
      "ann",
    )!

  it("comes once the picture is at the sign, and then goes black", () => {
    const { named, fades } = OPENING.title
    const at = (steps: number) => {
      const state = begun(["ann"], { at: "title", since: 0 })
      return openingHudOf(innWorld, { ...state, ahead: steps }, "ann")!.title
    }
    expect([0, named - 1].map(at)).toEqual(["comes", "comes"])
    expect([named, fades - 1].map(at)).toEqual(["named", "named"])
    expect(at(fades)).toBe("fades")
    const before = begun(["ann"], { at: "lights" })
    expect(openingHudOf(innWorld, before, "ann")!.title).toBeNull()
  })

  it("has nothing about skipping over it, unless one of two has asked", () => {
    expect(title().skip).toBeNull()
    expect(title({ skips: ["ann"] }).skip).toBe("waits")
    expect(title({ skips: ["bob"] }).skip).toBe("friendAsks")
  })
})

it("says where to go to who is astray with fuel, or with light", () => {
  const astray = (at: Opening["at"]) =>
    openingHudOf(
      innWorld,
      {
        ...begun(["ann"], { at, nearest: { doors: 3, since: 0 } }),
        ahead: OPENING.astray,
      },
      "ann",
    )!.astray
  expect(astray("pours")).toBe("generator")
  expect(astray("lights")).toBe("sign")
  expect(astray("title")).toBeNull()
})

it("says what to look for to who is in the right room, and still lacks something", () => {
  const nearest = { doors: 0, since: 0 }
  const state = begun(["ann"], { at: "seeks", took: ["can"], nearest })
  const later = { ...state, ahead: OPENING.astray }
  expect(openingHudOf(innWorld, later, "ann")!.astray).toBe("here")
})

it("says to both that one of them waits outside, and for how long", () => {
  const nearest = { doors: 0, since: 0 }
  const took = THINGS
  const both = begun(["ann", "bob"], { at: "seeks", took, nearest, waits: 0 })
  const [ann, bob] = both.players
  const state = {
    ...{ ...both, ahead: OPENING.astray },
    players: [{ ...ann, place: innWorld.wayOut! }, bob],
  }
  const seconds = (DAY.waits - OPENING.astray) / TOWN_CONFIG.stepsPerSecond
  const hudOf = (id: string) => openingHudOf(innWorld, state, id)!
  expect(hudOf("ann").waits).toEqual({ isOwn: true, seconds })
  expect(hudOf("bob").waits).toEqual({ isOwn: false, seconds })
  expect(hudOf("ann").astray).toBeNull()
})
