import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innPlan } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { isWithin } from "@/src/sim/reach"
import { buildWorld, roomAt } from "@/src/sim/world"

const SLEEPERS: Readonly<Record<string, number>> = { "room-1": 1, "room-3": 2 }

/** The inn with people asleep in some of its rooms, and in no others. */
const world = buildWorld({
  ...innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(innPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: SLEEPERS[name] ?? 0 },
    ]),
  ),
})
const game = createGame(world, { seed: 1, players: ["ann"] })
const isAsleep = ({ plan }: Guest) => plan === "sleep"
const sleepers = game.guests.filter(isAsleep)
const bedOf = (room: string) =>
  world.rooms[room].fixtures.find(({ type }) => type === "bed")!

/** Ann right by the bed of room 3, with more changed. */
const byBed = (change: Partial<GameState> = {}): GameState => {
  const { x, y, height } = bedOf("room-3")
  const place = { x: x - CONFIG.playerHalfSize, y: y + height / 2 }
  return { ...game, players: [{ id: "ann", place }], ...change }
}

describe("guests who are asleep as a game starts", () => {
  it("are each in a spot of their own in the bed of their room", () => {
    expect(sleepers.map(({ room }) => room).toSorted()).toEqual([
      ...["room-1", "room-3", "room-3"],
    ])
    for (const { room, place } of sleepers) {
      expect(roomAt(world, place)).toBe(room)
      expect(isWithin(place, bedOf(room!))).toBe(true)
    }
    const spots = sleepers.map(({ place: { x, y } }) => `${x}, ${y}`)
    expect(new Set(spots).size).toBe(sleepers.length)
    expect(new Set(game.guests.map(({ id }) => id)).size).toBe(4)
  })

  it("have the key of their room, and nobody has the others", () => {
    for (const [room, holder] of Object.entries(game.keys)) {
      const [first] = sleepers.filter((each) => each.room === room)
      expect(holder).toEqual(first ? { kind: "guest", id: first.id } : "rack")
    }
  })

  it("sleep on, whoever comes in", () => {
    let state = byBed()
    const walk = { ann: { ...NO_INPUT, moveY: 1 } } as const
    for (let i = 0; i < 40; i += 1) state = tick(world, state, walk)
    expect(state.guests.filter(isAsleep)).toEqual(sleepers)
  })

  it("can't be talked to", () => {
    const state = byBed()
    expect(interactionsOf(world, state, state.players[0], CONFIG).tap).toBe(
      null,
    )
  })

  it("make a state that others take, and that is saved as it is", () => {
    expect(stateOf(game, world)).toBe(game)
    const read = readSave(writeSave(game), { world })
    expect(read.ok && read.state).toEqual(game)
  })

  it("don't keep the report from coming, which isn't of their stay", () => {
    const quiet = { ...game, guests: sleepers }
    for (const sleeper of sleepers) expect(stayOf(sleeper)).toBeNull()
    let state: GameState = quiet
    for (let i = 0; i < CONFIG.reportSteps; i += 1)
      state = tick(world, state, {})
    expect(state.report).toMatchObject({ stay: null })
  })

  it("don't stand in for the guest at the desk in the report", () => {
    const [walkIn] = game.guests.filter((guest) => !isAsleep(guest))
    const { guestDestination: place } = world.guestRooms["room-5"]
    const settled = { ...walkIn, plan: "stay", room: "room-5", place } as const
    let state: GameState = {
      ...game,
      guests: [...sleepers, { ...settled, waited: 0 }],
    }
    for (let i = 0; i < CONFIG.reportSteps; i += 1)
      state = tick(world, state, {})
    expect(state.report).toMatchObject({ stay: { stars: CONFIG.stars.ready } })
  })
})

describe("offering a room to a guest", () => {
  const { place, id } = game.guests.find(({ plan }) => plan === "wait")!
  /** What Ann can answer once the guest has asked, with these others there. */
  const choicesWith = (others: readonly Guest[]) => {
    const talk = { guest: id, line: "needsRoom", since: 0 } as const
    const state = {
      ...game,
      step: 1000,
      players: [{ id: "ann", place, talk }],
      guests: [...game.guests.filter((guest) => !isAsleep(guest)), ...others],
    }
    return toldTo(world, state, "ann")!.choices
  }

  it("leaves out the master bedroom while somebody has it", () => {
    expect(choicesWith([])).toContain("offerMaster")
    expect(choicesWith([])).toContain("letThemChoose")
    expect(choicesWith(sleepers)).not.toContain("offerMaster")
    expect(choicesWith(sleepers)).not.toContain("letThemChoose")
    expect(choicesWith(sleepers)).toContain("noRoomTonight")
  })
})
