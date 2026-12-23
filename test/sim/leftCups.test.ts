import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { usedCupIdOf } from "@/src/sim/cups"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { litterIn } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { isMade, wanting, withCoffee } from "./coffeeTime"
import { EAGER, guestIn, untilSo } from "./downstairs"
import { frozenTick } from "./frozen"
import { HOUR } from "./saturday"

const LOBBY = roomAt(world, world.desk)
const { beside: BY_MACHINE } = world.coffee!
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}
/** Somebody has fetched a coffee, drunk it in the lobby, and goes back up. */
const story = untilSo(
  wanting(),
  (state) => guestIn(state).plan === "goUp",
  EAGER,
  6 * HOUR,
)
const sitting = story.findLast((state) => guestIn(state).plan === "sit")!
const seat = world.seats.find(({ id }) => id === guestIn(sitting).seat)!
const CUP = usedCupIdOf(seat.id)
const left = story.at(-1)!
/** Ann is at the seat or at the machine, and nobody else is there. */
const withAnn = (
  place: GameState["players"][number]["place"],
  cups: GameState["cups"],
): GameState => ({
  ...{ ...left, cups, guests: [] },
  players: [{ id: "ann", place }],
})
/** Presses E and lets go, as holding it may do something else. */
const press = (state: GameState) =>
  frozenTick(world, frozenTick(world, state, { ann: PRESS }))
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the cup of who had a coffee in the lobby", () => {
  it("is left beside their seat once they have drunk up, and not before", () => {
    const withCup = story.filter((state) => guestIn(state).cup !== undefined)
    expect(withCup.length).toBeGreaterThan(0)
    for (const state of withCup) expect(state.cups).toEqual({})
    expect(Object.keys(left.cups)).toEqual([CUP])
    const [lying] = litterIn(world, left, LOBBY)
    expect(lying).toMatchObject({ id: CUP, kind: "emptyCup" })
  })

  it("isn't left by who had none", () => {
    const none = untilSo(
      wanting(false),
      (state) => guestIn(state).plan === "goUp",
      EAGER,
      6 * HOUR,
    )
    expect(none.at(-1)!.cups).toEqual({})
  })

  it("is picked up, and put back at the machine, with coffee in it or not", () => {
    const start = withAnn(seat.beside, left.cups)
    expect(tapOf(start)).toEqual({ kind: "pickUp", id: CUP })
    const { cups } = press(start)
    expect(cups).toEqual({ [CUP]: { kind: "carried", by: "ann" } })
    for (const isThere of [false, true]) {
      const there = withCoffee(withAnn(BY_MACHINE, cups), isThere)
      expect(tapOf(there)).toEqual({ kind: "returnCup" })
      const back = press(there)
      expect(back.cups).toEqual({})
      expect(isMade(back)).toBe(isThere)
    }
  })

  it("is no coffee for who has asked for one", () => {
    const wants = { what: "coffee", since: left.step } as const
    const guest = { ...guestIn(sitting), plan: "stay", wants } as const
    const {
      cup: _,
      seat: __,
      ...asks
    } = { ...guest, doing: "reading" } as const
    void [_, __]
    const { interiorEntrance: place } = world.guestRooms[asks.room!]
    const start: GameState = {
      ...withAnn(place, { [CUP]: { kind: "carried", by: "ann" } }),
      guests: [{ ...asks, place }],
    }
    expect(tapOf(start)?.kind).not.toBe("giveCoffee")
    expect(tapOf(start)?.kind).not.toBe("leaveCoffee")
  })

  it("bothers no guest, for as long as it lies there", () => {
    const [guest] = left.guests
    const { says: _, ...silent } = guest
    void _
    let state: GameState = {
      ...left,
      guests: [{ ...silent, place: seat.beside }],
    }
    for (let i = 0; i < 2 * CONFIG.minds.steps; i += 1) {
      state = frozenTick(world, state)
      expect(state.guests[0].seesLitter).toBeUndefined()
    }
  })

  it("is kept in a save where it lies", () => {
    const read = readSave(writeSave(left))
    expect(read.ok && read.state.cups).toEqual(left.cups)
  })
})
