import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isInBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config, type TraitId } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bedtimeOf, tirednessAt } from "@/src/sim/meters"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { dryInn as world } from "../dryInn"
import { stayingFriday } from "./saturday"
import { asleepSince, awakeSince, outOfBed } from "./tired"

const HOUR = 60
const DAY = 24 * HOUR
const [ROOM, OTHER, FREE] = ["room-3", "room-1", "room-5"]
const { hallwayEntrance: OUTSIDE, interiorEntrance: INSIDE } =
  world.guestRooms[ROOM]

const newGame = (seed: number): GameState => ({
  ...createGame(world, { seed, players: ["ann", "bob"] }),
  // It would keep them from walking.
  report: null,
})
const game = newGame(1)
const TRAITS = Object.keys(CONFIG.traits) as TraitId[]
const { full, restedAt, nearlyRestedAt } = CONFIG.tiredness
/** Nobody is as tired as this who has just had their sleep, a minute ago at most. */
const FRESH = restedAt + CONFIG.tiredness.sleptBadly.to + 100

const DOORS: Config = { ...CONFIG, noise: { door: 100, runStep: 0 } }
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}

const minutesOf = (state: GameState) => minutesAt(playStepAt(state), CONFIG)
/** The state as it would be at so many minutes since the first midnight. */
const at = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.playFrom! + stepsIn(minutes - CONFIG.startMinute, CONFIG),
})
const run = (
  state: GameState,
  steps: number,
  inputs: Inputs = {},
  config: Config = CONFIG,
) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(world, now, inputs, config)
  return now
}
const guestOf = ({ guests }: GameState, room: string) =>
  guests.find((guest) => guest.room === room)!
const sleepersOf = ({ guests }: GameState) => guests.filter(isAsleep)

/** The game with the walk-in just settled in their room. */
const settledAt = (minutes: number): GameState => {
  const guests = game.guests.map((guest): Guest => {
    const { guestDestination: place } = world.guestRooms[FREE]
    return guest.wasHere
      ? guest
      : { ...guest, plan: "stay", room: FREE, place, waited: 0 }
  })
  return at({ ...game, guests }, minutes)
}
const withGuest = (
  state: GameState,
  room: string,
  change: Partial<Guest>,
): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.room === room ? { ...each, ...change } : each,
  ),
})
const tiredIn = (state: GameState, room: string) =>
  tirednessAt(guestOf(state, room), minutesOf(state), CONFIG)
/** The first state from this one on of which this is so, within two days. */
const first = (start: GameState, isSo: (state: GameState) => boolean) => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 2 * CONFIG.stepsPerDay) throw new Error("It never comes to that")
    state = tick(world, state, {})
  }
  return state
}
const doingIs = (room: string, doing: Guest["doing"]) => (state: GameState) =>
  guestOf(state, room).doing === doing
const inBed = (start: GameState, room: string) => {
  let state = start
  for (let i = 0; i < 400 && !isInBed(guestOf(state, room)); i += 1)
    state = tick(world, state, {})
  return state
}

