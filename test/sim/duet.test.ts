import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import type { Inputs } from "@/src/shared/sim/input"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { SONG } from "@/src/sim/singing"
import { lineSteps } from "@/src/sim/speech"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { withAsked } from "@/src/sim/troubles"
import { roomAt, type Place } from "@/src/sim/world"
import { stepsIn } from "@/src/sim/clock"
import { isOut } from "@/src/sim/outings"
import { stepTwoSingers } from "@/src/sim/twoSingers"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { bothOf, duetWakesBy, NEIGHBORS, nightOfTwo } from "./twoSingers"

/*
 * Two who come home from the same party sing in turns: see duet.ts.
 */

const LOBBY = roomAt(world, world.desk)
const { duet: rules } = CONFIG.singing
const QUIET = duetWakesBy(0)

const isSung = (guest: ReturnType<typeof bothOf>[number]) =>
  guest.says !== undefined && DIALOGUE[guest.says.line].sung !== undefined
const singsAt = (state: GameState) =>
  bothOf(state).map(({ tipsy }) => tipsy?.voice !== undefined)

type Plays = (state: GameState) => Readonly<{ inputs?: Inputs; at?: Place }>
/** Every state until something is so. A player is put where they are to be. */
const play = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  plays: Plays = () => ({}),
  config: Config = QUIET,
): GameState[] => {
  const states = [start]
  for (let state = start; !isSo(state); states.push(state)) {
    if (states.length > 3000) throw new Error("It never came to that")
    const { inputs = {}, at } = plays(state)
    const [ann, ...others] = state.players
    const players = at ? [{ ...ann, place: at }, ...others] : state.players
    state = tick(world, { ...state, players }, inputs, config)
  }
  return states
}
const areInBed = (state: GameState) => bothOf(state).every(isAsleep)
const start = nightOfTwo(world)
const night = play(start, areInBed)

/** Both are in the inn, and sing. */
const areBothIn = (state: GameState) =>
  bothOf(state).every(
    ({ tipsy, place }) =>
      tipsy?.voice && roomAt(world, place) !== roomAt(world, world.wayOut!),
  )
const together = night.find(areBothIn)!
/** The state once a player has asked one of them to keep it down. */
const hush = (state: GameState, who: 0 | 1): GameState =>
  tick(
    world,
    {
      ...state,
      players: state.players.map((player, i) =>
        i === 0 ? { ...player, place: bothOf(state)[who].place } : player,
      ),
    },
    { ann: PRESS },
    QUIET,
  )
/** The player is far from both again. */
const FAR = { at: start.players[0].place }

/** Every line that is sung, in order, and by which of them. */
const sungIn = (states: readonly GameState[]) => {
  const lines = states.flatMap((state) =>
    bothOf(state).flatMap((guest, who) =>
      isSung(guest) ? [{ who, ...guest.says! }] : [],
    ),
  )
  return lines
    .filter(
      (each, i) =>
        i ===
        lines.findIndex(
          (one) => one.since === each.since && one.who === each.who,
        ),
    )
    .toSorted((a, b) => a.since - b.since)
}

