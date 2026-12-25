import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { partyAt } from "@/src/sim/weddingParty"
import { roomAt } from "@/src/sim/world"
import { at, DAY } from "./saturday"
import {
  ASKS_AT,
  beforeAsking,
  HOUR_AT,
  playedTo,
  WEDDING_DAY,
} from "./weddingDay"

const { wedding: rules, troubles } = CONFIG
const LOBBY = roomAt(world, world.desk)

/** Once whoever asked has paid and gone again. */
const booked = playedTo(beforeAsking(), ASKS_AT + 60)

describe("a wedding that is asked for", () => {
  it("is drawn for some days without other trouble, and in the morning", () => {
    const days = [1, 2, 3, 4].flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, i): GameState => {
        const day = troubles.fromDay + i
        const morning = at(state, day * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state
      })
    })
    const all = days.filter((state) => state.troubles.weddingAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(troubles.wedding.percent * 0.5)
    expect(share).toBeLessThan(troubles.wedding.percent * 1.5)
    for (const { troubles: drawn } of all) {
      expect(drawn.rain).toBeUndefined()
      expect(drawn.mouseAt).toBeUndefined()
      const asks = drawn.weddingAt! - drawn.day * DAY
      expect(asks).toBeGreaterThanOrEqual(troubles.wedding.asks.from)
      expect(asks).toBeLessThan(troubles.wedding.asks.to)
    }
  })

  it("is paid for up front, by somebody who comes to the desk and goes again", () => {
    const start = beforeAsking()
    expect(start.wedding).toBeUndefined()
    expect(partyAt(world, start, CONFIG)).toEqual([])
    const asking = playedTo(start, ASKS_AT + 1)
    expect(asking.wedding?.hour).toBe(HOUR_AT)
    expect(moneyOf(asking)).toBe(moneyOf(start))
    expect(partyAt(world, asking, CONFIG)).toHaveLength(1)
    expect(moneyOf(booked)).toBe(moneyOf(start) + rules.fee)
    expect(partyAt(world, booked, CONFIG)).toEqual([])
    expect(booked.wedding).toBeDefined()
  })

  it("speaks in the lobby, and leaves the front door shut", () => {
    let spoke = false
    playedTo(beforeAsking(), ASKS_AT + 60, (state) => {
      const [asks] = partyAt(world, state, CONFIG)
      if (asks?.says) {
        spoke = true
        expect(roomAt(world, asks.place)).toBe(LOBBY)
      }
      return {}
    })
    expect(spoke).toBe(true)
    expect(Object.values(booked.doors)).not.toContain(true)
  })

  it("is kept by a save, and must be of its day", () => {
    expect(stateOf(booked, world)).toBe(booked)
    const read = readSave(writeSave(booked), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { wedding: booked.wedding, fees: rules.fee },
    })
    const wedding = booked.wedding!
    for (const wrong of [
      { wedding: { ...wedding, hour: HOUR_AT + 1 } },
      { wedding: { ...wedding, booked: booked.step + 1 } },
      { wedding: { ...wedding, seats: [] } },
      { fees: -1 },
      { troubles: { ...booked.troubles, weddingAt: ASKS_AT + DAY } },
      { troubles: { ...booked.troubles, mouseAt: ASKS_AT } },
    ])
      expect(stateOf({ ...booked, ...wrong }, world)).toBeNull()
  })

  it("is never on the first day", () => {
    expect(WEDDING_DAY).toBeGreaterThan(1)
  })
})
