import { describe, expect, it } from "vitest"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { bringBackGoose, isLooseGoose } from "@/src/sim/goose"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { comeBack, honksOutside } from "@/src/sim/gooseReturns"
import { withAsked } from "@/src/sim/troubles"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, NO_TROUBLE } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const SUNDAY = 2
const NOON = SUNDAY * DAY + 12 * HOUR
/** Nothing else comes that day. */
const DRAWN = { random: 0, day: SUNDAY, due: [], seen: [] }
const SECOND = CONFIG.stepsPerSecond
const FRONT_DOOR = frontDoorOf(world)!.id
const INSIDE = insideFrontDoor(world)!

const night = fridayNight(world, { players: ["ann", "bob"] })
/** An inn without guests on a later day, long after the goose of the first. */
const quiet = (changes: Partial<GameState> = {}): GameState => ({
  ...{ ...at(night, NOON), ...NO_TROUBLE, guests: [], goose: "gone" },
  keys: Object.fromEntries(Object.keys(night.keys).map((id) => [id, "rack"])),
  players: night.players.map((player) => ({ ...player, place: world.desk })),
  ...changes,
})
const step = (state: GameState) => frozenTick(world, state, {})
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  seconds = 60,
) => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > seconds * SECOND) throw new Error("It never is so")
    state = step(state)
  }
  return state
}
const isBitten = ({ players, guests }: GameState) =>
  [...players, ...guests].some(({ bitten }) => bitten)
const placed = (
  state: GameState,
  places: readonly Player["place"][],
): GameState["players"] =>
  state.players.map((player, i) => ({ ...player, place: places[i] }))
/** A guest who has a room, and is on a walk through the inn. */
const walker = (change: Partial<Guest> = {}): Guest => {
  const { doing: _, ...guest } = outOfBed(night.guests[0])
  void _
  const up = { ...guest, ...awakeSince(NOON - HOUR), checksOut: SUNDAY + 1 }
  return { ...up, plan: "comeBack", place: INSIDE, ...change }
}
const withGuests = (...guests: readonly Guest[]): Partial<GameState> => ({
  guests,
  keys: Object.fromEntries(
    Object.keys(night.keys).map((room) => {
      const guest = guests.find((each) => each.room === room)
      return [room, guest ? { kind: "guest", id: guest.id } : "rack"]
    }),
  ),
})

