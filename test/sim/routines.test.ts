import { describe, expect, it } from "vitest"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isAsleep, isInBed, isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { weekdayOf } from "@/src/sim/clock"
import { CONFIG, type Config, type PurposeId } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { bedtimeOf } from "@/src/sim/meters"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, isOnOuting, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { minutesToWalk } from "@/src/sim/ways"
import { roomAt } from "@/src/sim/world"
import { stepTroubles } from "@/src/sim/troubles"
import {
  at,
  DAY,
  HOUR,
  minutesOf,
  NOBODY_COMES,
  PILE_UP_OVER,
  until,
} from "./saturday"
import { asleepSince, asleepUntil, awakeSince, outOfBed } from "./tired"
import { dusted } from "../dusted"

/*
 * How guests spend their days by what they are here for: see purposes.ts. What
 * happens on an outing is in outings.test.ts.
 */

const { purposes, newDay, hangover } = CONFIG
const PURPOSES = Object.keys(purposes) as PurposeId[]
const LOBBY = roomAt(world, world.desk)
const STREET = roomAt(world, world.wayOut!)

const guestFor = ({ guests }: GameState, purpose: PurposeId) =>
  guests.find((guest) => guest.purpose === purpose)!

/**
 * A new game with only those who slept there, who stay for long, and no mouse. Who is
 * here for work goes out to it: working.test.ts has those who do it in the lobby. Nobody
 * wants a coffee: coffee.test.ts has those who do.
 */
const longStay = (seed: number): GameState => {
  const game = createGame(world, { seed, players: ["ann", "bob"] })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map(({ worksHere: _, craving: __, ...guest }) => {
      void [_, __]
      return { ...guest, checksOut: 9, alarm: 9 * DAY }
    })
  const mice = Object.fromEntries(
    Object.keys(game.mice).map((room) => [room, "gone" as const]),
  )
  const keys = { ...game.keys }
  const quiet = { mice, mud: [], ...NOBODY_COMES, ...dusted(world) }
  return { ...game, guests, keys, ...quiet }
}
/** The game with only one guest, changed so. */
const only = (
  game: GameState,
  purpose: PurposeId,
  change: Partial<Guest> = {},
): GameState => {
  const guest = { ...guestFor(game, purpose), ...change }
  const keys = Object.fromEntries(
    Object.keys(game.keys).map((room) => [
      room,
      room === guest.room
        ? ({ kind: "guest", id: guest.id } as const)
        : ("rack" as const),
    ]),
  )
  return { ...game, guests: [guest], keys }
}

/** When something came to be so, each time, in minutes. */
type Times = readonly number[]
const timesOf = (
  states: readonly GameState[],
  isSo: (state: GameState) => boolean,
): Times =>
  states
    .filter((state, i) => i > 0 && isSo(state) && !isSo(states[i - 1]))
    .map(minutesOf)

const { fromDay } = CONFIG.troubles
/** The same game with numbers by which nothing comes on Sunday or Monday, as it may. */
const undisturbed = (game: GameState): GameState => {
  for (let random = 1; ; random += 1) {
    const start = { ...game, troubles: { ...game.troubles, random } }
    const days = [fromDay, fromDay + 1].reduce<GameState[]>((all, day) => {
      const morning = at(all.at(-1) ?? start, day * DAY + newDay + 1)
      return [...all, { ...morning, ...stepTroubles(world, morning, CONFIG) }]
    }, [])
    if (days.every(({ troubles }) => troubles.due.length === 0)) return start
  }
}

// From Friday to Tuesday morning, without a mouse that would keep somebody in
const start = undisturbed(longStay(2))
const states = until(
  world,
  start,
  (state) => minutesOf(state) >= 4 * DAY + newDay,
  { latest: 5 * DAY },
)
const comes = (purpose: PurposeId, isSo: (guest: Guest) => boolean): Times =>
  timesOf(states, (state) => isSo(guestFor(state, purpose)))
/** When they are out of the front door, and when they come in there. */
const goesOf = (purpose: PurposeId) =>
  comes(
    purpose,
    ({ plan, place }) => plan === "goOut" && roomAt(world, place) === STREET,
  )
const comesOf = (purpose: PurposeId) =>
  comes(
    purpose,
    ({ plan, place }) => plan === "comeBack" && roomAt(world, place) === LOBBY,
  )
const isWeekend = (day: number) =>
  ["saturday", "sunday"].includes(weekdayOf(day))