describe("guests who are asleep as a game starts", () => {
  it("are of all the secret traits, with the walk-in", () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const traits = newGame(seed).guests.map(({ trait }) => trait)
      expect(new Set(traits)).toEqual(new Set(TRAITS))
    }
    expect(newGame(7)).toEqual(newGame(7))
  })

  it("each tire and rest at rates of their own, as fits their trait", () => {
    const owls = Array.from({ length: 60 }, (_, seed) => newGame(seed)).flatMap(
      ({ guests }) => guests.filter(({ trait }) => trait === "nightOwl"),
    )
    for (const rate of ["rises", "falls"] as const) {
      const own = owls.map(({ tired }) => tired[rate])
      const { from, to } = CONFIG.traits.nightOwl[rate]
      expect(new Set(own).size).toBeGreaterThan((to - from) / 3)
      expect(Math.min(...own)).toBeGreaterThanOrEqual(from)
      expect(Math.max(...own)).toBeLessThan(to)
    }
  })

  it("wake that morning by themselves, at an hour that fits their trait", () => {
    const times: Record<string, number[]> = {}
    for (let seed = 0; seed < 8; seed += 1) {
      const real = newGame(seed)
      // Some would have an alarm that day, to check out.
      let state: GameState = {
        ...real,
        guests: real.guests.map(stayingFriday),
      }
      while (sleepersOf(state).length > 0) {
        const next = tick(world, state, {})
        for (const guest of sleepersOf(state)) {
          const now = next.guests.find(({ id }) => id === guest.id)!
          if (isAsleep(now)) continue
          // In bed, with no shout
          expect(now).toMatchObject({ doing: "reading", place: guest.place })
          expect(now.says).toBeUndefined()
          expect(now.woken).toBeUndefined()
          expect(happinessOf(now)).toBe(CONFIG.stars.ready)
          ;(times[guest.trait] ??= []).push(minutesOf(next))
        }
        state = next
      }
    }
    const { earlyBird, ordinary, nightOwl, partyAnimal } = times
    expect(Math.min(...earlyBird)).toBeGreaterThan(CONFIG.startMinute)
    const usual = [earlyBird, ordinary, nightOwl, partyAnimal].map(
      (all) => all.toSorted((one, other) => one - other)[all.length >> 1],
    )
    expect(usual).toEqual(usual.toSorted((one, other) => one - other))
    expect(Math.max(...earlyBird)).toBeLessThan(Math.min(...nightOwl))
    // Their day is still to come.
    expect(Math.max(...partyAnimal)).toBeLessThan(
      CONFIG.purposes.vacation.atLatest,
    )
  })

  it("go by the clock, which stands still during the opening scene", () => {
    const players = ["ann", "bob"]
    const scene = createGame(world, { seed: 1, players, scene: true })
    let state = scene
    for (let next = scene; next.playFrom === null;) {
      state = next
      next = tick(world, next, {})
    }
    expect(state.step).toBeGreaterThan(100)
    expect(state.guests).toEqual(scene.guests)
    expect(state.random).toBe(scene.random)
    // So however long it took, they wake at their time.
    const late = first(
      { ...game, step: state.step, playFrom: state.step },
      doingIs(ROOM, "reading"),
    )
    const early = first(game, doingIs(ROOM, "reading"))
    expect(minutesOf(late)).toBe(minutesOf(early))
  })
})

/** The same, with guests who don't get up all day: see upAndAbout.test.ts and outings.test.ts. */
const staysInBed = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(({ outing: _, ...guest }) => {
    void _
    const busyUntil = minutesOf(state) + 2 * DAY
    // They don't mind for as long either.
    const restless = { ...guest.restless, level: 0, at: busyUntil }
    return { ...guest, busyUntil, restless }
  }),
})

describe.each(TRAITS)(
  "somebody in bed all day, who is secretly: %s",
  (trait) => {
    // Theirs is an evening as in a game in which they have this trait.
    const seed = Array.from({ length: 200 }, (_, each) => each).find(
      (each) => guestOf(newGame(each), ROOM).trait === trait,
    )!
    const { guests } = newGame(seed)
    // For longer than this
    const start = withGuest(
      { ...game, guests: guests.filter(({ wasHere }) => wasHere) },
      ...([ROOM, { checksOut: 9, alarm: 9 * DAY }] as const),
    )

    it("sleeps for about 8 hours, at much the same hours each day, but not quite", () => {
      let state = first(start, doingIs(ROOM, "reading"))
      const { tired: own } = guestOf(start, ROOM)
      const beds: number[] = []
      const wakes: number[] = []
      for (let day = 0; day < 4; day += 1) {
        state = staysInBed(state)
        const { rises, falls } = guestOf(state, ROOM).tired
        // The rates are theirs for good.
        expect([rises, falls]).toEqual([own.rises, own.falls])
        const expected = bedtimeOf(guestOf(state, ROOM), CONFIG)
        state = first(state, doingIs(ROOM, "sleeping"))
        expect(guestOf(state, ROOM)).toMatchObject({
          ...{ abed: true, tired: { isFalling: true } },
        })
        // As was told as soon as they were up
        expect(Math.abs(minutesOf(state) - expected)).toBeLessThan(2)
        beds.push(minutesOf(state) - day * DAY)
        state = first(state, doingIs(ROOM, "reading"))
        wakes.push(minutesOf(state) - (day + 1) * DAY)
        const slept = wakes[day] + DAY - beds[day]
        expect(slept).toBeGreaterThan(6.9 * HOUR)
        expect(slept).toBeLessThan(9.1 * HOUR)
      }
      const { evening } = CONFIG.traits[trait]
      for (const bed of beds) {
        expect(bed).toBeGreaterThan(evening)
        expect(bed).toBeLessThan(evening + 2 * HOUR)
      }
      // Nobody is up past the end of the day, or begins the next one before it.
      expect(Math.max(...beds)).toBeLessThan(DAY + CONFIG.newDay)
      expect(Math.min(...wakes)).toBeGreaterThan(CONFIG.newDay)
      for (const times of [beds, wakes])
        expect(new Set(times.map(Math.floor)).size).toBeGreaterThan(1)
    })
  },
)

