import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type ItemId } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn } from "@/src/sim/jobs"
import { isWithin } from "@/src/sim/reach"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { holdAt, innWith, spotsIn, workAt } from "./chores"

/*
 * What the shop sells that makes a job quicker, for who has bought it or for all: see
 * tools.ts.
 */

const ROOM = "hallway"
const { boards } = dusted(world)

/** The same inn once these players each have a thing of their own. */
const owning = (state: GameState, item: ItemId, ids: readonly string[]) => ({
  ...state,
  players: state.players.map((each) =>
    ids.includes(each.id) ? { ...each, owns: [item] } : each,
  ),
})
/** How many steps some players take for what the first of them works on. */
const stepsFor = (start: GameState, ids: readonly string[]) => {
  const { id } = holdAt(start)!
  const room = roomAt(world, start.players[0].place)
  let state = start
  for (let steps = 1; steps < 1000; steps += 1) {
    state = workAt(state, ids, 1)
    // It is one that could be saved and sent, whatever is done of it.
    expect(stateOf(state, world)).toBe(state)
    if (!jobsIn(world, state, room, CONFIG).some((job) => job.id === id))
      return steps
  }
  throw new Error("It is never done")
}
const BOTH = ["ann", "bob"]

describe("a good broom", () => {
  const web = world.rooms[ROOM].webs!.find(({ kind }) => kind === "along")!
  const place = spotsIn(ROOM).find(
    (each) => holdAt(innWith({ ann: each }, { boards }))?.id === web.id,
  )!
  const webbed = (places: Record<string, Place>) => innWith(places, { boards })

  it("has cobwebs take half as long, for who has it", () => {
    const { workSteps } = CONFIG.cobweb
    const alone = webbed({ ann: place })
    expect(stepsFor(alone, ["ann"])).toBe(workSteps)
    expect(stepsFor(owning(alone, "goodBroom", ["ann"]), ["ann"])).toBe(
      workSteps / 2,
    )
    const two = webbed({ ann: place, bob: place })
    const ofBob = owning(two, "goodBroom", ["bob"])
    expect(stepsFor(ofBob, ["ann"])).toBe(workSteps)
    // Each does what they can.
    expect(stepsFor(ofBob, BOTH)).toBe(workSteps / 3)
  })
})

describe("a better mop", () => {
  // With nothing there to tap, for which one would have to hold E for longer
  const [floor] = world.rooms[ROOM].floors
  const free = spotsIn(ROOM).filter((place) => {
    if (!isWithin(place, floor)) return false
    const inn = innWith({ ann: place }, dusted(world))
    const { tap, hold } = interactionsOf(world, inn, inn.players[0], CONFIG)
    return !tap && !hold
  })
  const at = free[Math.floor(free.length / 2)]
  const { mudPatch, mudWorkSteps } = CONFIG
  const patch = {
    ...{ ...mudPatch, x: at.x + mudPatch.x, y: at.y + mudPatch.y },
    ...{ id: "mud-1-gus", work: 0 },
  }
  const muddy = (places: Record<string, Place>, work = 0) =>
    innWith(places, { ...dusted(world), mud: [{ ...patch, work }] })
  const two = muddy({ ann: at, bob: at })

  it("has mud take half as long, for who has it", () => {
    expect(stepsFor(two, ["ann"])).toBe(mudWorkSteps)
    const ofBob = owning(two, "betterMop", ["bob"])
    expect(stepsFor(ofBob, ["ann"])).toBe(mudWorkSteps)
    expect(stepsFor(ofBob, ["bob"])).toBe(mudWorkSteps / 2)
    expect(stepsFor(ofBob, BOTH)).toBe(Math.ceil(mudWorkSteps / 3))
    const ofBoth = owning(two, "betterMop", BOTH)
    expect(stepsFor(ofBoth, BOTH)).toBe(mudWorkSteps / 4)
  })

  it("goes on from what was done without it, from as far as that ever is", () => {
    const begun = workAt(two, ["ann"], mudWorkSteps / 2)
    const bought = owning(begun, "betterMop", ["ann"])
    expect(holdAt(bought)?.work).toBe(holdAt(begun)?.work)
    expect(stepsFor(bought, ["ann"])).toBe(mudWorkSteps / 4)
    const nearly = muddy({ ann: at }, mudWorkSteps - 1)
    expect(stepsFor(owning(nearly, "betterMop", ["ann"]), ["ann"])).toBe(1)
  })

  it("does nothing about cobwebs, nor a broom about mud", () => {
    const swept = owning(two, "goodBroom", ["ann"])
    expect(stepsFor(swept, ["ann"])).toBe(mudWorkSteps)
  })
})
