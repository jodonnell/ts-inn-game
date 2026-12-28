import { describe, expect, it } from "vitest"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place, type Sleeper } from "@/src/sim/world"
import { calmPlan } from "../calmInn"
import { heardAt } from "@/src/sim/hearing"
import { buildWorld } from "@/src/sim/buildWorld"
import { PRESS } from "./states"
import { busyMorning } from "./busyMorning"

const [ONE, TWO, WALK_IN] = ["room-1", "room-3", "room-5"]
const someone: Sleeper = { personality: "ordinary", cameOn: -1, checksOut: 1 }
const SLEEPERS: Readonly<Record<string, readonly Sleeper[]>> = {
  [ONE]: [someone],
  [TWO]: [someone, someone],
}
/** The inn with one asleep in a room, and two in one bed in another. */
const world = buildWorld({
  ...calmPlan,
  guestRooms: Object.fromEntries(
    Object.entries(calmPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: SLEEPERS[name] ?? [] },
    ]),
  ),
})
const morning = busyMorning(world, { seed: 1, players: ["ann", "bob"] })
/** With hours of sleep to come for each of them. */
const game: GameState = {
  ...morning,
  guests: morning.guests.map((guest) => ({
    ...guest,
    tired: { ...guest.tired, level: Math.max(guest.tired.level, 50_000) },
  })),
}
const FAR = world.guestRooms[WALK_IN].interiorEntrance

/** In which noise always wakes people, or only one kind of it does. */
const withNoise = (noise: Partial<Config["noise"]>): Config => ({
  ...CONFIG,
  noise: { door: 0, runStep: 0, ...noise },
})
const DOORS = withNoise({ door: 100 })
const RUNNING = withNoise({ runStep: 100 })
const SILENT = withNoise({})

const doorIdOf = (room: string, to = "hallway") =>
  world.rooms[room].doors.find((door) => door.to.room === to)!.id

/** Ann and Bob at these places, with these doors open. */
const at = (
  ann: Place,
  bob: Place = FAR,
  open: readonly string[] = [],
): GameState => ({
  ...game,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
  doors: {
    ...game.doors,
    ...Object.fromEntries(open.map((id) => [id, true])),
  },
})
const run = (
  state: GameState,
  steps: number,
  config: Config,
  inputs: Inputs = {},
) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(world, now, inputs, config)
  return now
}
/** A press of E and letting go. */
const press = (state: GameState, id: string, config: Config) =>
  run(tick(world, state, { [id]: PRESS }, config), 1, config)

const inRoom = ({ guests }: GameState, room: string) =>
  guests.filter((guest) => guest.room === room)
const areAsleep = (state: GameState, room: string) =>
  inRoom(state, room).map(isAsleep)
const outside = (room: string) => world.guestRooms[room].hallwayEntrance
const inside = (room: string) => world.guestRooms[room].interiorEntrance

/** Both of a room woken by Ann, who opened its door from the hallway. */
const woken = press(at(outside(TWO)), "ann", DOORS)
const BACK_TO_SLEEP = stepsIn(CONFIG.backToSleepMinutes, CONFIG)