describe("a guest who is awake in bed", () => {
  const awake = first(game, doingIs(ROOM, "reading"))

  it("isn't woken by noise, but disturbed once, and shouts at who comes in", () => {
    const outside = {
      ...awake,
      players: [
        { id: "ann", place: OUTSIDE },
        { id: "bob", place: world.guestRooms[OTHER].hallwayEntrance },
      ],
    }
    const opened = run(outside, 1, { ann: PRESS }, DOORS)
    expect(opened.doors).not.toEqual(outside.doors)
    expect(guestOf(opened, ROOM)).toEqual({
      ...{ ...guestOf(outside, ROOM), doorLeft: opened.step },
    })
    const moveY = Math.sign(INSIDE.y - OUTSIDE.y) as -1 | 1
    const walk: Inputs = { ann: { ...NO_INPUT, moveY } }
    const inside = run(opened, CONFIG.stepsPerSecond, walk, DOORS)
    expect(roomAt(world, inside.players[0].place)).toBe(ROOM)
    const { disturbed, ready } = CONFIG.stars
    const guest = guestOf(inside, ROOM)
    expect(guest).toMatchObject({ doing: { then: "reading" }, disturbed: true })
    expect(guest.says).toBeDefined()
    expect(guest.woken).toBeUndefined()
    expect(happinessOf(guest)).toBe(ready + disturbed)
    // Nobody else is, and it counts once.
    expect(guestOf(inside, OTHER).disturbed).toBeUndefined()
    const back: Inputs = { ann: { ...NO_INPUT, moveY: -moveY as -1 | 1 } }
    const again = run(run(inside, 40, back, DOORS), 40, walk, DOORS)
    expect(happinessOf(guestOf(again, ROOM))).toBe(ready + disturbed)
  })

  it("can't be talked to", () => {
    const { place } = guestOf(awake, ROOM)
    const ann = { id: "ann", place }
    const state = { ...awake, players: [ann] }
    expect(interactionsOf(world, state, ann, CONFIG).tap?.kind).not.toBe("talk")
  })

  it("sees a bag of rubbish that is put down in their room", () => {
    const { x, y } = world.guestRooms[ROOM].guestDestination
    const bags = { "bag-a": { kind: "floor", x, y } } as const
    expect(
      guestOf(run({ ...awake, bags }, CONFIG.minds.steps), ROOM).sawLitter,
    ).toBe(true)
  })

  it("only changes how tired they are kept to be as they fall asleep or wake", () => {
    const next = run(awake, 2)
    expect(guestOf(run(next, 200), ROOM).tired).toBe(guestOf(next, ROOM).tired)
    expect(guestOf(next, ROOM).tired).not.toEqual(guestOf(game, ROOM).tired)
  })

  it("makes a state that others take, and that is saved as it is", () => {
    expect(stateOf(awake, world)).toBe(awake)
    const read = readSave(writeSave(awake), { world })
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(awake)
    // So the rest of it is the same as well.
    const steps = stepsIn(HOUR, CONFIG)
    expect(run(read.state, steps)).toEqual(run(awake, steps))
  })
})

