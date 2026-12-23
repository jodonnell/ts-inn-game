import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { askedOf } from "@/src/sim/report"
import type { GameState, Guest } from "@/src/sim/state"
import { BY_BED, BY_GUEST, IN_HALLWAY, IN_LOBBY, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"
import { lyingOnly } from "./lying"

/** Settled in room 3, right after they came. */
const guest: Guest = {
  ...{ ...gameWith({}).guests[0], plan: "stay", room: "room-3", waited: 0 },
  place: innWorld.guestRooms["room-3"].guestDestination,
}
/** What they are to pay as they check out: a night in room 3 */
const REPORT = {
  toPay: CONFIG.roomPrices["room-3"],
  stay: { stars: 4, reasons: [] },
}

/** Ann and Bob in different rooms, with the guest settled in. */
const settled = (change: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
    { guests: [guest], ...change },
  )
const after = (steps: number, start: GameState, inputs: Inputs = {}) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = frozenTick(innWorld, state, inputs)
  return state
}
const { reportSteps, closeSteps } = CONFIG

describe("the report on the morning", () => {
  it("comes a moment after the guest has settled in and the floors are clean", () => {
    expect(after(reportSteps - 1, settled()).report).toBe(reportSteps - 1)
    expect(after(reportSteps, settled()).report).toEqual({
      ...{ ...REPORT, undone: ["room-1"], binsLeft: [] },
    })
  })

  const MUD = {
    ...{ ...IN_HALLWAY, id: "mud-1", width: 2400, height: 1200, work: 0 },
  }
  const talk = { guest: guest.id, line: "assigned", since: 0 } as const
  const here = { place: IN_LOBBY }

  it.each<[string, Partial<GameState>]>([
    [
      "before the guest has a room",
      { guests: [{ ...guest, plan: "wait", room: null }] },
    ],
    [
      "while they look at their room",
      { guests: [{ ...guest, plan: "inspect", room: "room-1" }] },
    ],
    ["while there is mud anywhere", { mud: [MUD] }],
    [
      "while anybody talks to the guest",
      {
        players: gameWith({ ann: here, bob: { place: guest.place, talk } })
          .players,
      },
    ],
  ])("doesn't come %s", (_, change) => {
    const { players, guests, mud } = { ...settled(), ...change }
    // It starts anew once nothing is in its way.
    const next = after(1, settled({ players, guests, mud, report: 20 }))
    expect(next.report).toBe(0)
  })

  /** Somebody who was there already, and checks out that morning. */
  const goer: Guest = {
    ...{ ...guest, id: "pat", room: "room-2", wasHere: true },
    ...{ cameOn: -1, checksOut: 0 },
  }

  it("doesn't wait for somebody else who has checked out, on their way", () => {
    const going = { ...goer, plan: "leave", place: IN_LOBBY } as const
    const start = settled({ guests: [guest, going], report: 20 })
    expect(after(1, start).report).toBe(21)
    expect(after(reportSteps, start).report).toMatchObject(REPORT)
  })

  it.each(["bringKey", "checkOut"] as const)(
    "waits for who is still to be served as they check out: %s",
    (plan) => {
      const place = plan === "checkOut" ? innWorld.desk : IN_LOBBY
      const going = { ...goer, plan, place }
      const start = settled({ guests: [guest, going], report: 20 })
      expect(after(1, start).report).toBe(0)
    },
  )

  it.each<[string, Partial<Guest>]>([
    ["waits at the desk", { plan: "wait", room: null, place: innWorld.desk }],
    ["is in a room", { plan: "stay", room: "room-2" }],
    ["checks out", { plan: "leave", room: "room-2", place: IN_LOBBY }],
  ])("isn't about somebody who came in later, and %s", (_, change) => {
    // One night more, so that the bill is another
    const later = {
      ...guest,
      id: "pat",
      cameLater: true,
      checksOut: 2,
    } as const
    const start = settled({
      guests: [{ ...later, ...change }, guest],
      report: reportSteps - 1,
    })
    expect(after(1, start).report).toMatchObject(REPORT)
  })

  describe("of a room whose guest checks out", () => {
    const room = goer.room!
    const bed = bedOf(innWorld, room)!
    const bins = { ...settled().bins, [room]: 1 }
    const { fixtures } = settled()
    /** Late in the morning, or a day later, with the room just as they left it. */
    const leftAs = (
      guests: readonly Guest[],
      { isPaid = true, days = 0 } = {},
    ) => {
      const paidAt = stepsIn(5 * 60, CONFIG)
      const start = settled({
        ...{ guests, bins, step: paidAt + days * CONFIG.stepsPerDay },
        fixtures: { ...fixtures, [bed.id]: { done: false, work: 0 } },
        payments: isPaid
          ? [{ guest: goer.id, room, amount: 50, stars: 4, paidAt }]
          : [],
      })
      return after(reportSteps, start).report
    }
    const own = { undone: ["room-1"], binsLeft: [] }

    it("says nothing for all of that day", () => {
      const leaving = { ...goer, plan: "leave", place: IN_LOBBY } as const
      expect(leftAs([guest, leaving])).toMatchObject(own)
      expect(leftAs([guest])).toMatchObject(own)
      // Nor before they go
      const stays = {
        ...goer,
        place: innWorld.guestRooms[room].guestDestination,
      }
      expect(leftAs([guest, stays], { isPaid: false })).toMatchObject(own)
    })

    it("tells of it the next day, or if somebody else has it by then", () => {
      const both = { undone: ["room-1", room], binsLeft: [] }
      const longer = { ...guest, checksOut: 9 }
      expect(leftAs([longer], { days: 1 })).toMatchObject(both)
      const place = innWorld.guestRooms[room].guestDestination
      expect(leftAs([{ ...guest, room, place }])).toMatchObject(both)
    })
  })

  it("waits for who holds E: to work, or who may be about to", () => {
    const hold = { bob: { ...NO_INPUT, interactHeld: true } }
    for (const workIn of [0, 3]) {
      const { players } = gameWith({
        ann: { place: IN_HALLWAY },
        bob: { place: BY_BED, workIn },
      })
      const start = settled({ players, report: 20 })
      expect(after(1, start, hold).report).toBe(0)
      expect(after(1, start).report).toBe(21)
    }
  })

  it("comes too once the guest was turned away, with no stay to tell of", () => {
    const gone = settled({ guests: [] })
    expect(after(reportSteps, gone).report).toEqual({
      ...{ toPay: 0, stay: null, undone: ["room-1"], binsLeft: [] },
    })
  })

  /** The master bedroom made up, and this many things in some bins. */
  const withBins = (bins: GameState["bins"]) => {
    const { fixtures, litter, bins: before } = settled()
    return settled({
      ...{ bins: { ...before, ...bins }, litter: lyingOnly(litter) },
      fixtures: { ...fixtures, "bed-1": { done: true, work: 0 } },
    })
  }

  it("names the rooms with only a bin that isn't empty, and is no later for it", () => {
    const bins = { "room-1": 0, "room-2": 1, "room-3": CONFIG.binHolds }
    expect(after(reportSteps, withBins(bins)).report).toEqual({
      ...{ ...REPORT, undone: [], binsLeft: ["room-2", "room-3"] },
    })
    const none = { "room-1": 0, "room-2": 0, "room-3": 0 }
    expect(after(reportSteps, withBins(none)).report).toEqual({
      ...{ ...REPORT, undone: [], binsLeft: [] },
    })
  })

  it("names a room only once that isn't made up either", () => {
    const bins = { "room-1": 2 }
    const { fixtures, litter } = settled()
    const start = { ...withBins(bins), fixtures, litter }
    expect(after(reportSteps, start).report).toMatchObject({
      ...{ undone: ["room-1"], binsLeft: [] },
    })
  })

  it("is for everybody there to read, whatever they are doing", () => {
    const walk = { bob: { ...NO_INPUT, moveX: 1 } as const }
    const came = after(1, settled({ report: reportSteps - 1 }), walk)
    const place = { ...IN_LOBBY, x: IN_LOBBY.x + CONFIG.playerSpeed }
    expect(came.players).toStrictEqual([
      { id: "ann", place: IN_HALLWAY, reads: closeSteps },
      { id: "bob", place, reads: closeSteps },
    ])
  })

  /** Ann has had it open for a while, and Bob has closed it. */
  const reading = (reads = 0, place = IN_HALLWAY) =>
    settled({
      players: gameWith({ ann: { place, reads }, bob: { place: IN_LOBBY } })
        .players,
      report: { toPay: 50, stay: null, undone: [], binsLeft: [] },
    })

  it("has whoever reads it stand still and do nothing else, unlike others", () => {
    const all: PlayerInput = {
      ...{ ...NO_INPUT, moveX: 1, interactPressed: true, interactHeld: true },
    }
    const next = after(3, reading(2, BY_GUEST), { ann: all, bob: all })
    const [ann, bob] = next.players
    expect(ann).toStrictEqual({ id: "ann", place: BY_GUEST, reads: 0 })
    expect(bob.place.x).toBeGreaterThan(IN_LOBBY.x)
  })

  it("is closed by each for themselves, but not at once", () => {
    const close = { ann: { ...NO_INPUT, choice: "playOn" } }
    const open = after(1, reading(1), close)
    expect(open.players[0].reads).toBe(0)
    const closed = after(1, open, close)
    expect(closed.players[0]).toStrictEqual({ id: "ann", place: IN_HALLWAY })
    const { players } = reading()
    const both = [players[0], { ...players[1], reads: 0 }]
    expect(after(1, { ...open, players: both }, close).players[1].reads).toBe(0)
  })

  it("changes nothing while somebody only reads it", () => {
    const open = reading()
    expect(after(1, open).players).toBe(open.players)
  })

  it("waits for who lost their link, and not for who has left", () => {
    const readsAfter = (away: "briefly" | "forGood") => {
      const gone = after(3, reading(2), { ann: { ...NO_INPUT, away } })
      return after(1, gone).players[0].reads
    }
    expect(readsAfter("briefly")).toBe(1)
    expect(readsAfter("forGood")).toBeUndefined()
  })

  it("comes only once, and stays as it was", () => {
    const came = after(reportSteps, settled())
    const { fixtures, litter } = came
    const made = {
      fixtures: { ...fixtures, "bed-1": { done: true, work: 0 } },
      litter: lyingOnly(litter),
    }
    const close = { ...NO_INPUT, choice: "playOn" }
    const later = after(5 * reportSteps, { ...came, ...made }, { ann: close })
    expect(later.report).toEqual(came.report)
    expect(came.report).toMatchObject({ undone: ["room-1"] })
    expect(later.players.map(({ reads }) => reads)).toEqual([undefined, 0])
  })

  it("doesn't wait for guests who are out for a while, or on their way", () => {
    const pat = { ...guest, id: "pat", room: "room-1", wasHere: true } as const
    for (const plan of ["goOut", "out", "comeBack"] as const) {
      const guests = [guest, { ...pat, plan }]
      const next = after(1, settled({ guests, report: 20 }))
      expect([plan, next.report]).toEqual([plan, 21])
    }
  })

  it("doesn't come any more once the guest it is about has checked out", () => {
    const gone = { ...guest, plan: "leave" } as const
    const next = after(1, settled({ guests: [gone], report: 20 }))
    expect(next.report).toBeNull()
    // Unlike one who leaves without a room
    const none = after(1, settled({ guests: [{ ...gone, room: null }] }))
    expect(none.report).toBe(0)
  })

  it("never comes in a game that is to have none", () => {
    const next = after(2 * reportSteps, settled({ report: null }))
    expect(next.report).toBeNull()
    expect(next.players[0].reads).toBeUndefined()
  })

  it("asks whoever reads it to close it, once they can", () => {
    const asked = (reads: number) => askedOf(innWorld, reading(reads), "ann")
    expect(asked(1)).toEqual({ line: "report", choices: [] })
    expect(asked(0)).toEqual({ line: "report", choices: ["playOn"] })
    expect(askedOf(innWorld, reading(), "bob")).toBeNull()
    const { players } = gameWith({ ann: { ...here, talk } })
    expect(askedOf(innWorld, settled({ players }), "ann")?.line).toBe(talk.line)
  })
})
