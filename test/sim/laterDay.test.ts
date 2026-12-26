import { describe, expect, it } from "vitest"
import { isRinging } from "@/src/sim/alarmClocks"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { chillyFor } from "@/src/sim/cold"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { isLoose } from "@/src/sim/mice"
import { innWorld as world } from "@/src/sim/rooms"
import { STORY_NAMES } from "@/src/sim/stories/tryOut"
import { strayOf } from "@/src/sim/sleepwalking"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { takingTrain } from "@/src/sim/train"
import { isTrevorOut } from "@/src/sim/trevor"
import { isSearchedFor } from "@/src/sim/vanished"
import { forecastFor } from "@/src/sim/weather"
import { minutesOf } from "./saturday"

const players = ["ann", "bob"]
const { fromDay } = CONFIG.troubles

/** What each event is about, once it has begun. */
const ABOUT: Readonly<Record<string, (state: GameState) => boolean>> = {
  mouse: ({ mice }) => Object.values(mice).some(isLoose),
  "goose-returns": ({ gooseReturns }) => gooseReturns !== null,
  hen: ({ hen }) => hen?.bird !== undefined,
  bees: ({ bees }) => bees !== undefined,
  raccoon: ({ raccoon }) => raccoon !== undefined,
  // It rustles in the evening before the mouse comes.
  "mouse-rubbish": ({ guests }) =>
    guests.some(({ says }) => says?.line === "binRustles"),
  trevor: isTrevorOut,
  "coffee-envy": ({ troubles }) => troubles.envy !== undefined,
  edgar: ({ guests }) => guests.some(({ onCall }) => onCall),
  hiccups: ({ guests }) => guests.some(({ hiccups }) => hiccups),
  alarms: ({ clocks }) => clocks?.all.some(isRinging) ?? false,
  "stuck-bell": ({ bell }) => bell !== null,
  choir: ({ choir }) => choir !== undefined,
  "wont-leave": ({ guests }) =>
    guests.some(({ wontLeave }) => wontLeave === "holdsOut"),
  vanished: isSearchedFor,
  "fake-plumber": ({ guests }) =>
    guests.some(({ plan, plumber }) => plumber && plan === "wait"),
  valuer: ({ valuer }) => valuer?.here?.began !== undefined,
  inspector: ({ inspector }) => (inspector?.seen.length ?? 0) > 0,
  reviewer: ({ guests }) => guests.some(({ reviews }) => reviews),
  // They leave in the evening, and sing only on the morning after.
  "two-singers": ({ guests }) => guests.some(({ duet }) => duet),
  "early-guest": ({ guests }) => guests.some(({ early }) => early),
  cold: (state) => chillyFor(state, CONFIG) !== undefined,
  bat: ({ bat }) => bat !== null,
  dog: ({ dog }) => dog !== undefined,
  skunk: ({ skunk }) => skunk !== undefined,
  reservation: ({ guests }) => guests.some(({ bids }) => bids),
  "double-booked": ({ guests }) => guests.some(({ claims }) => claims),
  ostranders: ({ guests }) => guests.some(({ named }) => named === "neil"),
  // The next who checks out is in a hurry.
  "wrong-hook": ({ troubles }) => troubles.hurry === true,
  "locked-in": ({ lockedIn }) => lockedIn !== null,
  "room-numbers": ({ numbers }) => Object.keys(numbers).length > 0,
  "not-speaking": ({ feud }) => feud !== null,
  "tour-bus": ({ bus }) => (bus?.riders.length ?? 0) > 0,
  "nap-convention": ({ nap }) => nap !== null,
  "surprise-party": ({ party }) => party !== null,
  wedding: ({ wedding }) => wedding !== null,
  geyser: ({ geyser }) => geyser !== undefined,
  ring: ({ ring }) => ring !== null,
  "hot-water": ({ players }) =>
    players.some(({ said }) => said?.choice === "hotWaterForTwo"),
  foam: ({ foam }) => foam !== null,
  "walking-washer": ({ walker }) => walker !== undefined,
  "roof-leaks": ({ leaks }) => Object.keys(leaks).length > 0,
  // The report of the evening before warns of it.
  train: (state) =>
    takingTrain(state, todayOf(state, CONFIG) + 1, CONFIG).length > 0,
  clocks: ({ guests }) => guests.some(({ hourOff }) => hourOff),
  smoke: ({ smoke }) => smoke !== null,
  seance: ({ seance }) => seance !== undefined,
  "snowball-fight": ({ snowFight }) => snowFight !== undefined,
  "storm-in": ({ stormIn }) => stormIn !== null,
  sleepwalker: (state) => strayOf(state) !== undefined,
  toddler: ({ toddler }) => toddler !== undefined,
  "broken-bed": ({ brokenBed }) => brokenBed !== null,
  thief: ({ guests }) => guests.some(({ thief }) => thief !== undefined),
  shoe: ({ shoe }) => shoe !== null,
  priscilla: ({ priscilla }) => priscilla !== undefined,
  bob: ({ strayBob }) => strayBob !== undefined,
  "night-cheese": ({ guests }) =>
    guests.some(({ cheese }) => cheese?.does === "eats"),
  "other-lobby": ({ otherLobby }) => otherLobby !== undefined,
  box: ({ mother }) => mother?.look !== undefined,
}

