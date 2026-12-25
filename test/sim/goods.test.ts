import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY } from "./saturday"
import { PRESS } from "./states"
import { DAY_OF_HIS, valuersDay } from "./valuersDay"

const standing = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place })),
})
const LOBBY = roomAt(world, world.desk)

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
    expect(next).not.toHaveProperty("valuer")
    const troubles = { ...state.troubles, due: [] }
    const { valuer: __, ...quiet } = { ...state, troubles, bags: {} }
    void __
    expect(tick(world, quiet, {}).bags).toEqual({})
  })

  it("stand clear of the luggage that guests put down as they come in", () => {
    const { area } = world.luggage!
    for (const each of Object.values(valuersDay().bags)) {
      if (each.kind !== "floor") throw new Error("It is in hand")
      const { width, height } = CONFIG.goodSize
      const isClear =
        each.x >= area.x + area.width ||
        each.x + width <= area.x ||
        each.y >= area.y + area.height ||
        each.y + height <= area.y
      expect(isClear).toBe(true)
    }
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