describe("a door that a player opens or shuts", () => {
  it("wakes everyone who sleeps behind it, and nobody else", () => {
    expect(woken.doors[doorIdOf(TWO)]).toBe(true)
    expect(areAsleep(woken, TWO)).toEqual([false, false])
    expect(areAsleep(woken, ONE)).toEqual([true])
  })

  it("wakes them as it is shut too", () => {
    const state = at(outside(TWO), FAR, [doorIdOf(TWO)])
    const shut = press(state, "ann", DOORS)
    expect(shut.doors[doorIdOf(TWO)]).toBe(false)
    expect(areAsleep(shut, TWO)).toEqual([false, false])
  })

  it("can be that of their bathroom", () => {
    const { bathroom } = world.guestRooms[ONE]
    const { to } = world.rooms[bathroom!].doors.find(
      (door) => door.to.room === ONE,
    )!
    const spot = world.rooms[to.room].markers[to.marker]
    const state = press(at(spot), "ann", DOORS)
    expect(state.doors[doorIdOf(ONE, bathroom)]).toBe(true)
    expect(areAsleep(state, ONE)).toEqual([false])
  })

  it("wakes those of two rooms, each by the one at their door", () => {
    let state = at(outside(ONE), outside(TWO))
    state = tick(world, state, { ann: PRESS, bob: PRESS }, DOORS)
    state = run(state, 1, DOORS)
    expect(areAsleep(state, ONE)).toEqual([false])
    expect(areAsleep(state, TWO)).toEqual([false, false])
    for (const { woken } of [...inRoom(state, ONE), ...inRoom(state, TWO)])
      expect(woken).toBe(1)
  })

  it("only has a chance to, of about what the config says", () => {
    const chance = withNoise({ door: 30 })
    const tries = Array.from({ length: 400 }, (_, seed) => {
      const { random } = busyMorning(world, { seed, players: ["ann"] })
      const state = press({ ...at(outside(ONE)), random }, "ann", chance)
      return areAsleep(state, ONE)[0]
    })
    const share = tries.filter((isAsleep) => !isAsleep).length / tries.length
    expect(Math.abs(share - 0.3)).toBeLessThan(0.08)
    const { door, runStep } = CONFIG.noise
    expect(door).toBeGreaterThan(0)
    expect(door).toBeLessThan(100)
    expect(runStep).toBeLessThan(door)
  })

  it("wakes them less often once the inn has oiled its hinges, but still can", () => {
    const { percentLess } = CONFIG.innShop.oiledHinges
    const innOwns = ["oiledHinges"] as const
    const tries = Array.from({ length: 400 }, (_, seed) => {
      const { random } = busyMorning(world, { seed, players: ["ann"] })
      const start = { ...at(outside(ONE)), random, innOwns }
      return areAsleep(press(start, "ann", DOORS), ONE)[0]
    })
    const share = tries.filter((isAsleep) => !isAsleep).length / tries.length
    expect(Math.abs(share - (1 - percentLess / 100))).toBeLessThan(0.08)
    expect(percentLess).toBeGreaterThan(0)
    expect(percentLess).toBeLessThan(100)
  })

  it("is one noise with all else that two players do there in the step", () => {
    const { bathroom } = world.guestRooms[TWO]
    const { to } = world.rooms[bathroom!].doors[0]
    const beside = world.rooms[to.room].markers[to.marker]
    const both = at(outside(TWO), beside)
    const next = tick(world, both, { ann: PRESS, bob: PRESS }, DOORS)
    expect(next.doors[doorIdOf(TWO)]).toBe(true)
    expect(next.doors[doorIdOf(TWO, bathroom)]).toBe(true)
    expect(inRoom(next, TWO).map(({ woken }) => woken)).toEqual([1, 1])
    // As many numbers are drawn as for one of them alone.
    const alone = tick(world, both, { ann: PRESS }, DOORS)
    expect(alone.random).not.toBe(both.random)
    expect(next.random).toBe(alone.random)
  })

  it("draws a random number only for someone who sleeps there", () => {
    const { random } = game
    expect(press(at(outside(WALK_IN)), "ann", DOORS).random).toBe(random)
    expect(press(at(outside(ONE)), "ann", SILENT).random).toBe(random)
    expect(press(at(outside(ONE)), "ann", DOORS).random).not.toBe(random)
  })
})

describe("a guest who opens their own door", () => {
  it("wakes nobody", () => {
    const [walkIn] = game.guests.filter(({ plan }) => plan === "wait")
    const [, other] = inRoom(game, TWO)
    const comer = { ...walkIn, plan: "walk", room: TWO, place: outside(TWO) }
    let state: GameState = {
      ...at(FAR),
      guests: [other, { ...comer, waited: 0 } as Guest],
    }
    const seen = new Set<boolean>()
    for (let i = 0; i < 100; i += 1) {
      state = tick(world, state, {}, DOORS)
      seen.add(state.doors[doorIdOf(TWO)])
    }
    expect(seen).toEqual(new Set([false, true]))
    expect(isAsleep(state.guests[0])).toBe(true)
  })
})

