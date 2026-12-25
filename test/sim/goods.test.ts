import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY } from "./saturday"
import { PRESS } from "./states"
import { DAY_OF_HIS, valuersDay } from "./valuersDay"

const { valuer: rules } = CONFIG.troubles
const standing = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place })),
})
const LOBBY = roomAt(world, world.desk)

describe("the day on which the valuer comes", () => {
  it("is drawn for some dry days without a mouse, and never for the first", () => {
    const seeds = [1, 2, 3, 4, 5, 6]
    const days = seeds.flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, day) => {
        const morning = at(state, day * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state.troubles
      })
    })
    const his = days.filter(({ valuerAt }) => valuerAt !== undefined)
    const share = (100 * his.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.5)
    expect(share).toBeLessThan(rules.percent * 1.5)
    for (const { day, valuerAt, rain, mouseAt } of his) {
      expect(day).toBeGreaterThanOrEqual(CONFIG.troubles.fromDay)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(valuerAt! - day * DAY).toBeGreaterThanOrEqual(rules.comes.from)
      expect(valuerAt! - day * DAY).toBeLessThan(rules.comes.to)
    }
  })
})

describe("the good things of the inn", () => {
  it("stand in the lobby and the hallway on that day, and on no other", () => {
    const state = valuersDay()
    expect(Object.keys(state.bags)).toEqual(GOODS.map(({ id }) => id))
    const rooms = Object.values(state.bags).map((each) =>
      each.kind === "floor" ? roomAt(world, each) : null,
    )
    expect(new Set(rooms)).toEqual(new Set([LOBBY, "hallway"]))
    const next = tick(world, at(state, (DAY_OF_HIS + 1) * DAY + 12 * 60), {})
    expect(next.bags).toEqual({})
    expect(next.valuer).toBeUndefined()
    const { valuerAt: _, ...troubles } = state.troubles
    void _
    const { valuer: __, ...quiet } = { ...state, troubles, bags: {} }
    void __
    expect(tick(world, quiet, {}).bags).toEqual({})
  })

  it("are kept by a save, and only while it is his day", () => {
    const state = valuersDay()
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const { valuer: _, ...without } = state
    void _
    expect(stateOf(without, world)).toBeNull()
  })

  it.each(GOODS.map(({ id }) => id))(
    "can each be carried off and put down anywhere, but not thrown away: %s",
    (id) => {
      const state = valuersDay()
      const lies = state.bags[id]
      if (lies.kind !== "floor") throw new Error("It is in hand")
      const beside = standing(state, middleOf({ ...lies, ...CONFIG.goodSize }))
      const taken = tick(world, beside, { ann: PRESS })
      expect(taken.bags[id]).toEqual({ kind: "carried", by: "ann" })
      const { dumpster } = world.rooms[roomAt(world, world.wayOut!)]
      const byBin = middleOf(dumpster!)
      expect(
        interactionsOf(
          world,
          standing(taken, byBin),
          standing(taken, byBin).players[0],
          CONFIG,
        ).tap,
      ).toMatchObject({ kind: "putDown", id })
      const { guestDestination } = world.guestRooms["room-2"]
      const down = tick(world, standing(taken, guestDestination), {
        ann: PRESS,
      })
      const now = down.bags[id]
      expect(now.kind === "floor" && roomAt(world, now)).toBe("room-2")
      expect(stateOf(down, world)).toBe(down)
    },
  )
})
