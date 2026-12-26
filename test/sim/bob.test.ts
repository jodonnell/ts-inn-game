import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isUpset } from "@/src/sim/beds"
import { BOB, bobTapOf, bringBob, JANE, knockTapOf } from "@/src/sim/bob"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { Bob, GameState } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { asSeen } from "@/src/sim/uproar"
import { distance, roomAt } from "@/src/sim/world"
import { inFrontOf, lateEvening, ledTo, roomsOf, withBob } from "./bobDay"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { beside, placed, playUntil, step } from "./shoeDay"

const PRESS = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const TAP = { ann: PRESS }
const rules = CONFIG.bob
const asleepIn = (state: GameState, room: string) =>
  state.guests.find((guest) => guest.room === room)!
/** Just before he has knocked for long enough. */
const knocked = (state: GameState) =>
  playUntil(
    state,
    ({ strayBob: bob }) => bob?.does !== "knocks",
    {},
    rules.knockSteps + 5,
  )

describe("somebody who looks for his wife", () => {
  it("comes in from the street, and is one of the guests' and no guest", () => {
    const state = withBob()
    expect(roomAt(world, state.strayBob!.place)).toBe(
      roomAt(world, world.wayOut!),
    )
    expect(state.guests.map(({ id }) => id)).toContain(state.strayBob!.wife)
    const inside = playUntil(
      state,
      ({ strayBob: bob }) =>
        roomAt(world, bob!.place) === roomAt(world, world.desk),
    )
    const seen = asSeen(world, inside, CONFIG)
    expect(seen.guests.find(({ id }) => id === BOB)).toMatchObject({
      ...{
        place: inside.strayBob!.place,
        look: inside.strayBob!.look,
        room: null,
      },
    })
    expect(stateOf(inside, world)).toEqual(inside)
  })

  it("doesn't come to an inn without guests, nor once everybody is in bed", () => {
    const empty = { ...lateEvening(), guests: [] }
    expect(bringBob(world, empty, CONFIG)).toBe(empty)
    const late = lateEvening()
    const inBed = {
      ...late,
      players: late.players.map((each) => ({ ...each, inBed: 1 })),
    }
    expect(bringBob(world, inBed, CONFIG)).toBe(inBed)
  })

  it("knocks at a door that isn't hers, and wakes who sleeps there", () => {
    const start = withBob()
    const { other } = roomsOf(start)
    const there: GameState = {
      ...start,
      strayBob: {
        ...start.strayBob!,
        does: "goes",
        to: other,
        place: inFrontOf(other),
      },
    }
    const knocks = step(there)
    expect(knocks.strayBob).toMatchObject({ does: "knocks", to: other })
    const after = knocked(knocks)
    expect(isUpset(asleepIn(after, other).doing)).toBe(true)
    expect(asleepIn(after, other).woken).toBe(1)
    expect(after.strayBob).toMatchObject({ does: "waits", tried: [other] })
    expect(stateOf(after, world)).toEqual(after)
  })

  it("left alone knocks at one door after another but hers, and lies down before that", () => {
    const start = withBob()
    const { wife } = roomsOf(start)
    const lies = playUntil(start, ({ strayBob: bob }) => bob?.does === "lies")
    expect(lies.strayBob!.tried.length).toBeGreaterThan(1)
    expect(lies.strayBob!.tried).not.toContain(wife)
    expect(lies.strayBob!.place).toEqual(inFrontOf(wife))
    expect(minutesOf(lies) % DAY).toBeGreaterThan(rules.until - HOUR)
    expect(asSeen(world, lies, CONFIG).guests.at(-1)).toMatchObject({
      ...{ id: BOB, doing: "sleeping" },
    })
    expect(stateOf(lies, world)).toEqual(lies)
  })

  it("lies down as it gets late, wherever he still is to go", () => {
    const start = withBob({
      does: "waits",
      tried: [],
      place: inFrontOf(roomsOf(withBob()).other),
    })
    const late = at(start, CONFIG.troubles.fromDay * DAY + rules.until)
    const state = { ...late, strayBob: { ...late.strayBob!, since: late.step } }
    const lies = playUntil(
      state,
      ({ strayBob: bob }) => bob?.does === "lies",
      {},
      1500,
    )
    expect(lies.strayBob!.tried).toEqual([])
  })
})

describe("taking him along", () => {
  it("is done with a tap beside him, also as he lies there, and he follows", () => {
    const { other } = roomsOf(withBob())
    const place = inFrontOf(other)
    for (const does of ["waits", "lies"] as const) {
      const start = withBob({ does, place, since: withBob().step })
      const by = placed(start, beside(place))
      expect(bobTapOf(world, by, by.players[0], CONFIG)).toMatchObject({
        tap: { kind: "takeBob" },
      })
      const { to: _, ...bob } = by.strayBob!
      void _
      const taken = step({ ...by, strayBob: bob }, TAP)
      expect(taken.strayBob).toMatchObject({ does: "follows", by: "ann" })
      expect(bobTapOf(world, taken, taken.players[0], CONFIG)).toBeNull()
      expect(stateOf(taken, world)).toEqual(taken)
    }
  })

  it("has him go where they go, down to the lobby too", () => {
    const start = placed(ledTo("other"), world.desk)
    const followed = step(start)
    // So far away he has lost them.
    expect(followed.strayBob!.by).toBeUndefined()
    const { x, y } = inFrontOf(roomsOf(start).other)
    const near = placed(start, { x: x + 3 * CONFIG.unitsPerTile, y })
    const there = playUntil(
      near,
      ({ strayBob: bob }) =>
        distance(bob!.place, near.players[0].place) <=
        rules.besideTiles * CONFIG.unitsPerTile,
      {},
      200,
    )
    expect(there.strayBob!.by).toBe("ann")
  })

  it("can be taken over by somebody else", () => {
    const led = ledTo("other")
    const { place } = led.strayBob
    const two = {
      ...led,
      players: [...led.players, { id: "ben", place: beside(place) }],
    }
    const taken = step(two, { ben: PRESS })
    expect(taken.strayBob!.by).toBe("ben")
  })

  it("is over once they are in bed", () => {
    const led = ledTo("other")
    const inBed = {
      ...led,
      players: led.players.map((each) => ({ ...each, inBed: 1 })),
    }
    expect(step(inBed).strayBob!.by).toBeUndefined()
  })
})

