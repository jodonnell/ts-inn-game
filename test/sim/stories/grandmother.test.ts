import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { deskOf } from "@/src/sim/standing"
import { stepHandyman } from "@/src/sim/handyman"
import { hirePayOn, hirePayUntil } from "@/src/sim/hiring"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { settle } from "@/src/sim/settle"
import type { GameState } from "@/src/sim/state"
import { CARD } from "@/src/sim/stories/card"
import { middleOf } from "@/src/sim/world"
import { lyleNewsFor } from "@/src/ui/hud/news"
import { at, DAY, HOUR } from "../saturday"
import { answered, beatIn, playedFor, playedUntil, standingAt } from "./playing"
import { nextDay, staffBegun, staffTalkedTo, TODAY } from "./staffPlaying"

const past = [["sally-1", "joanStays"]] as const
const start = staffBegun("sally-2", { past, lyle: null })
const desk = middleOf(deskOf(world)!)
/** A player behind the desk, as near to the middle of it as they can be. */
const behind = standingAt(start, {
  x: desk.x,
  y: world.counter!.behind.y + world.counter!.behind.height / 2,
})
const read = (state: GameState): GameState => {
  const did = [{ kind: "readCard" }] as const
  const [player] = state.players
  const settled = settle(world, state, [{ player, did, worked: null }], CONFIG)
  return { ...state, ...settled, step: state.step + 1 }
}

describe("the card on the desk", () => {
  it("lies there as Lyle doesn't come, and can be read", () => {
    const { tap } = interactionsOf(world, behind, behind.players[0], CONFIG)
    expect(tap).toEqual({ kind: "readCard" })
    const reads = read(behind)
    expect(reads.players[0].talk).toMatchObject({ guest: CARD })
    expect(stateOf(reads, world)).toBe(reads)
  })

  it.each([
    ["payForDay", CONFIG.handyman.perDay],
    ["noWorkNoPay", 0],
  ] as const)("has players pay him for the day, or not: %s", (choice, pay) => {
    const { hired } = start.handyman!
    const all = hirePayUntil(start, TODAY, CONFIG)
    expect(hired.length).toBe(1)
    const told = answered(read(behind), choice)
    expect(hirePayOn(told, TODAY, CONFIG)).toBe(pay)
    expect(hirePayUntil(told, TODAY, CONFIG)).toBe(
      all - CONFIG.handyman.perDay + pay,
    )
    expect(stateOf(told, world)).toBe(told)
    // It is read once.
    const again = standingAt(playedFor(told, 20), behind.players[0].place)
    const { tap } = interactionsOf(world, again, again.players[0], CONFIG)
    expect(tap?.kind).not.toBe("readCard")
  })

  it("is paid for as always if nobody reads it, and is over the day after", () => {
    expect(hirePayOn(start, TODAY, CONFIG)).toBe(CONFIG.handyman.perDay)
    const over = nextDay(start, 13 * HOUR)
    expect(beatIn(over, "sally-2")).toMatchObject({ over: true })
  })

  it.each([
    ["grandmotherDied", ["sallyTold"]],
    ["notComing", []],
  ] as const)("has Sally ask where he is: %s", (choice, did) => {
    const paid = answered(read(behind), "payForDay")
    expect(paid.stories!.tells!.sally).toBe("sallyAsksOfLyle")
    const told = answered(staffTalkedTo(paid, "sally"), choice)
    expect(beatIn(told, "sally-2")!.did).toEqual(["lylePaid", ...did])
    expect(told.stories!.tells).toBeUndefined()
  })
})

describe("Lyle on the day of the card", () => {
  const early = at(start, TODAY * DAY + 6.5 * HOUR)
  const due = [{ id: "sally-2", at: TODAY * DAY + 7 * HOUR }]
  const { shift: _, ...idle } = early.handyman!
  void _
  const dawn = (day: number, state = early): GameState => {
    const morning = at(state, day * DAY + 6.5 * HOUR)
    const troubles = { ...morning.troubles, day, due: day === TODAY ? due : [] }
    return { ...morning, troubles, handyman: { ...idle, day: day - 1 } }
  }

  it("never comes, and it is true for once", () => {
    for (let random = 0; random < 30_000; random += 1000) {
      const him = { ...idle, random, day: TODAY - 1 }
      const state = { ...dawn(TODAY), handyman: him }
      expect(stepHandyman(world, state, CONFIG).handyman!.turnsUp).toBe("never")
    }
    const told = stepHandyman(world, dawn(TODAY), CONFIG)
    const later = at(told, TODAY * DAY + CONFIG.handyman.tellsAt + 1)
    expect(lyleNewsFor(later, CONFIG)).toMatchObject({ isTrue: true })
  })

  it("is there the next morning, and says that it was", () => {
    const next = stepHandyman(world, dawn(TODAY + 1), CONFIG)
    expect(next.handyman!.shift).toBeDefined()
    const here = playedUntil(
      at(next, next.handyman!.shift!.from),
      ({ handyman }) => handyman?.here !== undefined,
      5,
    )
    expect(playedFor(here, 1).stories!.tells!.lyle).toBe("lyleIsBack")
  })
})
