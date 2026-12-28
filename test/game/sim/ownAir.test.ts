import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { OWN_AIR } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { burnsInADay, daysLeft, stepGenerator } from "@/src/game/sim/generator"
import { heldIn } from "@/src/game/sim/held"
import type { WholeState } from "@/src/game/sim/state"
import { heardOfEvents } from "@/src/game/session/eventEars"
import { NO_INPUT } from "@/src/shared/sim/input"
import { todayOf } from "@/src/sim/clock"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { findRoom } from "@/src/sim/world"
import { after, atTime, hearingOut, until, withAt } from "./days"

/* A guest has built a machine that makes air of its own, out of what there was in the room. */

const itOf = (state: WholeState) => state.town?.events?.ownAir
const begins = eventInTown(innWorld, {
  ...{ seed: 5, players: ["ann"], event: "own-air" },
})
const runs = until(begins, (state) => itOf(state) !== undefined)
const { who, at } = itOf(runs)!
const ownerIn = (state: WholeState) =>
  state.guests.find(({ id }) => id === who)!
const { room } = ownerIn(runs)
const door = innWorld.guestRooms[room!].hallwayEntrance
const inThere = until(
  runs,
  (state) => findRoom(innWorld, ownerIn(state).place) === room,
)
/** What the generator burns in a step like this one. */
const burns = (state: WholeState) =>
  state.town!.tank - stepGenerator(state, CONFIG).town!.tank

describe("a guest with air of their own", () => {
  it("has it stand on the floor of their room, where there is space for it", () => {
    expect(findRoom(innWorld, at)).toBe(room)
    expect(isStuck(at, innWorld.rooms[room!], CONFIG)).toBe(false)
    expect(stateOf(runs, innWorld)).not.toBeNull()
  })

  it("has the generator burn some times as much for as long as it runs", () => {
    const { ownAir: _, ...others } = runs.town!.events!
    void _
    const without = { ...runs, town: { ...runs.town!, events: others } }
    expect(burns(without)).toBeGreaterThan(0)
    expect(burns(runs)).toBe(OWN_AIR.burns * burns(without))
  })

  it("is spoken to through the door, and pays for what it burns until the evening", () => {
    const paid = hearingOut(withAt(inThere, door))
    expect(moneyOf(paid) - moneyOf(inThere)).toBe(OWN_AIR.pays)
    expect(itOf(paid)?.isPaid).toBe(true)
    expect(stateOf(paid, innWorld)).not.toBeNull()
    // Nobody asks them again, and they do as they like.
    expect(hearingOut(paid, 1).town!.events!.talks).toBeUndefined()
    expect(
      until(paid, ({ town }) => !heldIn(town!).includes(who)),
    ).toBeDefined()
    const evening = until(
      atTime(paid, OWN_AIR.until - 1),
      (state) => !itOf(state),
    )
    expect(ownerIn(evening).unsettled).toBeUndefined()
  })

  it("has its plug pulled if one walks off, and its owner minds and leaves the next day", () => {
    const talks = hearingOut(withAt(inThere, door), 1)
    expect(talks.town!.events!.talks?.ann.who).toBe(who)
    const off = after(withAt(talks, innWorld.desk), 2)
    expect(itOf(off)).toBeUndefined()
    expect(ownerIn(off).unsettled).toBe(true)
    expect(ownerIn(off).checksOut).toBe(todayOf(off, CONFIG) + 1)
    expect(moneyOf(off)).toBe(moneyOf(inThere))
    expect(stateOf(off, innWorld)).not.toBeNull()
  })

  it("isn't answered by whoever has lost the link meanwhile", () => {
    const talks = hearingOut(withAt(inThere, door), 1)
    const away = { ann: { ...NO_INPUT, away: "briefly" } } as const
    const off = after(talks, 2, away)
    expect(off.town!.events!.talks).toBeUndefined()
    expect(itOf(off)).toBeDefined()
    expect(ownerIn(off).unsettled).toBeUndefined()
  })

  it("has the days that the fuel lasts tell of it until the evening", () => {
    const { ownAir: _, ...others } = runs.town!.events!
    void _
    const lasts = (state: WholeState, events = state.town!.events) =>
      daysLeft({ ...state, town: { ...state.town!, events } })
    const more = lasts(runs, others) - lasts(runs)
    const late = atTime(runs, OWN_AIR.until - 1)
    expect(more).toBeGreaterThan(0)
    expect(lasts(late, others) - lasts(late)).toBeLessThan(more / 10)
    // As much as it will have burnt by then, for all that it is.
    const over = until(late, (state) => !itOf(state))
    const { tank } = runs.town!
    const steps = over.step - runs.step
    expect(tank - lasts(runs) * burnsInADay(runs)).toBeCloseTo(
      steps * (burns(runs) - burns(runs) / OWN_AIR.burns),
      -3,
    )
  })

  it("is asleep by the evening, if nobody finds it", () => {
    const over = until(
      atTime(inThere, OWN_AIR.until - 1),
      (state) => !itOf(state),
    )
    expect(moneyOf(over)).toBe(moneyOf(inThere))
    const free = until(over, ({ town }) => !heldIn(town!).includes(who))
    expect(ownerIn(free).unsettled).toBeUndefined()
  })

  it("is heard at the door, but not from the desk", () => {
    const heardAt = (place: WholeState["players"][number]["place"]) => {
      const now = withAt(inThere, place)
      return heardOfEvents(
        innWorld,
        now,
        { ...now, step: now.step + 200 },
        "ann",
      )
    }
    expect(heardAt(door).map(({ name }) => name)).toEqual(["whirs"])
    expect(heardAt(innWorld.desk)).toEqual([])
  })
})
