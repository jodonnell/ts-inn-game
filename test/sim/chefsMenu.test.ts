import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isHot } from "@/src/sim/cooking"
import { placesOnPass } from "@/src/sim/pass"
import { COURSES } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, MenuId } from "@/src/sim/state"
import { findRoom } from "@/src/sim/world"
import { KITCHEN } from "./breakfastTime"
import { ordered, play, served, type Played, type Wish } from "./chefsMorning"

/* How the chef makes what is bought for the menu besides: see chefsWork.ts. */

const withMenu = (wishes: readonly Wish[], ...menu: readonly MenuId[]) =>
  ordered(wishes, {
    kitchen: {
      opensOn: 1,
      menu: Object.fromEntries(menu.map((id) => [id, 1])),
    },
  })
const isAnyBurnt = ({ states }: Played) =>
  states.some(({ trays }) =>
    Object.values(trays).some((tray) =>
      COURSES.some((course) => tray[course] === "burnt"),
    ),
  )
const isHotWhenDue = ({ ready }: Played) =>
  ready.every(({ at, order, tray }) => {
    const left = stepsIn(order.by - timeOf(at, CONFIG), CONFIG)
    return left > 0 && isHot(tray, at.step + left - 1, CONFIG)
  })

const BREAKFASTS = [
  [["pancakes"], 7.5],
  [["toast", "eggs", "bacon", "juice"], 8.25],
  [["pancakes", "juice"], 9],
  [["toast", "eggs", "bacon"], 9.75],
] as const satisfies readonly Wish[]
const morning = play(
  withMenu(BREAKFASTS, "juice", "pancakes", "fullBreakfast"),
  10,
  served,
)

describe("a morning with all of the breakfast menu", () => {
  it("has each ready and hot in time, and burns nothing", () => {
    expect(morning.ready.map(({ order }) => order.what)).toEqual(
      BREAKFASTS.map(([what]) => what),
    )
    expect(isHotWhenDue(morning)).toBe(true)
    expect(isAnyBurnt(morning)).toBe(false)
  })

  it("is right in every state, and saved wherever he is", () => {
    const { states } = morning
    for (let i = 0; i < states.length; i += 25) {
      expect(stateOf(states[i], world)).toBe(states[i])
      const read = readSave(writeSave(states[i]))
      expect(read.ok && read.state.chef).toEqual(states[i].chef)
      expect(read.ok && read.state.kitchen).toEqual(states[i].kitchen)
      expect(read.ok && read.state.trays).toEqual(states[i].trays)
    }
  })

  it("has every pan clean and nothing on when he is done", () => {
    const end = morning.states.at(-1)!
    for (const course of COURSES) expect(end.kitchen![course]).toBeUndefined()
    expect(end.kitchen!.stage).toBeUndefined()
  })
})

it("turns pancakes that a player has poured, and puts them on their tray", () => {
  const start = withMenu([[["pancakes"], 7.5]], "juice", "pancakes")
  let isPoured = false
  const { states, ready } = play(start, 7.4, (state): GameState => {
    if (isPoured || !state.chef?.here || timeOf(state, CONFIG) % 1440 < 390)
      return state
    isPoured = true
    return { ...state, kitchen: { ...state.kitchen!, pancakes: state.step } }
  })
  const begun = states.filter(
    ({ kitchen }, i) =>
      kitchen!.pancakes !== undefined &&
      states[i - 1]?.kitchen!.pancakes === undefined,
  )
  expect(begun).toHaveLength(1)
  expect(ready).toHaveLength(1)
})

/** More breakfasts at once than there is room for on the pass. */
const MANY = Array.from({ length: 4 }, (): Wish => [["toast"], 8])

describe("a morning on which nobody fetches anything", () => {
  const most = placesOnPass(world, CONFIG).length
  const start = withMenu(MANY, "trays", "warmer")
  const { states, ready } = play(start, 8.4)

  it("fills the pass, with never two trays on a spot", () => {
    expect(ready).toHaveLength(most)
    for (const { trays } of states) {
      const lie = Object.values(trays).flatMap((tray) =>
        tray.kind === "floor" ? [`${tray.x} ${tray.y}`] : [],
      )
      expect(new Set(lie).size).toBe(lie.length)
    }
  })

  it("has the lamp keep what stands there warm", () => {
    const { trays, step } = states.at(-1)!
    const there = Object.values(trays).filter(({ kind }) => kind === "floor")
    expect(there).toHaveLength(most)
    for (const tray of there) expect(isHot(tray, step, CONFIG)).toBe(true)
  })
})

it("leaves supper to the players, as he goes home at noon", () => {
  const start = withMenu([[["soup"], 11.5]], "soup")
  const { states } = play(start, 11.4)
  expect(states.every(({ kitchen }) => kitchen!.soup === undefined)).toBe(true)
})

describe("a breakfast that is only half done", () => {
  const start = play(withMenu([["both", 7.5]]), 6.2).states.at(-1)!
  const [{ id: guest }] = start.guests
  const half = { toast: "good", for: guest, since: start.step - 5 } as const
  const after = (tray: GameState["trays"][string]) =>
    play({ ...start, trays: { "breakfast-tray-1": tray } }, 7).states

  it("stays with a player who has it in their hands", () => {
    const states = after({ ...half, kind: "carried", by: "ann" })
    for (const { chef } of states)
      expect(findRoom(world, chef!.here!.place)).toBe(KITCHEN)
  })

  it("stays where it lies outside of the kitchen", () => {
    const { x, y } = world.rooms.lobby.markers.desk
    const states = after({ ...half, kind: "floor", x, y })
    for (const { chef } of states)
      expect(findRoom(world, chef!.here!.place)).toBe(KITCHEN)
  })
})