describe("the goose that comes back", () => {
  it("storms in by the front door once more, but not while it is about", () => {
    const back = bringBackGoose(world, quiet(), CONFIG)
    expect(isLooseGoose(back.goose)).toBe(true)
    expect(back.doors[FRONT_DOOR]).toBe(true)
    expect(bringBackGoose(world, back, CONFIG)).toBe(back)
    const evening = at(quiet(), SUNDAY * DAY + CONFIG.goose.leavesAt)
    expect(bringBackGoose(world, evening, CONFIG)).toBe(evening)
  })

  it("remembers whom it bit last, also once it is gone", () => {
    const bitten = until(bringBackGoose(world, quiet(), CONFIG), isBitten)
    const { id } = bitten.players.find(({ bitten }) => bitten)!
    expect(bitten.grudge).toEqual({ kind: "player", id })
    const gone: GameState = {
      ...{ ...bitten, goose: "gone" },
      arrivals: { day: SUNDAY, came: 0, due: [] },
      troubles: DRAWN,
    }
    expect(step(gone).grudge).toEqual(bitten.grudge)
    expect(stateOf(gone, world)).toBe(gone)
    const other = id === "ann" ? "bob" : "ann"
    expect(swapPlayers(gone).grudge).toEqual({ kind: "player", id: other })
    const wrong = { ...gone, grudge: { kind: "goose", id } }
    expect(stateOf(wrong, world)).toBeNull()
  })

  it("goes for them first, past who is nearer and through shut doors", () => {
    const [room, { guestDestination }] = Object.entries(world.guestRooms)[0]
    const start = quiet({ grudge: { kind: "player", id: "bob" } })
    const players = placed(start, [
      { x: INSIDE.x, y: INSIDE.y + 6 * CONFIG.unitsPerTile },
      guestDestination,
    ])
    const back = bringBackGoose(world, { ...start, players }, CONFIG)
    const door = doorOf(world, room)!.id
    expect(back.doors[door]).toBe(false)
    const hunts = until(
      back,
      ({ goose }) => isLooseGoose(goose) && goose.after !== undefined,
    )
    expect(hunts.goose).toMatchObject({ after: { kind: "player", id: "bob" } })
    expect(until(hunts, ({ doors }) => doors[door]).doors[door]).toBe(true)
  })

  it("goes for a guest whom it bit last too, but for no other whom it has", () => {
    const [one, other] = [
      walker({ gooseBit: "first" }),
      walker({ ...{ id: "other", look: 7, room: null }, gooseBit: "later" }),
    ]
    const start = quiet({
      ...withGuests({ ...other, plan: "wait", place: world.desk }, one),
      grudge: { kind: "guest", id: one.id },
      players: quiet().players.map((player) => ({ ...player, away: true })),
    })
    const bitten = until(bringBackGoose(world, start, CONFIG), isBitten)
    const found = (id: string) => bitten.guests.find((each) => each.id === id)!
    expect(found(other.id).bitten).toBeUndefined()
    // It has cost them what it does already.
    expect(found(one.id)).toMatchObject({ gooseBit: "first", bitten: {} })
  })

  it("costs its first guest of that day a star, whoever paid for one before", () => {
    const paid = (minutes: number) => ({
      ...{ guest: "long-gone", room: "room-1", amount: 1, fullPrice: 1 },
      ...{
        stars: 1,
        reasons: ["gooseBit" as const],
        paidAt: at(quiet(), minutes).step,
      },
    })
    const bittenAfter = (paidAt: number) => {
      const start = quiet({
        ...withGuests(walker()),
        players: quiet().players.map((player) => ({ ...player, away: true })),
        payments: [paid(paidAt)],
      })
      const back = bringBackGoose(world, start, CONFIG)
      return until(back, isBitten).guests[0].gooseBit
    }
    expect(bittenAfter(NOON - DAY)).toBe("first")
    expect(bittenAfter(NOON - 1)).toBe("later")
  })

  it("is known to whom it has come back for, and they say so", () => {
    const start = quiet({ grudge: { kind: "player", id: "bob" } })
    const [ann, bob] = comeBack(world, start, CONFIG).players
    expect(ann.said).toBeUndefined()
    expect(bob.said).toEqual({ choice: "itsHerAgain", since: start.step })
    const guest = walker({ gooseBit: "first" })
    const other = walker({
      ...{ id: "other", look: 7, room: null, plan: "wait" },
      place: { x: INSIDE.x, y: INSIDE.y + 1 },
    })
    const known = comeBack(
      world,
      quiet({
        ...withGuests(other, { ...guest, place: world.desk }),
        grudge: { kind: "guest", id: guest.id },
      }),
      CONFIG,
    )
    const shouts = until(known, ({ guests }) => guests.some(({ says }) => says))
    const lines = shouts.guests.map(({ id, says }) => [id, says?.line])
    expect(lines).toContainEqual([guest.id, "knowsMyWalk"])
    expect(lines).toContainEqual(["other", undefined])
  })

  it("goes for anybody if they aren't there", () => {
    const start = quiet({ grudge: { kind: "guest", id: "long-gone" } })
    const bitten = until(bringBackGoose(world, start, CONFIG), isBitten)
    expect(bitten.grudge!.kind).toBe("player")
  })
})