describe("the walk-in", () => {
  it.each(TRAITS)(
    "is worn out after a night in the storm, and sleeps for as long as it takes: %s",
    (trait) => {
      const settled = withGuest(settledAt(CONFIG.startMinute + 20), FREE, {
        trait,
      })
      expect(tiredIn(settled, FREE)).toBe(full)
      const start = first(settled, (state) => isInBed(guestOf(state, FREE)))
      expect(guestOf(start, FREE).doing).toBe("sleeping")
      expect(minutesOf(start) - minutesOf(settled)).toBeLessThan(30)
      const awake = first(start, doingIs(FREE, "reading"))
      const slept = minutesOf(awake) - minutesOf(start)
      expect(slept).toBeGreaterThan(8 * HOUR)
      expect(slept).toBeLessThan(10 * HOUR)
      expect(minutesOf(awake)).toBeGreaterThan(12 * HOUR)
      // They are up for a while, and still go to bed that night.
      const night = first(staysInBed(awake), doingIs(FREE, "sleeping"))
      expect(minutesOf(night)).toBeGreaterThan(minutesOf(awake) + 6 * HOUR)
      expect(minutesOf(night)).toBeLessThan(DAY + CONFIG.newDay)
    },
  )

  it("sleeps at once also if they only settle in by day", () => {
    const start = inBed(settledAt(14 * HOUR), FREE)
    expect(guestOf(start, FREE).doing).toBe("sleeping")
  })

  it("counts as having come the day before while that night lasts", () => {
    const settlesIn = (minutes: number) => {
      const { place } = settledAt(minutes).guests[0]
      const settled = withGuest(settledAt(minutes), FREE, {
        ...{ plan: "inspect", place, alarm: DAY + 7 * HOUR },
      })
      const ready = Object.fromEntries(
        Object.keys(settled.fixtures).map((id) => [
          id,
          { done: true, work: 0 },
        ]),
      )
      const litter = Object.fromEntries(
        Object.keys(settled.litter).map((id) => [id, { kind: "putAway" }]),
      ) as GameState["litter"]
      const next = tick(world, { ...settled, fixtures: ready, litter }, {})
      expect(guestOf(next, FREE).plan).toBe("stay")
      return guestOf(next, FREE)
    }
    expect(settlesIn(DAY + HOUR)).toMatchObject({ cameOn: 0, checksOut: 1 })
    expect(settlesIn(DAY + CONFIG.newDay + HOUR)).toMatchObject({
      ...{ cameOn: 1, checksOut: 2 },
    })
    // Their alarm is still for the morning they check out.
    expect(settlesIn(DAY + HOUR).alarm).toBe(DAY + 7 * HOUR)
    const late = settlesIn(DAY + CONFIG.newDay + HOUR)
    expect(late.alarm).toBe(late.checksOut * DAY + 7 * HOUR)
  })
})

describe("someone woken by noise", () => {
  const NIGHT = 2 * HOUR + DAY
  /** Woken by Ann at the door, once they are only this tired. */
  const wokenWith = (level: number) => {
    const asleep = withGuest(at(game, NIGHT), ROOM, {
      ...{ ...asleepSince(NIGHT), checksOut: 9 },
      tired: { ...asleepSince(NIGHT).tired, level },
    })
    const start = {
      ...asleep,
      players: [
        { id: "ann", place: OUTSIDE },
        { id: "bob", place: world.desk },
      ],
    }
    return run(start, 1, { ann: PRESS }, DOORS)
  }
  const BACK = stepsIn(CONFIG.backToSleepMinutes, CONFIG)
  const TIRED = Math.round((nearlyRestedAt + CONFIG.tiredness.bedFrom) / 2)

  it("is as tired as they were, and so sleeps again until they are rested", () => {
    const woken = wokenWith(TIRED)
    expect(guestOf(woken, ROOM)).toMatchObject({ doing: { upset: 0 } })
    const back = run(woken, BACK)
    expect(guestOf(back, ROOM).doing).toBe("sleeping")
    expect(tiredIn(back, ROOM)).toBeGreaterThanOrEqual(TIRED)
    const up = first(back, doingIs(ROOM, "reading"))
    expect(tiredIn(up, ROOM)).toBeLessThan(FRESH)
  })

  it("stays up if they are nearly rested, and says no more", () => {
    const woken = wokenWith(Math.round((nearlyRestedAt + restedAt) / 2))
    expect(guestOf(run(woken, BACK - 1), ROOM).doing).toEqual({
      upset: BACK - 1,
    })
    const calm = run(woken, BACK)
    expect(guestOf(calm, ROOM)).toMatchObject({ doing: "reading", woken: 1 })
    expect(guestOf(calm, ROOM).says).toBeUndefined()
    expect(guestOf(run(calm, BACK), ROOM).doing).toBe("reading")
  })
})

