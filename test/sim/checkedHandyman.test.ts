import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { readSave, writeSave } from "@/src/save/format"
import type { GameState } from "@/src/sim/state"
import { QUARRELS } from "@/src/sim/feud"
import { quietInn as innWorld } from "../quietInn"
import { game } from "./checkedGame"
import { innMovedBy, movedInto } from "../save/movedInn"
import { at, DAY, HOUR } from "./saturday"

const today = CONFIG.maid.firstDay + 2
const now: GameState = { ...at(game, today * DAY + 12 * HOUR), players: [] }
const read = (handyman: unknown) =>
  stateOf(
    JSON.parse(
      JSON.stringify({ ...now, players: game.players, handyman }),
    ) as unknown,
    innWorld,
  )
const him = { hired: [today], random: 1, day: today }
const [from, until] = [today * DAY + 8 * HOUR, today * DAY + 17 * HOUR]
const place = innWorld.desk
const through = { from: "lobby", to: "hallway", shut: true }
const there = { ...him, shift: { from, until }, here: { place } }

describe("the handyman, in a state from outside", () => {
  it.each([
    ["never hired", undefined],
    ["hired", him],
    ["hired for tomorrow", { ...him, hired: [today + 1], day: today - 1 }],
    ["let go", { ...him, hired: [today - 1, today] }],
    [
      "about to answer",
      { ...there, here: { place, says: { line: QUARRELS[0].lyle, since: 1 } } },
    ],
    ["who is late", { ...there, turnsUp: "late" }],
    ["who doesn't come", { ...him, turnsUp: "never" }],
    ["still to come", { ...him, shift: there.shift }],
    ["in the lobby", there],
    ["at a door", { ...there, here: { place, through } }],
    ["on his way", { ...there, here: { place, busy: { id: "a", steps: 0 } } }],
  ])("is taken: %s", (_, handyman) => {
    expect(read(handyman)?.handyman).toEqual(handyman)
  })

  it.each([
    ["nothing", null],
    ["without random numbers", { ...him, random: undefined }],
    ["before anybody could hire him", { ...him, hired: [today - 2] }],
    ["hired for later than tomorrow", { ...him, hired: [today + 2] }],
    ["hired and let go for one day", { ...him, hired: [today, today] }],
    ["on a day to come", { ...him, day: today + 1 }],
    ["with more than there is", { ...him, wife: "ann" }],
    ["there on a day off", { ...there, shift: undefined }],
    ["there though he doesn't come", { ...there, turnsUp: "never" }],
    [
      "with something to say much later",
      {
        ...there,
        here: {
          place,
          says: { line: QUARRELS[0].lyle, since: now.step + 999 },
        },
      },
    ],
    ["early", { ...there, turnsUp: "early" }],
    ["nowhere", { ...there, here: { place: { x: -1e9, y: 0 } } }],
    ["without a place", { ...there, here: { through } }],
    ["busy with nothing", { ...there, here: { place, busy: { steps: 1 } } }],
    ["gone before he comes", { ...him, shift: { from: until, until: from } }],
  ])("is refused: %s", (_, handyman) => {
    expect(read(handyman)).toBeNull()
  })

  it("is saved by the room he is in, wherever that is", () => {
    const state = read(there)!
    const moved = innMovedBy({ x: 1, y: 2 })
    expect(readSave(writeSave(state), { world: moved })).toEqual({
      ok: true,
      state: movedInto(innWorld, moved, state),
    })
  })

  it("isn't shut in a closed room", () => {
    const room = "room-5"
    const closed = { closedRooms: [room], stormHit: { [room]: 0 } }
    const inside = innWorld.guestRooms[room].guestDestination
    const keys = { ...now.keys, [room]: "rack" }
    const guests = now.guests.filter((guest) => guest.room !== room)
    const having = (here: object) =>
      stateOf(
        {
          ...{ ...now, ...closed, keys, guests, players: game.players },
          handyman: { ...there, here },
        },
        innWorld,
      )
    expect(having({ place })).not.toBeNull()
    expect(having({ place: inside })).toBeNull()
  })

  it("is saved, and takes no room in a save before he is hired", () => {
    const hired = read(him)!
    expect(readSave(writeSave(hired))).toEqual({ ok: true, state: hired })
    expect(writeSave(read(undefined)!)).not.toContain("handyman")
  })
})
