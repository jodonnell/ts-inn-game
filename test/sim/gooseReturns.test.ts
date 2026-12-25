import { describe, expect, it } from "vitest"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { bringBackGoose, isLooseGoose } from "@/src/sim/goose"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, NO_TROUBLE } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const SUNDAY = 2
const NOON = SUNDAY * DAY + 12 * HOUR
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
      troubles: { random: 0, day: SUNDAY },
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

  it("goes for anybody if they aren't there", () => {
    const start = quiet({ grudge: { kind: "guest", id: "long-gone" } })
    const bitten = until(bringBackGoose(world, start, CONFIG), isBitten)
    expect(bitten.grudge!.kind).toBe("player")
  })
})