describe("two who come home from the same party", () => {
  it("both sing, one after the other, and share the lines of the song", () => {
    const sung = sungIn(night)
    const from = together.step
    const both = sung.filter(({ since }) => since >= from)
    const turns = both.filter(
      (each, i) => i > 0 && each.who !== both[i - 1].who,
    )
    expect(turns.length).toBeGreaterThan(1)
    const home = night.find(
      (state) => singsAt(state).includes(false) && state.step > from,
    )!
    const shared = both.filter(({ since }) => since < home.step)
    shared.slice(1).forEach((each, i) => {
      expect(each.who).not.toBe(shared[i].who)
      const next = SONG.loudly.indexOf(shared[i].line as "sings") + 1
      expect(each.line).toBe(SONG.loudly[next % SONG.loudly.length])
      const isOver = shared[i].since + lineSteps(shared[i].line, CONFIG)
      expect(each.since).toBeGreaterThanOrEqual(isOver)
    })
  })

  it("come in one behind the other, and each ends up in their own bed", () => {
    const cameAt = [0, 1].map((who) =>
      night.findIndex(
        (state) => roomAt(world, bothOf(state)[who].place) === LOBBY,
      ),
    )
    expect(cameAt[1]).toBeGreaterThan(cameAt[0])
    for (const { room, place, tipsy } of bothOf(night.at(-1)!)) {
      expect(roomAt(world, place)).toBe(room)
      expect(tipsy).toBeUndefined()
    }
  })

  it("wake more of those whose doors they pass than one alone", () => {
    expect(rules.wakes).toBeGreaterThan(CONFIG.singing.wakes.loudly)
    const loud = play(start, areInBed, undefined, duetWakesBy(100)).at(-1)!
    const heard = ({ guests }: GameState) =>
      guests.filter(({ heardSinging }) => heardSinging).map(({ room }) => room)
    expect(heard(loud)).toEqual(expect.arrayContaining([...NEIGHBORS]))
    expect(heard(night.at(-1)!)).toEqual([])
  })

  it("is one who takes over from the other, who begins again soon", () => {
    for (const who of [0, 1] as const) {
      const hushed = hush(together, who)
      const other = who === 0 ? 1 : 0
      expect(singsAt(hushed)[who]).toBe(false)
      expect(singsAt(hushed)[other]).toBe(true)
      const after = play(
        hushed,
        (state) => singsAt(state)[who],
        () => FAR,
      )
      const quiet = after.at(-1)!.step - hushed.step
      expect(Math.abs(quiet - rules.beginsAgain)).toBeLessThanOrEqual(2)
      const says = after.flatMap((state) => bothOf(state)[who].says?.line ?? [])
      expect(says).toContain("isTheOther")
      expect(sungIn(after).some((each) => each.who === other)).toBe(true)
    }
  })

  it("are quiet for good once both were asked within that time", () => {
    const one = hush(together, 0)
    const soon = play(
      one,
      ({ step }) => step > one.step + 10,
      () => FAR,
    ).at(-1)!
    const both = hush(soon, 1)
    expect(singsAt(both)).toEqual([false, false])
    const after = play(both, areInBed, () => FAR)
    expect(after.some((state) => singsAt(state).includes(true))).toBe(false)
    expect(
      after.some((state) => bothOf(state)[1].says?.line === "saysSorry"),
    ).toBe(true)
  })

  it("don't begin again while a player walks beside them", () => {
    const hushed = hush(together, 0)
    const walked = play(
      hushed,
      (state) => !bothOf(state)[0].tipsy,
      (state) => ({ at: bothOf(state)[0].place }),
    )
    expect(walked.length).toBeGreaterThan(rules.beginsAgain)
    expect(walked.some((state) => singsAt(state)[0])).toBe(false)
  })

  it("leave one to sing alone, who is quiet once asked, as the other is home", () => {
    const alone = night.find(
      (state) => state.step > together.step && !bothOf(state)[1].tipsy,
    )!
    const hushed = hush(alone, 0)
    const after = play(hushed, areInBed, () => FAR)
    expect(after.some((state) => singsAt(state).includes(true))).toBe(false)
  })

  it("are as they are in a save, and in a state from outside", () => {
    for (const state of [start, together, hush(together, 0), night.at(-1)!]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({ ok: true })
    }
    const guests = start.guests.map((guest) =>
      guest.duet ? { ...guest, duet: { ...guest.duet, back: -1 } } : guest,
    )
    expect(stateOf({ ...start, guests }, world)).toBeNull()
  })
})

