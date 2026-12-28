import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { stepTown } from "@/src/game/sim/stepTown"
import { clockOf } from "@/src/outside/town/sim/clock"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { momentOf } from "@/src/shared/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { tick as tickInn } from "@/src/sim/tick"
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
})

describe("how fast the inn goes on meanwhile", () => {
  const at = (percent: number, steps: number) => {
    let now = outAt(24 * 60 + NOON)
    for (let i = 0; i < steps; i += 1)
      now = stepTown(
        ...([innWorld, now, now.town!, {}] as const),
        (state, given, own) => tickInn(innWorld, state, given, own),
        percent,
      )
    return now
  }
  const from = outAt(24 * 60 + NOON)

  it.each([0, 50, 150, 200])("can be %s percent", (percent) => {
    const now = at(percent, 100)
    expect(now.step - from.step).toBe(percent)
    // The fight goes on as ever.
    expect(momentOf(now) - momentOf(from)).toBe(100)
    expect(stateOf(JSON.parse(JSON.stringify(now)), innWorld)).toEqual(now)
  })

  it("has the time outdoors run as ever", () => {
    const slow = at(50, 100)
    const [start] = TOWN.home.starts
    const { ann } = slow.yard!.fighters
    const outdoors = {
      ...slow,
      yard: { ...slow.yard!, fighters: { ann: { ...ann, ...start } } },
    }
    expect(clock(after(outdoors, 20)).left).toBe(clock(outdoors).left - 20)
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