describe("a player in the room of someone asleep", () => {
  const room = ONE
  const { interiorEntrance, hallwayEntrance } = world.guestRooms[room]
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const going = (runs: boolean): Inputs => ({
    ann: { ...NO_INPUT, moveY, ...(runs && { runs }) },
  })

  it("wakes them by running", () => {
    const state = run(at(interiorEntrance), 1, RUNNING, going(true))
    expect(state.players[0].place).not.toEqual(interiorEntrance)
    expect(areAsleep(state, room)).toEqual([false])
  })

  it("wakes them by running as before with oiled hinges", () => {
    const start = { ...at(interiorEntrance), innOwns: ["oiledHinges"] as const }
    const state = run(start, 1, RUNNING, going(true))
    expect(areAsleep(state, room)).toEqual([false])
  })

  it("wakes them by running in their bathroom", () => {
    const bathroom = world.guestRooms[room].bathroom!
    const back = world.rooms[room].doors.find(({ to }) => to.room === bathroom)!
    const start = at(world.rooms[back.to.room].markers[back.to.marker])
    expect(roomAt(world, start.players[0].place)).toBe(bathroom)
    const state = run(start, 1, RUNNING, going(true))
    expect(state.players[0].place).not.toEqual(start.players[0].place)
    expect(roomAt(world, state.players[0].place)).toBe(bathroom)
    expect(areAsleep(state, room)).toEqual([false])
    expect(areAsleep(state, TWO)).toEqual([true, true])
  })

  it("doesn't by walking or standing, or running somewhere else", () => {
    const start = at(interiorEntrance)
    expect(areAsleep(run(start, 10, RUNNING, going(false)), room)).toEqual([
      true,
    ])
    expect(areAsleep(run(start, 10, RUNNING), room)).toEqual([true])
    const runner = { bob: { ...NO_INPUT, moveX: 1, runs: true } } as const
    const elsewhere = run(start, 5, RUNNING, runner)
    expect(elsewhere.players[1].place).not.toEqual(start.players[1].place)
    expect(areAsleep(elsewhere, room)).toEqual([true])
  })
})