describe("who is still up after midnight", () => {
  const LATE = DAY + HOUR
  const NIGHT = DAY + CONFIG.newDay
  const awake = {
    ...game,
    guests: game.guests.map((guest) =>
      guest.room === ROOM ? outOfBed(guest) : guest,
    ),
  }
  /** A party animal, up since 9:30 AM, who stays on or checks out that day. */
  const upLate = (checksOut: number) =>
    withGuest(at(awake, LATE), ROOM, {
      ...{ trait: "partyAnimal", doing: "reading", checksOut },
      ...awakeSince(9.5 * HOUR),
      ...{ alarm: checksOut * DAY + CONFIG.wakeToCheckOut.from },
      busyUntil: 2 * DAY,
    })

  it("decides on nothing for the next day before they have slept", () => {
    for (const checksOut of [1, 3]) {
      const asleep = first(upLate(checksOut), (state) => {
        const { outing, checkOutAt } = guestOf(state, ROOM)
        expect([outing, checkOutAt]).toEqual([undefined, undefined])
        return isAsleep(guestOf(state, ROOM))
      })
      expect(minutesOf(asleep)).toBeGreaterThan(LATE)
      expect(minutesOf(asleep)).toBeLessThan(NIGHT)
    }
  })

  it("is up in time to check out, however tired, and stays up", () => {
    const { from, to } = CONFIG.wakeToCheckOut
    const asleep = first(upLate(1), doingIs(ROOM, "sleeping"))
    const up = first(asleep, doingIs(ROOM, "reading"))
    expect(minutesOf(up)).toBeGreaterThanOrEqual(DAY + from)
    expect(minutesOf(up)).toBeLessThanOrEqual(DAY + to + 1)
    expect(tiredIn(up, ROOM)).toBeGreaterThan(nearlyRestedAt)
    const { checkOutAt } = guestOf(up, ROOM)
    expect(checkOutAt).toBeGreaterThanOrEqual(DAY + CONFIG.checkOut.from)
    const down = first(up, (state) => {
      expect(isAsleep(guestOf(state, ROOM))).toBe(false)
      return guestOf(state, ROOM).plan === "bringKey"
    })
    expect(guestOf(down, ROOM).checkOutAt).toBe(checkOutAt)
  })
})

describe("an alarm", () => {
  const RINGS = DAY + 3 * HOUR
  /** Asleep since 1 AM, with this left to sleep through, and long to stay. */
  const asleep = (alarm?: number) =>
    withGuest(at(game, DAY + HOUR), ROOM, {
      ...{ ...asleepSince(DAY + HOUR), checksOut: 9 },
      ...(alarm !== undefined && { alarm }),
    })

  it("has anybody up by that minute, however tired, and rings once", () => {
    const up = first(asleep(RINGS), doingIs(ROOM, "reading"))
    expect(minutesOf(up)).toBeGreaterThanOrEqual(RINGS)
    expect(minutesOf(up)).toBeLessThan(RINGS + 1)
    expect(guestOf(up, ROOM)).not.toHaveProperty("alarm")
    expect(tiredIn(up, ROOM)).toBeGreaterThan(nearlyRestedAt)
    expect(guestOf(run(up, 200), ROOM).doing).toBe("reading")
    // It isn't their last day.
    expect(guestOf(up, ROOM).checkOutAt).toBeUndefined()
  })
})

it("has the report come as ever while guests are awake", () => {
  const up = settledAt(12 * HOUR).guests.map((guest) => {
    const doing = guest.wasHere && { doing: "reading" as const }
    return { ...outOfBed(guest), ...awakeSince(11 * HOUR), ...doing }
  })
  const morning = { ...settledAt(12 * HOUR), guests: up }
  const bed = inBed(run(morning, 5), FREE)
  expect(sleepersOf(bed)).toEqual([])
  const quiet = run({ ...bed, mud: [], report: 0 }, CONFIG.reportSteps)
  expect(quiet.report).toMatchObject({ stay: { stars: CONFIG.stars.ready } })
})
