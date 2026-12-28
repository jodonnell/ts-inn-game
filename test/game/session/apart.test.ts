// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { innOf, streetOf } from "@/src/game/session/apart"
import { goOut } from "@/src/game/sim/leaving"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { NO_INPUT } from "@/src/shared/sim/input"
import { insideFrontDoor } from "@/src/sim/ways"
import { isNight } from "@/src/sim/bedtime"
import { innWorld } from "@/src/sim/rooms"
import { doing } from "../../outside/combat/sim/yard/play"
import { unhunted } from "../../outside/town/sim/field"
import { atTime, begun, withAt, withTown } from "../sim/days"
import { openBoth, pass } from "./windows"

/* One is out in the street and the other at the inn, each in a window of their own. */

const NOON = (24 + 12) * 60
const PLAYERS = ["p1", "p2"]
const peaceful = (state: WholeState): WholeState => ({
  ...withTown(state, { night: unhunted(state.town!.night!) }),
  yard: { ...state.yard!, foes: {} },
})
const both = atTime(begun(PLAYERS), NOON)
const withOut = (id: string) => peaceful(goOut(both, both.town!, false, [id]))
/** The link takes far longer than this. */
const SOON = 60
const inStreet = (state: WholeState, id: string) => state.yard!.fighters[id]
const inInn = (state: WholeState, id: string) =>
  state.players.find((each) => each.id === id)!.place

describe.each([
  ["p1", "p2"],
  ["p2", "p1"],
])("with %s out and %s at the inn", (out, home) => {
  const state = withOut(out)

  it("has the street seen by who is out, and only by them", () => {
    expect(streetOf(out)(state)).toBe(state)
    const seen = streetOf(home)
    expect(seen(state).yard).toBeUndefined()
    expect(seen(state).town!.night).toBeUndefined()
    // The same for the same, as each picture asks for it again
    expect(seen(state)).toBe(seen(state))
    expect(seen(both)).toBe(both)
  })

  it("shows nobody at the inn who isn't there, but always oneself", () => {
    const ids = (of: string) => innOf(of)(state).players.map(({ id }) => id)
    expect(ids(home)).toEqual([home])
    expect(ids(out)).toContain(out)
    expect(innOf(home)(both)).toBe(both)
  })

  it("isn't the dead of night for who is in bed", () => {
    const asleep: WholeState = {
      ...state,
      players: state.players.map((each) =>
        each.id === home ? { ...each, inBed: 1 } : { ...each, away: true },
      ),
    }
    expect(isNight(innOf(home)(asleep))).toBe(false)
  })

  it("lets both do something in their own place, seen at once in both windows", async () => {
    const { one, two } = await openBoth(() => withOut(out))
    const windows = { p1: one, p2: two }
    const [street, inn] = [windows[out as "p1"], windows[home as "p1"]]
    const at = {
      street: inStreet(street.frame().current, out),
      inn: inInn(inn.frame().current, home),
    }
    street.do(doing({}, { moveY: -1 }))
    inn.do({ ...NO_INPUT, moveX: 1 })
    await pass(SOON + 100)
    const now = {
      street: inStreet(street.frame().current, out),
      inn: inInn(inn.frame().current, home),
    }
    expect(now.street.y).toBeLessThan(at.street.y)
    expect(now.inn).not.toEqual(at.inn)
    // And each comes to know of the other.
    await pass(1000)
    expect(inInn(street.state(), home)).not.toEqual(at.inn)
    expect(inStreet(inn.state(), out).y).toBeLessThan(at.street.y)
  })
})

it("goes through the door at once for who has joined, and only for them", async () => {
  const inside = insideFrontDoor(innWorld)!
  const { one, two } = await openBoth(() => withAt(both, inside, "p2"))
  // Up is where the door is.
  two.do({ ...NO_INPUT, moveY: -1 })
  const went = { one: Infinity, two: Infinity }
  for (let at = 0; at < 3000; at += 10) {
    await pass(10)
    if (isOut(two.state(), "p2")) went.two = Math.min(went.two, at)
    if (isOut(one.state(), "p2")) went.one = Math.min(went.one, at)
  }
  // Their own window doesn't wait for the host to say so.
  expect(went.two).toBeLessThan(went.one)
  expect(went.one).toBeLessThan(Infinity)
  expect(isOut(two.state(), "p1")).toBe(false)
  await pass(1000)
  expect(isOut(one.state(), "p2")).toBe(true)
  expect(isOut(one.state(), "p1")).toBe(false)
  expect(streetOf("p1")(one.state()).yard).toBeUndefined()
  expect(streetOf("p2")(two.frame().current).yard).toBeDefined()
})