describe("a day on which it is out there", () => {
  const { goose: rules } = CONFIG.troubles
  const HOUR_OPEN = stepsIn(rules.comesAfter, CONFIG)
  const waiting = (
    isOpen: boolean,
    changes: Partial<GameState> = {},
  ): GameState => {
    const start = quiet(changes)
    return {
      ...start,
      doors: { ...start.doors, [FRONT_DOOR]: isOpen },
      arrivals: { day: SUNDAY, came: 0, due: [] },
      ...{ gooseReturns: {}, troubles: DRAWN },
    }
  }
  const played = (start: GameState, steps: number) => {
    let state = start
    for (let i = 0; i < steps; i += 1) state = step(state)
    return state
  }
  const shut = (state: GameState): GameState => ({
    ...state,
    doors: { ...state.doors, [FRONT_DOOR]: false },
  })

  it("has it come once the front door has stood open for an hour", () => {
    const before = played(waiting(true), HOUR_OPEN - 2)
    expect(before.goose).toBe("gone")
    expect(stateOf(before, world)).toBe(before)
    const after = played(before, 4)
    expect(isLooseGoose(after.goose)).toBe(true)
    // It is over with that for the day.
    const { gooseReturns } = after
    expect(gooseReturns).toEqual({ inSince: expect.any(Number) as number })
    expect(gooseReturns!.inSince).toBeGreaterThan(before.step)
    expect(stateOf(after, world)).toBe(after)
    const over = { ...after, goose: "gone" } as const
    const evening = played(over, HOUR_OPEN + 5)
    expect(evening).toMatchObject({ goose: "gone", gooseReturns: null })
  })

  it("has had enough some hours after it has come in, if nobody manages", () => {
    const start = waiting(true)
    const inSince = start.step - stepsIn(rules.stays, CONFIG)
    const about = (since: number): GameState => ({
      ...start,
      goose: { place: INSIDE, does: "stalks", since },
      gooseReturns: { inSince: since },
    })
    expect(played(about(inSince + 20), 2).goose).toMatchObject({
      does: expect.not.stringMatching("struts") as unknown,
    })
    const struts = played(about(inSince), 2)
    expect(struts.goose).toMatchObject({ does: "struts" })
    expect(until(struts, ({ goose }) => goose === "gone").goose).toBe("gone")
  })

  it("has it stay away for as long as somebody shuts that in time", () => {
    const nearly = played(waiting(true), HOUR_OPEN - 5)
    const closed = step(shut(nearly))
    const again = {
      ...closed,
      doors: { ...closed.doors, [FRONT_DOOR]: true },
    }
    expect(played(again, HOUR_OPEN - 5).goose).toBe("gone")
    expect(played(waiting(false), HOUR_OPEN + 5).goose).toBe("gone")
  })

  it("counts from when it is there, and not in the evening any more", () => {
    // The door is open for half an hour before that.
    const asked = withAsked(night, "goose-returns", SUNDAY, CONFIG)
    const from = asked.troubles.due[0].at
    const later = {
      ...at(waiting(true), from - rules.comesAfter / 2),
      ...{ gooseReturns: null, troubles: asked.troubles },
    }
    const nearly = played(later, HOUR_OPEN + 5)
    expect(nearly.goose).toBe("gone")
    expect(isLooseGoose(played(nearly, HOUR_OPEN / 2).goose)).toBe(true)
    const { leavesAt } = CONFIG.goose
    const evening = at(waiting(true), SUNDAY * DAY + leavesAt - HOUR / 2)
    const over = played(evening, 2 * HOUR_OPEN)
    expect(over).toMatchObject({ goose: "gone", gooseReturns: null })
  })

  it("has guests leave the front door open behind them, which they shut else", () => {
    const goes = withGuests(walker({ plan: "goOut" }))
    const isOut = ({ guests: [guest] }: GameState) => guest.plan === "out"
    const out = until(waiting(false, goes), isOut)
    expect(played(out, SECOND).doors[FRONT_DOOR]).toBe(true)
    const calm = { ...waiting(false, goes), gooseReturns: null }
    expect(played(until(calm, isOut), SECOND).doors[FRONT_DOOR]).toBe(false)
  })

  it("has the nearest player hear it in time to shut the door, once each time", () => {
    const start = waiting(true)
    const warned = until(start, ({ players }) =>
      players.some(({ said }) => said?.choice === "wasThatAHonk"),
    )
    const left = HOUR_OPEN - (warned.step - start.step)
    // Enough to come from the other end of the inn
    expect(left).toBeGreaterThan(15 * SECOND)
    expect(warned.players.filter(({ said }) => said)).toHaveLength(1)
    const since = warned.players.find(({ said }) => said)!.said!.since
    const later = played(warned, left - 10)
    expect(later.players.some(({ said }) => said && said.since > since)).toBe(
      false,
    )
  })

  it("honks out there every few seconds while the door is open", () => {
    const start = step(waiting(true))
    const honks = [start]
    for (let i = 0; i < HOUR_OPEN - 5; i += 1) honks.push(step(honks.at(-1)!))
    const counts = honks.map((state) => honksOutside(state, CONFIG))
    expect(counts[0]).toBe(1)
    expect(counts.at(-1)).toBeGreaterThan(3)
    expect(honksOutside(step(shut(honks[5])), CONFIG)).toBe(0)
    expect(honksOutside(quiet(), CONFIG)).toBe(0)
  })

  it("must have been seen in or out by now, and not both", () => {
    const state = played(waiting(true), 5)
    expect(state.gooseReturns!.openSince).toBeLessThan(state.step)
    expect(stateOf(state, world)).toBe(state)
    for (const gooseReturns of [
      { openSince: state.step + 1 },
      { inSince: state.step + 1 },
      { openSince: 1, inSince: 1 },
    ])
      expect(stateOf({ ...state, gooseReturns }, world)).toBeNull()
  })

  it("goes by itself in a game begun to try it out, up to an open front door", () => {
    const players = ["ann"]
    const event = "goose-returns"
    const start = laterDay(world, { seed: 1, players, event })
    expect(start.grudge).toEqual({ kind: "player", id: "ann" })
    expect(start.gooseReturns).toBeNull()
    const open = until(
      start,
      ({ gooseReturns }) => gooseReturns?.openSince !== undefined,
      6 * 60,
    )
    expect(open.doors[FRONT_DOOR]).toBe(true)
    expect(stateOf(open, world)).toBe(open)
  })
})