describe("someone who has been woken", () => {
  const { step } = tick(world, at(outside(TWO)), { ann: PRESS }, DOORS)

  it("shouts at them to get out, whoever is inside", () => {
    expect(roomAt(world, woken.players[0].place)).toBe("hallway")
    for (const { says } of inRoom(woken, TWO))
      expect(says).toEqual({ line: "getOut", since: step })
  })

  it("is heard by who opened the door, though they are still in the hallway", () => {
    const [{ place }] = inRoom(woken, TWO)
    const heardBy = (listener: Place, doors = woken.doors) =>
      heardAt(world, doors, listener, place, CONFIG, "getOut")
    expect(heardBy(outside(TWO))).toBe(1)
    // Softer through the door once that is shut, but only right behind it
    const muffled = heardBy(outside(TWO), game.doors)
    expect(muffled).toBe(CONFIG.shoutEarshot.throughDoor)
    expect(muffled).toBeGreaterThan(0)
    expect(muffled).toBeLessThan(1)
    expect(heardBy(FAR)).toBe(0)
    expect(heardBy(world.desk, game.doors)).toBe(0)
    // What is only said isn't
    for (const doors of [woken.doors, game.doors])
      expect(
        heardAt(world, doors, outside(TWO), place, CONFIG, "settledIn"),
      ).toBe(0)
  })

  it("is up in bed, where they were, and can't be talked to", () => {
    const [guest] = inRoom(woken, TWO)
    const [before] = inRoom(game, TWO)
    const later = run(woken, 10, DOORS)
    expect(inRoom(later, TWO)[0].place).toEqual(before.place)
    const player = { id: "ann", place: { ...guest.place } }
    const state = { ...woken, players: [player] }
    expect(interactionsOf(world, state, player, CONFIG).tap?.kind).not.toBe(
      "talk",
    )
  })

  it("goes back to sleep a while after everyone has gone", () => {
    const short = run(woken, BACK_TO_SLEEP - 2, DOORS)
    expect(areAsleep(short, TWO)).toEqual([false, false])
    const long = run(short, 2, DOORS)
    expect(areAsleep(long, TWO)).toEqual([true, true])
    for (const guest of inRoom(long, TWO)) {
      expect(guest.doing).toBe("sleeping")
      expect(guest.says).toBeUndefined()
      expect(guest.woken).toBe(1)
    }
  })

  /** Bob stands in the room, or his window is gone. */
  const withBob = (place: Place, away = {}): GameState => ({
    ...woken,
    players: [woken.players[0], { id: "bob", place, ...away }],
  })
  const { bathroom } = world.guestRooms[TWO]
  const inBathroom = world.rooms[bathroom!].doors[0]
  const back = world.rooms[TWO].doors.find(({ to }) => to.room === bathroom)!.to

  it("stays awake while anyone is there, and shouts again now and then", () => {
    expect(inBathroom.to.room).toBe(TWO)
    const spots = [inside(TWO), world.rooms[back.room].markers[back.marker]]
    for (const spot of spots) {
      let state = withBob(spot)
      const shouts = new Set<number>()
      const steps = Math.max(3 * CONFIG.shoutEvery, 2 * BACK_TO_SLEEP)
      for (let i = 0; i < steps; i += 1) {
        state = tick(world, state, {}, DOORS)
        const { says } = inRoom(state, TWO)[0]
        if (says!.since > step) expect(says!.line).toBe("stillThere")
        shouts.add(says!.since)
      }
      expect(areAsleep(state, TWO)).toEqual([false, false])
      const times = [...shouts]
      expect(times.length).toBeGreaterThan(2)
      for (const [i, time] of times.slice(1).entries())
        expect(time - times[i]).toBe(CONFIG.shoutEvery)
      // And sleeps the same while after they have gone.
      const left = { ...state, players: [state.players[0]] }
      expect(areAsleep(run(left, BACK_TO_SLEEP - 1, DOORS), TWO)[0]).toBe(false)
      expect(areAsleep(run(left, BACK_TO_SLEEP, DOORS), TWO)[0]).toBe(true)
    }
  })

  it("isn't kept up by someone whose window is gone", () => {
    const state = withBob(inside(TWO), { away: true })
    const later = run(state, BACK_TO_SLEEP, DOORS, {
      bob: { ...NO_INPUT, away: "briefly" },
    })
    expect(areAsleep(later, TWO)).toEqual([true, true])
  })

  it("counts each time they are woken, but no noise while they are awake", () => {
    const shut = press(woken, "ann", DOORS)
    expect(inRoom(shut, TWO)[0].woken).toBe(1)
    const asleep = run(shut, BACK_TO_SLEEP, DOORS)
    const again = press(asleep, "ann", DOORS)
    for (const guest of inRoom(again, TWO)) {
      expect(guest.woken).toBe(2)
      expect(guest.says?.line).toBe("getOutAgain")
    }
    expect(happinessOf(inRoom(again, TWO)[0])).toBeLessThan(
      happinessOf(inRoom(asleep, TWO)[0]),
    )
  })

  it("makes a state that others take", () => {
    expect(stateOf(woken, world)).toBe(woken)
    const asleep = run(woken, BACK_TO_SLEEP, DOORS)
    expect(stateOf(asleep, world)).toBe(asleep)
  })
})

it("wakes the walk-in in their bed as well", () => {
  const [walkIn] = game.guests.filter(({ plan }) => plan === "wait")
  const { bathroom: _, guestDestination } = world.guestRooms[WALK_IN]
  void _
  const settled: Guest = {
    ...{ ...walkIn, plan: "stay", room: WALK_IN, waited: 0 },
    place: guestDestination,
  }
  let state: GameState = { ...at(outside(WALK_IN)), guests: [settled] }
  for (let i = 0; i < 400 && !isAsleep(state.guests[0]); i += 1)
    state = tick(world, state, {}, DOORS)
  expect(isAsleep(state.guests[0])).toBe(true)
  const [guest] = press(state, "ann", DOORS).guests
  expect(isAsleep(guest)).toBe(false)
  expect(guest).toMatchObject({ woken: 1, place: state.guests[0].place })
})