describe("who is here for work", () => {
  const [goes, back] = [goesOf("work"), comesOf("work")]
  const workdays = [0, 1, 2, 3].filter((day) => !isWeekend(day))

  it("is out of the front door before 9 AM on weekdays, and back a little after 6 PM", () => {
    expect(workdays).toEqual([0, 3])
    for (const day of workdays) {
      const went = goes.filter((time) => Math.floor(time / DAY) === day)
      const came = back.filter((time) => Math.floor(time / DAY) === day)
      expect([went.length, came.length]).toEqual([1, 1])
      expect(went[0] - day * DAY).toBeGreaterThan(8 * HOUR)
      expect(went[0] - day * DAY).toBeLessThan(9 * HOUR)
      expect(came[0] - day * DAY).toBeGreaterThan(18 * HOUR)
      // They are at the end of the street by 7 PM.
      const { "front-door": inside } = world.rooms[LOBBY].markers
      const walk = minutesToWalk(world.wayOut!, inside, CONFIG)
      expect(came[0] - day * DAY).toBeLessThan(19 * HOUR + walk)
    }
  })

  it("does as who only rests at the weekend", () => {
    const free = goes.filter((time) => isWeekend(Math.floor(time / DAY)))
    for (const went of free) {
      const came = back.find((time) => time > went)!
      expect(came - went).toBeLessThan(purposes.rest.lasts!.to + HOUR / 2)
    }
  })

  it("gets up for it, however late they are up otherwise", () => {
    const owl = only(longStay(2), "work", {
      ...{ trait: "partyAnimal", ...asleepSince(3 * HOUR) },
    })
    const gone = until(
      world,
      at(owl, 6 * HOUR),
      ({ guests: [guest] }) => guest.plan === "out",
    )
    expect(minutesOf(gone.at(-1)!)).toBeLessThan(9 * HOUR + 15)
    // They are no more rested for it, but get through the day.
    const night = until(
      world,
      gone.at(-1)!,
      ({ guests: [guest] }) => isInBed(guest) && isAsleep(guest),
      { latest: 2 * DAY },
    )
    expect(minutesOf(night.at(-1)!)).toBeGreaterThan(20 * HOUR)
  })

  it("sleeps through the night after it, as others do", () => {
    // Who comes home singing can wake them for a moment.
    const beds = comes(
      "work",
      (guest) =>
        isAsleep(guest) ||
        (isUpset(guest.doing) && guest.heardSinging === true),
    )
    const wakes = comes("work", (guest) => !guest.abed)
    // They are asleep as the game starts, and as these days end.
    expect(wakes.length).toBe(beds.length)
    beds.slice(0, -1).forEach((bed, night) => {
      const slept = wakes[night + 1] - bed
      // An owl has less before the alarm on Monday.
      expect(slept).toBeGreaterThan(4 * HOUR)
      expect(slept).toBeLessThan(9.5 * HOUR)
    })
  })

  it("sleeps on at the weekend, and on the day they came", () => {
    for (const [day, change] of [
      [1, {}],
      [0, { cameOn: 0 }],
    ] as const) {
      const guest = only(longStay(2), "work", {
        ...{ ...asleepUntil(day * DAY + 10 * HOUR), ...change },
      })
      const up = until(
        world,
        at(guest, day * DAY + 6 * HOUR),
        ({ guests: [each] }) => !isAsleep(each),
      )
      expect(minutesOf(up.at(-1)!)).toBeGreaterThan(day * DAY + 9.9 * HOUR)
    }
  })
})

describe("who is on vacation", () => {
  const [goes, back] = [goesOf("vacation"), comesOf("vacation")]

  it("is gone for most of every day, and home in time for bed", () => {
    expect(goes.length).toBe(4)
    goes.forEach((went, day) => {
      expect(went).toBeGreaterThan(
        day * DAY + purposes.vacation.leaves.from - 5,
      )
      expect(went).toBeLessThan(day * DAY + 12.5 * HOUR)
      expect(back[day] - went).toBeGreaterThan(6 * HOUR)
      expect(back[day]).toBeLessThan(day * DAY + 22.5 * HOUR)
      const before = states.findLast((state) => minutesOf(state) < back[day])!
      const bed = bedtimeOf(guestFor(before, "vacation"), CONFIG)
      expect(back[day]).toBeLessThan(bed - HOUR / 2)
    })
  })
})

