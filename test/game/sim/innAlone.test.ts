import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { clockOf } from "@/src/outside/town/sim/clock"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, hidden } from "./days"

/* The inn goes on by its own rules while everybody is out in the town. */

const NOON = 12 * 60
const outAt = (minute: number, players = ["ann"]) =>
  hidden(atTime(begun(players), minute))
const clock = (state: WholeState) =>
  clockOf(TOWN, { yard: state.yard!, night: state.town!.night! }, "ann")!

describe("the inn while everybody is out", () => {
  const out = outAt(24 * 60 + NOON)
  const later = after(out, 200)

  it("goes on as fast as ever, and so does the fight", () => {
    expect(later.yard).toBeDefined()
    expect(later.step).toBe(out.step + 200)
    expect(later.guests).not.toEqual(out.guests)
  })

  it("has the time outdoors run by the same clock", () => {
    const [start] = TOWN.home.starts
    const { ann } = later.yard!.fighters
    const outdoors = {
      ...later,
      yard: { ...later.yard!, fighters: { ann: { ...ann, ...start } } },
    }
    const then = after(outdoors, 20)
    expect(clock(outdoors).left - clock(then).left).toBe(
      then.step - outdoors.step,
    )
  })

  it("burns fuel", () => {
    expect(later.town!.tank).toBeLessThan(out.town!.tank)
  })

  it("has nobody there who could do anything", () => {
    expect(later.players.every(({ away }) => away)).toBe(true)
  })

  it("has who waits at the desk lose patience", () => {
    // Not who only does what the town has them do
    const { patient, teller } = out.town!
    const some = out.guests.find(
      ({ id }) => ![patient!.id, teller].includes(id),
    )!
    const waits = {
      ...{ ...some, place: innWorld.desk, plan: "wait" as const },
      ...{ room: null, unanswered: 0 },
    }
    const guests = out.guests.map((each) => (each === some ? waits : each))
    const then = after({ ...out, guests }, 200).guests.find(
      ({ id }) => id === some.id,
    )!
    expect(then.unanswered).toBeGreaterThan(0)
  })

  it("is let in from a friend's window at any time", () => {
    const sent = JSON.parse(JSON.stringify(later)) as unknown
    expect(stateOf(sent, innWorld)).toEqual(later)
  })

  it("knows of no other clock than the inn's", () => {
    expect(stateOf({ ...later, ahead: 3 }, innWorld)).toBeNull()
  })
})

describe.each([[["ann"]], [["ann", "bob"]]])(
  "a whole day without %s",
  (players) => {
    it("is one that the inn gets through by itself", () => {
      let now = outAt(24 * 60 + 6 * 60, players)
      const { guests: first } = now
      // Until midnight, looked at every hour
      for (let i = 0; i < 18; i += 1) {
        now = after(now, CONFIG.stepsPerDay / 24)
        expect(now.yard).toBeDefined()
        const sent = JSON.parse(JSON.stringify(now)) as unknown
        expect(stateOf(sent, innWorld)).toEqual(now)
      }
      // Who is there may be the same, as few rooms are open at first.
      expect(now.guests).not.toEqual(first)
    }, 120_000)
  },
)