describe("knocking with him", () => {
  it("is what a tap at a door does with him beside, once for each", () => {
    const led = ledTo("other")
    const { other } = roomsOf(led)
    expect(knockTapOf(world, led, led.players[0], CONFIG)).toEqual({
      ...{ kind: "knockForBob", room: other },
    })
    const after = knocked(step(led, TAP))
    expect(after.strayBob).toMatchObject({ does: "follows", by: "ann" })
    expect(after.strayBob!.tried).toEqual([other])
    expect(asleepIn(after, other).woken).toBe(1)
    expect(knockTapOf(world, after, after.players[0], CONFIG)).toBeNull()
  })

  it("at her door has her claim him, and he is gone", () => {
    const led = ledTo("wife")
    const { wife } = roomsOf(led)
    const found = knocked(step(led, TAP))
    expect(found.strayBob!.does).toBe("goesIn")
    expect(asleepIn(found, wife)).toMatchObject({
      ...{ bob: "back", says: { line: "isHerBob" } },
    })
    const over = playUntil(
      found,
      ({ strayBob: bob }) => bob === undefined,
      {},
      400,
    )
    expect(over.bobWrites).toBeGreaterThan(minutesOf(over))
    expect(stateOf(over, world)).toEqual(over)
  })

  it("counts for what she thinks of the inn, one way or the other", () => {
    const { wife } = roomsOf(withBob())
    const guest = asleepIn(withBob(), wife)
    const back = { ...guest, bob: "back" } as const
    const lost = { ...guest, bob: "lost" } as const
    const [none, up, down] = [guest, back, lost].map((each) =>
      happinessOf(each, CONFIG),
    )
    expect(up).toBeGreaterThan(down)
    expect(none).toBeGreaterThan(down)
    expect(reasonsOf(back, CONFIG)).toContain("bobBack")
    expect(reasonsOf(lost, CONFIG)).toContain("bobLost")
  })
})

describe("who has lost him", () => {
  it("rings the desk, and says which room she has", () => {
    const start = withBob()
    const due = { ...start, strayBob: { ...start.strayBob!, ringsAt: 0 } }
    const rings = step(due)
    expect(rings.phone.rings?.by).toBe(JANE)
    expect(stateOf(rings, world)).toEqual(rings)
    const { behind } = world.counter!
    const phone = world.phone!
    const answered = playUntil(
      placed(rings, {
        x: phone.x + phone.width / 2,
        y: behind.y + behind.height - CONFIG.playerHalfSize - 1,
      }),
      ({ players }) => players[0].talk !== undefined,
      TAP,
      5,
    )
    expect(answered.players[0].talk).toMatchObject({
      ...{ guest: JANE, line: "lostBob" },
    })
    const heard = playUntil(
      answered,
      ({ strayBob: bob }) => bob!.ringsAt === undefined,
    )
    expect(stateOf(heard, world)).toEqual(heard)
  })
})

describe("the morning after", () => {
  const morning = (bob: Partial<Bob>) => {
    const start = withBob(bob)
    return at(start, (CONFIG.troubles.fromDay + 1) * DAY + rules.leavesAt)
  }

  it("has him get up from the floor and leave, and she minds it", () => {
    const { wife, other } = roomsOf(withBob())
    const lay = morning({
      does: "lies",
      place: inFrontOf(other),
      to: undefined,
    })
    const { to: _, ringsAt: __, ...bob } = lay.strayBob!
    void [_, __]
    const leaves = step({ ...lay, strayBob: bob })
    expect(leaves.strayBob!.does).toBe("leaves")
    expect(asleepIn(leaves, wife).bob).toBe("lost")
    const gone = playUntil(leaves, (state) => state.strayBob === undefined)
    expect(gone.bobWrites).toBeDefined()
    expect(stateOf(gone, world)).toEqual(gone)
  })

  it("shows what he wrote for a while", () => {
    const now = (CONFIG.troubles.fromDay + 1) * DAY + 9 * HOUR
    const state = { ...at(lateEvening(), now), bobWrites: now - 1 }
    expect(step(state).bobWrites).toBe(now - 1)
    const over = { ...state, bobWrites: now - rules.readFor - 1 }
    expect(step(over).bobWrites).toBeUndefined()
  })
})

describe("a save with him", () => {
  it.each([
    ["on his way", withBob()],
    ["led", ledTo("other")],
    ["written", { ...lateEvening(), bobWrites: 5000 }],
  ])("has it as it is: %s", (_, state) => {
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })

  it("is refused with what can't be", () => {
    const refused = (bob: Partial<Bob>) =>
      expect(stateOf(withBob(bob), world)).toBeNull()
    refused({ does: "follows" })
    refused({ by: "nobody", does: "follows" })
    refused({ by: "ann" })
    refused({ to: "attic" })
    refused({ does: "knocks", to: undefined })
  })
})