describe("who is here to party", () => {
  const [goes, back] = [goesOf("party"), comesOf("party")]
  const wakes = comes("party", (guest) => !guest.abed)

  it("goes out each evening, and is back late at night, and in bed at once", () => {
    expect(goes.length).toBe(4)
    goes.forEach((went, day) => {
      expect(went).toBeGreaterThan(day * DAY + 19.8 * HOUR)
      expect(went).toBeLessThan(day * DAY + 22.2 * HOUR)
      expect(back[day]).toBeGreaterThan((day + 1) * DAY + HOUR)
      expect(back[day]).toBeLessThan((day + 1) * DAY + 3.2 * HOUR)
      const night = states.find(
        (state) => minutesOf(state) >= (day + 1) * DAY + newDay,
      )!
      expect(isAsleep(guestFor(night, "party"))).toBe(true)
    })
  })

  it("is hungover from then on until the afternoon, also as the game starts", () => {
    for (const state of states.filter((_, i) => i % 50 === 0)) {
      const minute = minutesOf(state) % DAY
      const { hungover, plan } = guestFor(state, "party")
      if (minute >= hangover.until) expect(hungover).toBeUndefined()
      else if (minute > 3.5 * HOUR) expect(hungover).toBe(true)
      if (plan === "out") expect(hungover).toBeUndefined()
      for (const other of PURPOSES)
        if (other !== "party")
          expect(guestFor(state, other).hungover).toBeUndefined()
    }
  })

  it("sleeps in", () => {
    for (const time of wakes) {
      expect(time % DAY).toBeGreaterThan(9 * HOUR)
      expect(time % DAY).toBeLessThan(15 * HOUR)
    }
    expect(wakes.length).toBe(4)
    // They sleep all of it off, for longer than others.
    goes
      .slice(0, 3)
      .forEach((_, night) =>
        expect(wakes[night + 1] - back[night]).toBeGreaterThan(8.5 * HOUR),
      )
  })

  it("makes states that others take", () => {
    for (const state of states.filter((_, i) => i % 200 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("walks slowly until then, as fast as others in the evening", () => {
    const fastest = (isSo: (state: GameState) => boolean) =>
      Math.max(
        ...states.slice(1).map((state, i) => {
          const [was, is] = [states[i], state].map((each) =>
            guestFor(each, "party"),
          )
          if (!isSo(state) || is.doing !== "toDesk" || was.doing !== "toDesk")
            return 0
          return Math.hypot(is.place.x - was.place.x, is.place.y - was.place.y)
        }),
      )
    const slow = fastest((state) => minutesOf(state) % DAY < hangover.until)
    expect(slow).toBeGreaterThan(hangover.speed - 2)
    expect(slow).toBeLessThan(hangover.speed + 2)
    expect(hangover.speed).toBeLessThan(CONFIG.guestSpeed)
    const quick = fastest(
      (state) => minutesOf(state) % DAY > hangover.until + 5,
    )
    expect(quick).toBeGreaterThan(CONFIG.guestSpeed - 2)
    // Nor are they slow to come home at night: the headache is still to come.
    const home = states.filter(
      (state) => guestFor(state, "party").plan === "comeBack",
    )
    const steps = home.slice(1).map((state, i) => {
      const [was, is] = [home[i], state].map(
        (each) => guestFor(each, "party").place,
      )
      return Math.hypot(is.x - was.x, is.y - was.y)
    })
    const walked = steps.filter((far) => far > hangover.speed + 2)
    expect(walked.length).toBeGreaterThan(steps.length / 2)
  })

  it("also goes on the evening of the day they came, but not once in bed", () => {
    const up = {
      ...{ cameOn: 0, checksOut: 1, ...asleepUntil(14 * HOUR) },
      ...{ alarm: DAY + 7 * HOUR, hungover: undefined },
    }
    const day = at(only(longStay(2), "party", up), 14 * HOUR - 2)
    const isGone = ({ guests: [guest] }: GameState) => guest.plan === "out"
    const gone = until(world, day, isGone, { latest: DAY }).at(-1)!
    expect(minutesOf(gone)).toBeGreaterThan(20 * HOUR)
    // They still check out in the morning.
    const left = until(world, gone, ({ payments }) => payments.length > 0)
    expect(left.at(-1)!.payments).toHaveLength(1)

    const { guests, ...evening } = at(day, 21 * HOUR - 1)
    const outing = { at: 21 * HOUR, lasts: 5 * HOUR }
    const asleep = { ...guests[0], ...asleepSince(20 * HOUR), outing }
    const later = until(
      world,
      { ...evening, guests: [asleep] },
      (state) => minutesOf(state) >= purposes.party.atLatest + 15,
    )
    for (const {
      guests: [guest],
    } of later)
      expect(isAsleep(guest)).toBe(true)
    expect(later.at(-1)!.guests[0].outing).toBeUndefined()
  })

  it("doesn't on the evening of a day they are too late for", () => {
    const late = purposes.party.atLatest
    const day = at(only(longStay(2), "party", asleepUntil(late + 5)), late)
    const up = until(world, day, ({ guests: [each] }) => !each.abed).at(-1)!
    expect(up.guests[0].outing).toBeUndefined()
  })
})

describe("who only rests", () => {
  it("goes out for a short while by day once they want to, not at a time set as they get up", () => {
    const left: number[] = []
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      const rested = only(longStay(seed), "rest", asleepUntil(8 * HOUR))
      const day = until(
        world,
        at(rested, 8 * HOUR + 1),
        (state) => minutesOf(state) >= 19 * HOUR,
      )
      expect(day[1].guests[0]).toMatchObject({ decided: 0, plan: "stay" })
      expect(day[1].guests[0].outing).toBeUndefined()
      const [gone, back] = ["goOut", "comeBack"].map((plan) =>
        timesOf(day, ({ guests: [guest] }) => guest.plan === plan),
      )
      // Once a day at most
      expect([gone.length, back.length]).toEqual([1, 1])
      left.push(...gone)
      expect(gone[0]).toBeGreaterThan(9 * HOUR)
      expect(gone[0]).toBeLessThan(15 * HOUR)
      expect(back[0] - gone[0]).toBeGreaterThanOrEqual(HOUR)
      expect(back[0] - gone[0]).toBeLessThan(4 * HOUR)
    }
    expect(new Set(left.map(Math.floor)).size).toBeGreaterThan(3)
  })
})

describe("who gets up before the day begins", () => {
  it.each([newDay - 20, newDay + 20])(
    "decides once for the day to come: up at minute %i",
    (wakes) => {
      const early = only(longStay(3), "vacation", {
        ...{ trait: "earlyBird", ...asleepUntil(DAY + wakes) },
      })
      const morning = until(
        world,
        at(early, DAY + wakes - 5),
        (state) => minutesOf(state) >= DAY + newDay + 30,
      )
      const decided = morning
        .map(({ guests: [{ outing }] }) => outing)
        .filter((outing, i, all) => outing && outing !== all[i - 1])
      expect(decided).toHaveLength(1)
      expect(decided[0]!.at).toBeGreaterThan(DAY + 8 * HOUR)
    },
  )

  it("decides on nothing while they are still up from the day before", () => {
    const { tired } = awakeSince(10 * HOUR)
    const up = only(longStay(3), "party", {
      ...{ doing: "reading", busyUntil: 2 * DAY },
    })
    const late = {
      ...outOfBed(up.guests[0]),
      tired: { ...tired, level: CONFIG.tiredness.full },
    }
    const night = until(
      world,
      // Held up in the lobby, on their way to bed
      at({ ...up, guests: [{ ...late, doing: "toBed" }] }, DAY + newDay - 1),
      (state) => minutesOf(state) >= DAY + newDay + 5,
    )
    for (const {
      guests: [guest],
    } of night)
      expect(guest.outing).toBeUndefined()
  })
})

/** Some days in all of which one guest is in an inn by themselves. */
const dayOfOne = (
  purpose: PurposeId,
  change: Partial<Guest>,
  latest: number,
): GameState[] =>
  until(
    world,
    { ...only(longStay(4), purpose, change), ...PILE_UP_OVER },
    (state) => minutesOf(state) >= latest,
    { latest: latest + 1 },
  )

describe("a room whose guest is at a party", () => {
  it("isn't to be made up, and nobody minds it", () => {
    // Then children may have been in it: see morningAfter.ts.
    const night = dayOfOne("party", {}, DAY + newDay - 1)
    const out = night.filter(({ guests: [{ plan }] }) => plan !== "stay")
    expect(out.length).toBeGreaterThan(0)
    const [{ guests, litter, fixtures }] = night
    const room = guests[0].room!
    for (const state of out.filter((_, i) => i % 20 === 0))
      expect(isToMakeUp(world, state, room)).toBe(false)
    const last = night.at(-1)!
    expect(last.litter).toEqual(litter)
    expect(last.fixtures).toEqual(fixtures)
    expect(happinessOf(last.guests[0])).toBe(CONFIG.stars.ready)
    // Whatever they find as they come back
    const unmade = until(
      world,
      {
        ...out[0],
        fixtures: Object.fromEntries(
          Object.keys(fixtures).map((id) => [id, { done: false, work: 0 }]),
        ),
      },
      (state) => minutesOf(state) >= DAY + newDay,
    ).at(-1)!
    expect(happinessOf(unmade.guests[0])).toBe(CONFIG.stars.ready)
  })

  it("is as ever after a day out", () => {
    const day = dayOfOne("vacation", {}, 15 * HOUR).at(-1)!
    expect(isToMakeUp(world, day, day.guests[0].room!)).toBe(true)
  })
})

describe("who wants quiet, with a hangover", () => {
  const { ready, disturbed, woken, hungover: more } = CONFIG.stars
  const DOOR: Config = { ...CONFIG, noise: { door: 100, runStep: 0 } }
  const { room } = guestFor(longStay(4), "party")
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[room!]
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const outside = (change: Partial<Guest>): GameState => ({
    ...at(only(longStay(4), "party", change), 12 * HOUR),
    players: [
      { id: "ann", place: hallwayEntrance },
      { id: "bob", place: world.playerStarts[1] },
    ],
  })
  /** Ann opens their door, and walks in. */
  const comesIn = (start: GameState): Guest => {
    const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    let state = tick(world, start, { ann: press }, DOOR)
    for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
      state = tick(world, state, { ann: { ...NO_INPUT, moveY } }, DOOR)
    expect(roomAt(world, state.players[0].place)).toBe(room)
    expect(stateOf(state, world)).toBe(state)
    return state.guests[0]
  }
  const reading = { doing: "reading", busyUntil: DAY } as const
  const awake = { ...reading, abed: undefined, ...awakeSince(11 * HOUR) }

  it("minds it a star more to be walked in on, once a stay", () => {
    expect(more).toBe(-1)
    const well = comesIn(outside({ ...awake, hungover: undefined }))
    expect(happinessOf(well)).toBe(ready + disturbed)
    const ill = comesIn(outside(awake))
    expect(stayOf(ill)).toEqual({
      stars: ready + disturbed + more,
      reasons: ["disturbed", "hungover"],
    })
    const again = comesIn(outside({ ...ill, ...awake }))
    expect(happinessOf(again)).toBe(ready + disturbed + more)
    // Also if they were walked in on before without one.
    const later = comesIn(outside({ ...well, ...awake, hungover: true }))
    expect(happinessOf(later)).toBe(ready + disturbed + more)
  })

  it("minds it a star more to be woken, once a stay", () => {
    const asleep = asleepSince(11 * HOUR)
    const well = comesIn(outside({ ...asleep, hungover: undefined }))
    expect(happinessOf(well)).toBe(ready + woken)
    const ill = comesIn(outside(asleep))
    expect(happinessOf(ill)).toBe(ready + woken + more)
    expect(stayOf(ill)?.reasons).toEqual(["woken", "hungover"])
    const again = comesIn(outside({ ...ill, ...asleep }))
    expect(happinessOf(again)).toBe(ready + 2 * woken + more)
  })
})

describe("who is to go out while a mouse is still to come", () => {
  const [mousy, { mouse }] = Object.entries(world.guestRooms).find(
    ([, each]) => each.mouse,
  )!
  const byDoor = world.guestRooms[mouse!.before].hallwayEntrance
  const withMouse = (purpose: PurposeId): GameState => {
    const seed = Array.from({ length: 50 }, (_, each) => each).find(
      (each) => guestFor(longStay(each), purpose).room === mousy,
    )!
    const game = only(longStay(seed), purpose)
    return { ...game, mice: { [mousy]: "notYet" } }
  }
  const planOf = ({ guests: [{ plan }] }: GameState) => plan
  const rid = (state: GameState): GameState => ({
    ...state,
    mice: { [mousy]: "gone" },
  })

  it("goes to work late, once it is gone, and is back at the same time", () => {
    const late = until(
      world,
      withMouse("work"),
      (state) => minutesOf(state) >= 11 * HOUR,
    )
    for (const state of late) expect(planOf(state)).toBe("stay")
    const day = until(
      world,
      rid(late.at(-1)!),
      (state) => minutesOf(state) >= 20 * HOUR,
    )
    const went = day.find((state) => planOf(state) === "goOut")!
    expect(minutesOf(went)).toBeLessThan(11.5 * HOUR)
    const came = day.find((state) => planOf(state) === "comeBack")!
    expect(minutesOf(came)).toBeGreaterThan(17.7 * HOUR)
    expect(minutesOf(came)).toBeLessThan(19 * HOUR + 5)
  })

  it("stays in if it is too late to be worth it", () => {
    const late = until(
      world,
      withMouse("work"),
      (state) => minutesOf(state) >= purposes.work.atLatest + 20,
    ).at(-1)!
    expect(late.guests[0].outing).toBeUndefined()
    const evening = until(
      world,
      rid(late),
      (state) => minutesOf(state) >= 18 * HOUR,
    )
    for (const { guests } of evening) expect(isOnOuting(guests[0])).toBe(false)
  })

  it.each(PURPOSES)(
    "bursts out of their door as early as ever, here for: %s",
    (purpose) => {
      const start = at(withMouse(purpose), 6 * HOUR)
      // Ann walks along the hallway to the room that is to be made up.
      const { x, y } = world.rooms.hallway.markers["lobby-door"]
      const players = [{ id: "ann", place: { x, y } }, start.players[1]]
      const heard = until(
        world,
        { ...start, players },
        ({ mice }) => mice[mousy] !== "notYet",
        {
          inputs: ({ players: [{ place }] }) => ({
            ann: {
              ...NO_INPUT,
              moveX: place.x > byDoor.x ? -1 : 0,
              runs: true,
            },
          }),
        },
      ).at(-1)!
      expect(heard.guests[0].says?.line).toBe("mouse")
    },
  )
})

describe("the alarm of who works", () => {
  const MONDAY = 3 * DAY
  const { full, bedFrom, sleepsThrough, sleptBadly } = CONFIG.tiredness
  /** In bed since this minute of Monday, and as tired as this. */
  const inBedSince = (minute: number, level: number): GameState =>
    at(
      only(longStay(2), "work", {
        ...asleepSince(MONDAY + minute),
        tired: { ...asleepSince(MONDAY + minute).tired, level },
      }),
      MONDAY + minute + 1,
    )
  const monday = (start: GameState, to: number) =>
    until(world, start, (state) => minutesOf(state) >= MONDAY + to, {
      latest: MONDAY + to + 5,
    })

  it.each([6.9, 7.6, 8.8])(
    "is slept through if they have only just gone to bed, at %d",
    (hour) => {
      const day = monday(inBedSince(hour * HOUR, full), 14 * HOUR)
      for (const {
        guests: [guest],
      } of day) {
        expect(guest).toMatchObject({ doing: "sleeping", plan: "stay" })
        expect(guest.outing).toBeUndefined()
      }
      // Nothing is drawn for them meanwhile.
      expect(day.at(-1)!.random).toBe(day[0].random)
      const evening = monday(day.at(-1)!, 20 * HOUR)
      expect(evening.at(-1)!.guests[0].abed).toBeUndefined()
      for (const { guests } of evening)
        expect(isOnOuting(guests[0])).toBe(false)
    },
  )

  it("rings once for who can get up, and they stay up, however tired", () => {
    const day = monday(inBedSince(7 * HOUR, sleepsThrough), 17 * HOUR)
    const guests = day.map(({ guests: [guest] }) => guest)
    const woke = guests.findIndex(({ abed }) => !abed)
    expect(minutesOf(day[woke])).toBeLessThan(MONDAY + 8 * HOUR)
    for (const guest of guests.slice(woke)) expect(isAsleep(guest)).toBe(false)
    expect(guests.at(-1)!.plan).toBe("out")
    const outings = guests.flatMap(({ outing }) => outing ?? [])
    expect(new Set(outings).size).toBe(1)
    // So does who has the worst of nights.
    expect(sleepsThrough + sleptBadly.to).toBeLessThan(bedFrom)
  })
})

describe("what a guest decides for a day", () => {
  const SEEDS = Array.from({ length: 30 }, (_, seed) => seed)
  const guestsOf = (states: readonly GameState[]) =>
    states.map(({ guests: [guest] }) => guest)

  /** Up at 4 AM, and tired enough for bed five minutes later. */
  const lateToBed = (purpose: PurposeId, day: number, seed: number) => {
    const { evening, bedFrom, byDay } = CONFIG.tiredness
    const { rises } = awakeSince(0).tired
    // The more they still tire by night, the more they do by day on top of it.
    const minutes = Math.ceil((2 * (bedFrom - byDay)) / evening)
    const start = day * DAY + newDay - minutes
    const { tired } = awakeSince(start)
    const level = bedFrom - 5 * rises - minutes * (rises + evening)
    const { guests, ...game } = only(longStay(seed), purpose, {
      ...{ doing: "reading", busyUntil: 9 * DAY, hungover: undefined },
      tired: { ...tired, level },
    })
    const [{ hungover: _, ...guest }] = guests.map(outOfBed)
    void _
    const late = at({ ...game, guests: [guest] }, start)
    const states = until(
      world,
      late,
      (state) => minutesOf(state) >= day * DAY + 19 * HOUR,
      { latest: day * DAY + 20 * HOUR },
    )
    expect(guestsOf(states).some(isAsleep)).toBe(true)
    return states
  }

  it("stays so if they sleep some more", () => {
    for (const seed of SEEDS.slice(0, 5)) {
      const outings = guestsOf(lateToBed("party", 1, seed)).flatMap(
        ({ outing }) => outing ?? [],
      )
      expect(outings.length).toBeGreaterThan(0)
      expect(new Set(outings).size).toBe(1)
    }
  })

  it("is open until they are up, if they are off to bed as it begins", () => {
    for (const seed of SEEDS.slice(0, 5)) {
      const guests = guestsOf(lateToBed("vacation", 1, seed))
      for (const { abed, outing } of guests)
        if (abed) expect(outing).toBeUndefined()
      expect(guests.some(({ plan }) => plan === "out")).toBe(true)
    }
    // Who works has slept enough by their alarm.
    const monday = guestsOf(lateToBed("work", 3, 1))
    expect(monday.some(({ plan }) => plan === "out")).toBe(true)
  })

  /** A guest on vacation, asleep until 11 AM, who has decided for the day. */
  const sleepsIn = (change: Partial<Guest>, seed = 2) =>
    at(
      only(longStay(seed), "vacation", {
        ...{ ...asleepUntil(DAY + 11 * HOUR), decided: 1, ...change },
      }),
      DAY + 9 * HOUR,
    )

  it("isn't drawn again once they are up, if it was to stay in", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const day = until(
        world,
        sleepsIn({}, seed),
        (state) => minutesOf(state) >= DAY + 17 * HOUR,
        { latest: DAY + 18 * HOUR },
      )
      expect(day.at(-1)!.guests[0].abed).toBeUndefined()
      for (const guest of guestsOf(day)) {
        expect(guest.outing).toBeUndefined()
        expect(isOnOuting(guest)).toBe(false)
      }
    }
  })

  it("is made good late if they slept past it, and they are back as they would be, unless it is too late", () => {
    const outing = { at: DAY + 10 * HOUR, lasts: 5 * HOUR }
    const isGone = ({ guests: [{ plan }] }: GameState) => plan === "out"
    const trip = until(world, sleepsIn({ outing }), isGone, {
      latest: DAY + 13 * HOUR,
    })
    const gone = trip.at(-1)!
    const [left] = timesOf(trip, ({ guests: [{ plan }] }) => plan === "goOut")
    const walk = minutesOf(gone) - left
    expect(minutesOf(gone)).toBeGreaterThan(DAY + 11 * HOUR)
    expect(minutesOf(gone)).toBeLessThan(DAY + 12 * HOUR)
    const { busyUntil } = tick(world, gone, {}).guests[0]
    const late = Math.abs(busyUntil! - (outing.at + walk + outing.lasts))
    expect(late).toBeLessThanOrEqual(CONFIG.outings.again + 5)

    const { atLatest } = purposes.vacation
    const slept = asleepUntil(DAY + atLatest + 5)
    const evening = until(
      world,
      sleepsIn({ outing, ...slept }),
      (state) => minutesOf(state) >= DAY + atLatest + HOUR,
      { latest: DAY + atLatest + 2 * HOUR },
    )
    // They may come down to the lobby.
    for (const guest of guestsOf(evening)) expect(isOnOuting(guest)).toBe(false)
    expect(evening.at(-1)!.guests[0].outing).toBeUndefined()
  })
})
