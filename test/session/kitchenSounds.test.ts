import { describe, expect, it } from "vitest"
import { createEars, type Loop, type Sound } from "@/src/session/sounds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { PAN, trayIdsOf } from "@/src/sim/cooking"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Tray } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"

/* What cooks tells by its sound how far it is: see src/session/sounds/kitchen.ts. */

const { entrance: KITCHEN } = innWorld.rooms[innWorld.kitchen!].markers
const START = 1000
const [tray] = trayIdsOf(CONFIG)
const [toast] = CONFIG.recipes.toast.steps
const [eggs] = CONFIG.recipes.eggs.steps
const at = (step: number, change: Partial<GameState>, place: Place = KITCHEN) =>
  ({
    ...createGame(innWorld, { seed: 1, players: [] }),
    ...{ step, players: [{ id: "ann", place }] },
    ...change,
  }) as GameState

/** What is heard as these states come after each other, and how loud the loops are at the end. */
const heardIn = (states: readonly GameState[]) => {
  const played: Sound[] = []
  const loops: Partial<Record<Loop, number>> = {}
  const listen = createEars({
    ...{ world: innWorld, playerId: "ann", hush() {} },
    play: (sound) => played.push(sound),
    loop: (name, loudness) => {
      loops[name] = loudness
    },
  })
  states.forEach(listen)
  return { played, loops }
}

describe("the sounds of the kitchen", () => {
  it("has the toaster pop once, as the toast is done", () => {
    const kitchen = { opensOn: 0, toast: START }
    const done = START + stepsIn(toast.takes, CONFIG)
    const steps = [-2, -1, 0, 1, 2].map((off) => at(done + off, { kitchen }))
    const pops = heardIn(steps).played.filter((sound) => sound === "toaster")
    expect(pops).toHaveLength(1)
    expect(heardIn(steps.slice(0, 2)).played).not.toContain("toaster")
  })

  it("has raw eggs fry, and sound another way from when they are ready", () => {
    const kitchen = { opensOn: 0, eggs: START }
    const after = (minutes: number, place?: Place) =>
      heardIn([at(START + stepsIn(minutes, CONFIG), { kitchen }, place)]).loops
    const raw = after(eggs.takes / 2)
    expect(raw.frying).toBeGreaterThan(0.5)
    expect(raw.sizzle).toBe(0)
    const ready = after(eggs.takes + 1)
    expect(ready.frying).toBe(0)
    expect(ready.sizzle).toBeGreaterThan(0.5)
    // Burnt, there is little left to sizzle.
    const burnt = after(eggs.takes + eggs.burnsAfter! + 1)
    expect(burnt.sizzle).toBeLessThan(0.7 * ready.sizzle!)
    // Nothing is to be heard upstairs, nor of an empty cooker.
    const upstairs = after(
      eggs.takes / 2,
      innWorld.guestRooms[Object.keys(innWorld.guestRooms)[0]].guestDestination,
    )
    expect(upstairs.frying).toBe(0)
    const { loops } = heardIn([at(START, { kitchen: { opensOn: 0 } })])
    expect([loops.frying, loops.sizzle]).toEqual([0, 0])
  })

  it("has a pancake sizzle on each side once that is done", () => {
    const [first, second] = CONFIG.recipes.pancakes.steps
    const after = (minutes: number, side: number) =>
      heardIn([
        at(START + stepsIn(minutes, CONFIG), {
          kitchen: {
            ...{ opensOn: 0, pancakes: START },
            stage: { pancakes: side },
          },
        }),
      ]).loops
    for (const [side, { takes }] of [first, second].entries()) {
      expect(after(takes / 2, side)).toMatchObject({ sizzle: 0 })
      expect(after(takes / 2, side).frying).toBeGreaterThan(0.5)
      expect(after(takes + 1, side)).toMatchObject({ frying: 0 })
      expect(after(takes + 1, side).sizzle).toBeGreaterThan(0.5)
    }
  })

  it("has the chef chop, near him only, and only while he does", () => {
    const { x, y } = KITCHEN
    const chopping = (id: string, place?: Place) => {
      const busy = { id, steps: 5 }
      const chef = { hired: [0], here: { place: { x, y }, busy } }
      return heardIn([at(START, { chef }, place)]).loops.chopping
    }
    expect(chopping("chop")).toBeGreaterThan(0.5)
    expect(chopping("wash")).toBe(0)
    const [upstairs] = Object.values(innWorld.guestRooms)
    expect(chopping("chop", upstairs.guestDestination)).toBe(0)
    expect(heardIn([at(START, {})]).loops.chopping).toBe(0)
  })

  it("has food land in the trash can, off a tray and out of the pan", () => {
    const held = { kind: "carried", by: "ann" } as const
    const tipped = (id: string, food: Pick<Tray, "toast" | "eggs" | "since">) =>
      heardIn([
        at(START, { trays: { [id]: { ...held, ...food } } }),
        at(START + 1, { trays: { [id]: held } }),
      ]).played.filter((sound) => sound === "splat").length
    expect(tipped(tray, { toast: "good", since: START })).toBe(1)
    expect(tipped(PAN, { eggs: "burnt" })).toBe(1)
    // Not for what is served, or put on it
    expect(
      heardIn([
        at(START, { trays: { [tray]: { ...held, eggs: "good", since: 1 } } }),
        at(START + 1, { trays: {} }),
        at(START + 2, { trays: { [tray]: held } }),
      ]).played,
    ).not.toContain("splat")
  })

  it("has a hammer on what is being built, while somebody works on it", () => {
    const { x, y, width } = innWorld.rooms[innWorld.kitchen!].furniture.find(
      ({ kind }) => kind === "pass",
    )!
    const place = { x: x + width / 2, y: y - CONFIG.playerHalfSize - 1 }
    const after = (step: number, work: number) => {
      const kitchen = { stage: 0, work, paid: true } as const
      return at(step, { kitchen: null, projects: { kitchen } }, place)
    }
    const heard = (...works: number[]) =>
      heardIn(works.map((work, i) => after(START + i, work))).loops.hammer
    expect(heard(1, 2)).toBe(1)
    expect(heard(1, 2, 2)).toBe(0)
  })
})
