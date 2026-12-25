import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { floorOf, reachedFrom, wayTo } from "@/src/sim/scurrying"
import { createGame, type GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { gameWithToddler } from "@/src/sim/onDemand"
import { sendToddler } from "@/src/sim/toddler"
import { stepTroubles } from "@/src/sim/troubles"
import { distance, isInStreet, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { awakeSince, onlyResting, outOfBed } from "./tired"

const { toddler: set, troubles: rules, unitsPerTile: TILE } = CONFIG
const DAY_OF_IT = rules.fromDay
const toddlerAt = DAY_OF_IT * DAY + rules.toddler.comes.from
const HOME = "room-2"
const DOOR = world.rooms[HOME].doors.find(({ to }) => to.room === "hallway")!.id
const FRONT = world.guestRooms[HOME].hallwayEntrance
const LOBBY = roomAt(world, world.desk)
const HALL_DOOR = world.rooms.hallway.doors.find(
  ({ to }) => to.room === LOBBY,
)!.id
const ALL_OPEN = Object.fromEntries(
  Object.values(world.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true]),
  ),
)

/** An evening on which one guest is there, awake in their room. */
const evening = (
  change: Partial<GameState> = {},
  { players = ["ann"] } = {},
): GameState => {
  const night = at(fridayNight(world, { players }), toddlerAt - 1)
  const guest = night.guests.find(({ room }) => room === HOME)!
  const awake = {
    ...awakeSince(toddlerAt - 2 * HOUR),
    doing: "reading",
  } as const
  const { desk: far } = world
  return {
    ...night,
    guests: [
      {
        ...{ ...onlyResting(outOfBed(guest)), ...awake },
        checksOut: DAY_OF_IT + 2,
      },
    ],
    keys: Object.fromEntries(
      Object.entries(night.keys).map(([room, holder]) => [
        room,
        room === HOME ? holder : "rack",
      ]),
    ),
    players: night.players.map((player) => ({ ...player, place: far })),
    troubles: { random: 1, day: DAY_OF_IT, toddlerAt },
    ...change,
  }
}
const loose = (
  change: Partial<GameState> = {},
  options?: Parameters<typeof evening>[1],
) => {
  const state = sendToddler(world, evening(change, options), CONFIG)
  if (!state.toddler) throw new Error("Nobody ran off")
  return state
}
/** Every state for so many steps, or until the toddler is in bed. */
const play = (
  start: GameState,
  steps: number,
  inputs: (state: GameState) => Inputs = () => ({}),
) => {
  const states = [start]
  for (let i = 0; i < steps && states.at(-1)!.toddler; i += 1)
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  return states
}
const ALL_OF_IT = stepsIn(set.lasts, CONFIG) + 60 * CONFIG.stepsPerSecond

/** Runs to a place, by the way that is open. */
const runTo = ({ doors }: GameState, from: Place, to: Place) => {
  const floor = floorOf(world, CONFIG)
  const end = floor.cellAt(to)
  const way = reachedFrom(
    ...([floor, doors, floor.cellAt(from), [], 0, Infinity] as const),
  ).find(({ cell }) => cell === end)
  const next = (way && wayTo(floor, way)[0]) ?? to
  const sign = (by: number) => (Math.abs(by) < 400 ? 0 : Math.sign(by))
  return {
    ...NO_INPUT,
    moveX: sign(next.x - from.x) as -1 | 0 | 1,
    moveY: sign(next.y - from.y) as -1 | 0 | 1,
    runs: true as const,
  }
}
/** Somebody who runs after the toddler, takes them by the hand, and leads them home. */
const chase = (state: GameState): Inputs => {
  const [ann] = state.players
  const { toddler } = state
  if (!toddler) return {}
  if (toddler.does === "held") return { ann: runTo(state, ann.place, FRONT) }
  const { tap } = interactionsOf(world, state, ann, CONFIG)
  if (tap?.kind === "catch")
    return { ann: { ...NO_INPUT, interactPressed: true, interactHeld: true } }
  return { ann: runTo(state, ann.place, toddler.place) }
}
const reasonsIn = ({ guests }: GameState) => reasonsOf(guests[0], CONFIG)

