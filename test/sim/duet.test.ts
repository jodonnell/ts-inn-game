import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import type { Inputs } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { SONG } from "@/src/sim/singing"
import { lineSteps } from "@/src/sim/speech"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { PRESS } from "./states"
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