describe("two who go out together on a later day", () => {
  const { twoSingers: rules, fromDay } = CONFIG.troubles
  const day = fromDay
  const asked = withAsked(fridayNight(world), "two-singers", day, CONFIG)
  const singersAt = asked.troubles.due[0].at
  /** An evening on which all are up in their rooms, a moment before it is time. */
  const evening = (rooms = 5): GameState => {
    const state = at(fridayNight(world), singersAt - 1)
    const guests = state.guests.slice(0, rooms).map((guest) => ({
      ...{ ...onlyResting(outOfBed(guest)), ...awakeSince(singersAt - 300) },
      ...{ ...atEase, doing: "reading" as const, decided: day },
      ...{ cameOn: 0, checksOut: day + 2 },
    }))
    const keys = Object.fromEntries(
      Object.entries(state.keys).filter(
        ([, by]) =>
          typeof by === "object" && guests.some(({ id }) => id === by.id),
      ),
    )
    const onRack = Object.fromEntries(
      Object.keys(state.keys).map((room) => [room, "rack" as const]),
    )
    const { troubles } = asked
    return { ...state, guests, keys: { ...onRack, ...keys }, troubles }
  }
  const outOf = ({ guests }: GameState) => guests.filter(({ duet }) => duet)
  const start = evening()
  /** The night, by whose end both are in bed again. */
  const states = [start]
  while (
    outOf(states.at(-1)!).length === 0 ||
    !outOf(states.at(-1)!).every(isAsleep)
  ) {
    if (states.length > stepsIn(DAY, CONFIG)) throw new Error("Not in bed")
    states.push(tick(world, states.at(-1)!, {}))
  }

  it("are two of those who stay, who leave at once and have each other", () => {
    const left = states.find((state) => outOf(state).length > 0)!
    expect(minutesOf(left)).toBeGreaterThanOrEqual(singersAt)
    expect(minutesOf(left)).toBeLessThan(singersAt + 1)
    const [one, other, ...more] = outOf(left)
    expect(more).toEqual([])
    expect([one.duet!.with, other.duet!.with]).toEqual([other.id, one.id])
    const isOutBy = (minutes: number) =>
      outOf(states.find((state) => minutesOf(state) >= minutes)!).every(isOut)
    expect(isOutBy(singersAt + 2 * HOUR)).toBe(true)
  })

  it("come back once players are up in the morning, while others sleep", () => {
    const back = states.findIndex((state) =>
      outOf(state).some(({ plan }) => plan === "comeBack"),
    )
    const minutes = minutesOf(states[back]) - (day + 1) * DAY
    expect(minutes).toBeGreaterThan(CONFIG.bedtime.wakeAt)
    expect(minutes).toBeLessThan(rules.back.to + 1)
    const both = states.find(
      ({ guests }) => guests.filter(({ tipsy }) => tipsy?.voice).length === 2,
    )
    expect(both).toBeDefined()
  })

  it("leave their rooms as they are, and aren't told that nobody made them up", () => {
    const { guests } = states.at(-1)!
    for (const guest of outOf({ ...start, guests }))
      expect(guest.notMadeUp ?? guest.madeUp).toBeUndefined()
  })

  it("is right in a save all the time", () => {
    for (const state of states.filter((_, i) => i % 97 === 0))
      expect(stateOf(state, world), `${minutesOf(state)}`).toBe(state)
  })

  it("don't go if fewer than three guests stay, as nobody could be woken", () => {
    const { within } = rules
    const few = play(
      evening(2),
      (state) => minutesOf(state) > singersAt + within,
    )
    expect(outOf(few.at(-1)!)).toEqual([])
    // Nor is it kept that they could have.
    expect(few.some(({ singersGo }) => singersGo !== undefined)).toBe(true)
    expect(few.at(-1)!).not.toHaveProperty("singersGo")
  })

  it("are never one with a name, nor one who is to be surprised", () => {
    const three = evening(3)
    const [neil, birthday] = three.guests
    const goes = (state: GameState) =>
      outOf(stepTwoSingers(state, CONFIG)).length
    const due = { ...three, singersGo: Math.floor(singersAt) + rules.within }
    expect(goes(due)).toBe(2)
    const named = [
      { ...neil, named: "neil" as const },
      ...three.guests.slice(1),
    ]
    const party = { guest: birthday.id, since: three.step, friends: [] }
    expect(goes({ ...due, guests: named, party })).toBe(0)
    expect(goes({ ...due, party })).toBe(2)
    expect(goes({ ...due, guests: named })).toBe(2)
  })

  it("go a bit later if one of them is still busy, but not much later", () => {
    const busy = (until: number) => {
      const start = evening(3)
      const guests = start.guests.map((guest) => ({
        ...guest,
        wants: { what: "towel" as const, since: start.step },
        calledAt: singersAt - 1,
      }))
      const plays = play(
        { ...start, guests },
        (state) => minutesOf(state) > until,
      ).at(-1)!
      const free = plays.guests.map(({ wants: _, ...guest }) => {
        void _
        return guest
      })
      return tick(world, { ...plays, guests: free }, {}, QUIET)
    }
    expect(outOf(busy(singersAt + 10))).toHaveLength(2)
    expect(outOf(busy(singersAt + rules.within))).toEqual([])
  })

  it.each([1, 2, 3])("can be tried out in an inn with others: %i", (seed) => {
    const options = { seed, players: ["ann"], event: "two-singers" }
    const begun = laterDay(world, options)
    expect(stateOf(begun, world)).toBe(begun)
    const [{ at: due }] = begun.troubles.due
    const goes = play(
      begun,
      (state) =>
        outOf(state).length > 0 || minutesOf(state) > due + rules.within,
    ).at(-1)!
    expect(outOf(goes)).toHaveLength(2)
    expect(goes.guests.length).toBeGreaterThan(2)
  })

  it("may go for a while, which a save keeps", () => {
    const waits = play(
      evening(2),
      ({ singersGo }) => singersGo !== undefined,
    ).at(-1)!
    expect(waits.singersGo).toBe(singersAt + rules.within)
    expect(stateOf(waits, world)).toBe(waits)
    const read = readSave(writeSave(waits), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { singersGo: waits.singersGo },
    })
    expect(stateOf({ ...waits, singersGo: -1 }, world)).toBeNull()
  })
})