describe("a toddler on the run from bedtime", () => {
  it("is to come on some dry evenings of later days, about as often as it says", () => {
    let state = createGame(world, { seed: 1, players: ["ann"] })
    const all = Array.from({ length: 300 }, (_, i) => {
      const morning = at(state, (i + rules.fromDay) * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
    const some = all.filter((each) => each.toddlerAt !== undefined)
    const share = (100 * some.length) / all.length
    expect(share).toBeGreaterThan(rules.toddler.percent * 0.6)
    expect(share).toBeLessThan(rules.toddler.percent * 1.4)
    for (const { day, rain, mouseAt, toddlerAt: comes } of some) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(comes! - day * DAY).toBeGreaterThanOrEqual(
        rules.toddler.comes.from,
      )
      expect(comes! - day * DAY).toBeLessThan(rules.toddler.comes.to)
    }
  })

  it("bursts out of the room of a guest who is up, who shouts after them, once", () => {
    let state = evening()
    for (let i = 0; !state.toddler; i += 1) {
      if (i > stepsIn(3, CONFIG)) throw new Error("Nobody ran off")
      state = tick(world, state, {})
    }
    expect(minutesOf(state)).toBeGreaterThanOrEqual(toddlerAt)
    expect(state.toddler.home).toBe(HOME)
    expect(state.doors[DOOR]).toBe(true)
    expect(state.guests[0].says?.line).toBe("toddlerRanOff")
    expect(state.troubles.toddlerAt).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("waits for somebody to be up, but not for long", () => {
    const due = at(evening(), toddlerAt + 1)
    const nobody = { ...due, guests: [], keys: { ...due.keys, [HOME]: "rack" } }
    const waits = tick(world, nobody as GameState, {})
    expect(waits.toddler).toBeUndefined()
    expect(waits.troubles.toddlerAt).toBe(toddlerAt)
    expect(tick(world, due, {}).toddler).toBeDefined()
    const late = at(evening(), toddlerAt + rules.toddler.waits + 1)
    expect(tick(world, late, {}).toddler).toBeUndefined()
  })

  it("runs about in the inn, never out on the street, and leaves a few muddy prints", () => {
    const states = play(loose({ doors: ALL_OPEN }), ALL_OF_IT, (state) => ({
      ann: runTo(state, state.players[0].place, state.toddler!.place),
    }))
    const places = states.flatMap(({ toddler }) => toddler?.place ?? [])
    expect(places.some((place) => isInStreet(world, place))).toBe(false)
    const { mud } = states.at(-1)!
    expect(mud.length).toBeGreaterThan(1)
    expect(mud.length).toBeLessThanOrEqual(set.prints)
    expect(stateOf(states.at(-1), world)).toBe(states.at(-1))
  })

  it("is kept in the hallway by a shut door", () => {
    const start = loose()
    expect(start.doors[HALL_DOOR]).toBe(false)
    const rooms = play(start, stepsIn(set.lasts / 2, CONFIG)).flatMap(
      ({ toddler }) => (toddler ? [roomAt(world, toddler.place)] : []),
    )
    expect(new Set(rooms)).toEqual(new Set([HOME, "hallway"]))
  })

  it.each([1, 2, 3, 4])(
    "can be caught by one player alone, and led home by the hand: %d",
    (random) => {
      const place = { ...FRONT, x: FRONT.x + 8 * TILE }
      const start = loose()
      const states = play(
        {
          ...start,
          toddler: { ...start.toddler!, random },
          players: [{ ...start.players[0], place }],
        },
        ALL_OF_IT,
        chase,
      )
      const last = states.at(-1)!
      expect(states.some(({ toddler }) => toddler?.does === "held")).toBe(true)
      expect(last.toddler).toBeUndefined()
      expect(last.doors[DOOR]).toBe(false)
      expect(last.guests[0].says?.line).toBe("toddlerIsBack")
      expect(reasonsIn(last)).toContain("toddlerBack")
      expect(reasonsIn(last)).not.toContain("disturbed")
      expect(stateOf(last, world)).toBe(last)
    },
  )

  it("goes home worn out by themselves if nobody brings them, which their guest minds", () => {
    const last = play(loose(), ALL_OF_IT).at(-1)!
    expect(last.toddler).toBeUndefined()
    expect(last.doors[DOOR]).toBe(false)
    expect(reasonsIn(last)).toContain("toddlerLate")
  })

  it("shuts the door behind them that a player had left open", () => {
    const start = loose()
    const left = {
      ...{ ...start, step: start.step + stepsIn(set.lasts, CONFIG) },
      guests: start.guests.map((guest) => ({ ...guest, doorLeft: start.step })),
    }
    expect(stateOf(left, world)).toBe(left)
    const last = play(left, ALL_OF_IT).at(-1)!
    expect(last.doors[DOOR]).toBe(false)
    expect(last.guests[0].doorLeft).toBeUndefined()
    expect(stateOf(last, world)).toBe(last)
  })

  it("lets go of who leaves, and runs on", () => {
    const start = loose()
    const [ann] = start.players
    const held: GameState = {
      ...start,
      players: [{ ...ann, place: FRONT }],
      toddler: {
        ...{ home: "room-3", place: FRONT, random: 1, rests: 0 },
        ...{ since: start.step, does: "held", by: "ann", prints: 0, far: 0 },
      },
    }
    const isHeld = (place: Place, inputs: Inputs = {}) =>
      tick(world, { ...held, players: [{ ...ann, place }] }, inputs).toddler
        ?.does === "held"
    expect(isHeld(FRONT)).toBe(true)
    expect(isHeld(FRONT, { ann: { ...NO_INPUT, away: "briefly" } })).toBe(false)
    expect(isHeld(world.desk)).toBe(false)
  })

  it("is in bed by the time that everybody has gone to sleep", () => {
    const start = loose()
    const [ann] = start.players
    const asleep = { ...start, players: [{ ...ann, inBed: DAY_OF_IT }] }
    const next = tick(world, asleep, {})
    expect(next.toddler).toBeUndefined()
  })

  it("is kept by a save, with whoever holds their hand", () => {
    const start = loose({}, { players: ["p1", "p2"] })
    const toddler = { ...start.toddler!, does: "held", by: "p1" } as const
    const held = { ...start, toddler }
    expect(stateOf(held, world)).toBe(held)
    expect(readSave(writeSave(held), { world })).toMatchObject({
      ...{ ok: true, state: { toddler } },
    })
    expect(swapPlayers(held).toddler?.by).toBe("p2")
    const { by: _, ...nobodys } = toddler
    void _
    for (const wrong of [
      nobodys,
      { ...toddler, by: "zoe" },
      { ...toddler, does: "runs" },
      { ...toddler, home: "lobby" },
      { ...toddler, since: held.step + 1 },
      { ...toddler, place: world.wayOut! },
    ])
      expect(stateOf({ ...held, toddler: wrong }, world)).toBeNull()
  })

  it("is only near enough to catch within reach", () => {
    const state = loose()
    const [ann] = state.players
    const { place } = state.toddler!
    const tapAt = (from: Place) =>
      interactionsOf(world, state, { ...ann, place: from }, CONFIG).tap?.kind
    expect(tapAt(place)).toBe("catch")
    expect(distance(world.desk, place)).toBeGreaterThan(set.catchTiles * TILE)
    expect(tapAt(world.desk)).not.toBe("catch")
  })

  it("can be had on demand from the first step of a new game, to look at", () => {
    const start = gameWithToddler(world, { seed: 5, players: ["ann"] })
    expect(start.toddler).toBeDefined()
    expect(stateOf(start, world)).toBe(start)
    expect(play(start, ALL_OF_IT).at(-1)!.toddler).toBeUndefined()
  })
})
