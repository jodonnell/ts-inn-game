import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { askedOf } from "@/src/sim/report"
import type { GameState, Guest } from "@/src/sim/state"
import { BY_BED, BY_GUEST, IN_HALLWAY, IN_LOBBY, gameWith } from "../ui/inn"
import { frozenTick } from "./frozen"

/** Settled in room 1, right after they came. */
const guest: Guest = {
  ...{ ...gameWith({}).guests[0], plan: "stay", room: "room-1", waited: 0 },
  place: innWorld.guestRooms["room-1"].guestDestination,
}
const PAID = { guest: guest.id, room: "room-1", amount: 50 }

const PAID_REPORT = { earned: 50, stay: { stars: 4, reasons: [] } }

/** Ann and Bob in different rooms, with the guest settled in. */
const settled = (change: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
    { guests: [guest], payments: [PAID], ...change },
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
      ...{ ...PAID_REPORT, undone: ["room-2"] },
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
      { guests: [{ ...guest, plan: "inspect", room: "room-2" }] },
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
    const gone = settled({ guests: [], payments: [] })
    expect(after(reportSteps, gone).report).toEqual({
      ...{ earned: 0, stay: null, undone: ["room-2"] },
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
      report: { earned: 50, stay: null, undone: [] },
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
      fixtures: { ...fixtures, "bed-2": { done: true, work: 0 } },
      litter: Object.fromEntries(Object.keys(litter).map((id) => [id, false])),
    }
    const close = { ...NO_INPUT, choice: "playOn" }
    const later = after(5 * reportSteps, { ...came, ...made }, { ann: close })
    expect(later.report).toEqual({ ...PAID_REPORT, undone: ["room-2"] })
    expect(later.players.map(({ reads }) => reads)).toEqual([undefined, 0])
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