describe("a game that begins on a later day", () => {
  const begun = laterDay(world, { seed: 1, players, event: "mouse" })

  it("is one like any other, with guests, on the first dry day", () => {
    expect(stateOf(begun, world)).toBe(begun)
    expect(begun.players.map(({ id }) => id)).toEqual(players)
    const today = todayOf(begun, CONFIG)
    expect(today).toBeGreaterThanOrEqual(fromDay)
    expect(forecastFor(today, CONFIG)).toBeNull()
    expect(begun.guests.length).toBeGreaterThan(1)
    for (const { checksOut } of begun.guests)
      expect(checksOut).toBeGreaterThanOrEqual(today)
  })

  it("begins shortly before the event does", () => {
    const [{ at }] = begun.troubles.due
    let state = begun
    while (!Object.values(state.mice).some(isLoose)) {
      expect(minutesOf(state)).toBeLessThan(at)
      state = tick(world, state, {})
    }
    expect(state.step - begun.step).toBeLessThan(60 * CONFIG.stepsPerSecond)
  })

  it("is on the day that is asked for", () => {
    const day = fromDay + 4
    const later = laterDay(world, { seed: 1, players, event: "mouse", day })
    expect(stateOf(later, world)).toBe(later)
    expect(todayOf(later, CONFIG)).toBe(day)
  })

  const sallys = STORY_NAMES.filter((name) => name.startsWith("sally"))
  it.each(sallys)("can be saved as it begins before %s", (event) => {
    const state = laterDay(world, { seed: 1, players, event })
    expect(stateOf(state, world)).toBe(state)
  })

  it("has nothing left of the first day", () => {
    expect(Object.values(begun.mice).some(isLoose)).toBe(false)
    expect(begun.goose).toBe("gone")
    expect(begun.closedRooms).toEqual([])
  })

  it.each(LATER_EVENTS)("soon comes to what $id is about", ({ id }) => {
    let state = laterDay(world, { seed: 1, players, event: id })
    expect(stateOf(state, world)).toBe(state)
    const { step } = state
    while (!ABOUT[id](state)) {
      // Three minutes for whoever tries it out
      expect(state.step - step).toBeLessThan(180 * CONFIG.stepsPerSecond)
      state = tick(world, state, {})
    }
    expect(stateOf(state, world)).toBe(state)
  })

  it.each([
    ["fake-plumber", false],
    ["real-plumber", true],
  ])("begins with a plumber who is a %s, if asked to", (event, isReal) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const state = laterDay(world, { seed, players, event })
      expect(stateOf(state, world)).toBe(state)
      const plumbers = state.guests.flatMap(({ plumber }) => plumber ?? [])
      expect(plumbers.map((each) => each.isReal)).toEqual([isReal])
      // For whom he can make it worse
      expect(state.guests.some(({ room }) => room !== null)).toBe(true)
    }
  })
})
