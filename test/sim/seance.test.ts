import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { isPowerOut } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { SEANCE_LINES } from "@/src/sim/seance"
import { seatWith } from "@/src/sim/seats"
import type { GameState, Guest } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { createWords } from "@/src/ui/words"
import { minutesToWalk } from "@/src/sim/ways"
import { whereItGoes } from "@/src/sim/whereTo"
import { DAY, minutesOf } from "./saturday"
import { guestOf, HOLD, PRESS, TAP } from "./states"

const { seance: rules } = CONFIG.troubles
const LOBBY = roomAt(world, world.desk)

/** Every state from one until something is so. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
): GameState[] => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > 6000) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
const last = (...args: Parameters<typeof until>) => until(...args).at(-1)!
const withAnn = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === "ann" ? { ...each, place } : each,
  ),
})
const reasonsIn = (state: GameState, ids: readonly string[]) =>
  ids.map((id) => reasonsOf(guestOf(state, id), CONFIG))
const idsIn = ({ seance }: GameState) =>
  seance!.circle.map(({ guest }) => guest)
const sitting = (state: GameState) =>
  idsIn(state).filter((id) => guestOf(state, id).plan === "sit")
const isLoose = ({ seance }: GameState) => seance?.loose !== undefined

const players = ["ann", "bob"]
const before = laterDay(world, { seed: 1, players, event: "seance" })
const begun = last(before, ({ seance }) => seance !== undefined)
const gathered = last(begun, (state) => sitting(state).length >= rules.least)
const loose = last(gathered, isLoose)
const atBox: Place = {
  x: world.fuseBox!.x + world.fuseBox!.width / 2,
  y: world.fuseBox!.y + world.fuseBox!.height + CONFIG.playerHalfSize + 1,
}
/** Beside somebody who sits in the circle. */
const besideOne = (state: GameState): Place =>
  seatWith(world, guestOf(state, sitting(state)[0]).seat)!.beside
const taken = tick(world, withAnn(gathered, gathered.seance!.teeth.at), {
  ann: TAP,
})

describe("a séance", () => {
  it("begins on the evening that is asked for, and is a state like any other", () => {
    expect(before.seance).toBeUndefined()
    expect(minutesOf(begun)).toBeGreaterThanOrEqual(before.troubles.due[0].at)
    for (const state of [before, begun, gathered, loose, taken])
      expect(stateOf(state, world)).toBe(state)
  })

  it("has a few guests come down and sit in the lobby", () => {
    const { circle } = begun.seance!
    expect(circle.length).toBeGreaterThanOrEqual(rules.least)
    expect(circle.length).toBeLessThanOrEqual(rules.most)
    for (const id of sitting(gathered))
      expect(roomAt(world, guestOf(gathered, id).place)).toBe(LOBBY)
  })

  it("has who was about to sit down elsewhere hold it from there", () => {
    const [{ guest: id }] = begun.seance!.circle
    const taken = begun.seance!.circle.map(({ seat }) => seat)
    const { id: seat } = world.seats.find(
      (each) =>
        !taken.includes(each.id) &&
        !begun.guests.some((guest) => guest.seat === each.id),
    )!
    const guests = begun.guests.map((guest): Guest => {
      if (guest.id !== id) return guest
      const { doing: _, busyUntil: __, ...up } = guest
      void [_, __]
      return { ...up, plan: "goSit", seat }
    })
    const next = tick(world, { ...begun, guests }, {})
    expect(next.seance!.circle).toContainEqual({ guest: id, seat })
    expect(stateOf(next, world)).toBe(next)
  })

  it("isn't held by too few", () => {
    const [one] = before.guests.filter(({ plan }) => plan === "stay")
    let state: GameState = { ...before, guests: [one] }
    state = {
      ...state,
      keys: Object.fromEntries(
        Object.entries(before.keys).map(([room, key]) => [
          room,
          room === one.room ? key : ("rack" as const),
        ]),
      ),
    }
    const tries = last(state, ({ seanceBy }) => seanceBy !== undefined)
    expect(stateOf(tries, world)).toBe(tries)
    const over = last(tries, ({ seanceBy }) => seanceBy === undefined)
    expect(over.seance).toBeUndefined()
  })

  it("begins later if there are enough by then", () => {
    const ready = until(before, ({ seance }) => seance !== undefined).at(-2)!
    const seanceBy = Math.ceil(minutesOf(ready)) + rules.tries
    // It isn't for the event of the day that it does.
    const troubles = { ...ready.troubles, due: [] }
    const now = tick(world, { ...ready, troubles, seanceBy }, {})
    expect(now.seance).toBeDefined()
    expect(now.seanceBy).toBeUndefined()
  })
})

it("is kept by a save, also with its players the other way round", () => {
  for (const state of [begun, loose, taken])
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  expect(swapPlayers(taken).seance!.teeth.by).toBe("bob")
  expect(swapPlayers(begun).seance).toEqual(begun.seance)
})

describe("the fuses during a séance", () => {
  it("work loose, and the players see it", () => {
    expect(isPowerOut(loose)).toBe(false)
    expect(loose.players.some(({ said }) => said?.choice === "theFuses")).toBe(
      true,
    )
  })

  it("stay in for a while once somebody has pushed them back", () => {
    let state = tick(world, withAnn(loose, atBox), { ann: PRESS })
    state = last(
      state,
      (now) => !isLoose(now),
      () => ({ ann: HOLD }),
    )
    expect(isPowerOut(state)).toBe(false)
    expect(state.step - loose.step).toBeLessThan(rules.fuses.within)
    const again = last(state, isLoose)
    expect(again.step - state.step).toBeGreaterThanOrEqual(
      rules.fuses.every.from,
    )
  })

  it("put the power out if nobody does, which frightens all who are there", () => {
    const ids = sitting(loose)
    const out = last(loose, isPowerOut)
    expect(out.seance).toBeUndefined()
    expect(stateOf(out, world)).toBe(out)
    for (const reasons of reasonsIn(out, ids))
      expect(reasons).toContain("sawGhost")
    // They dare not go up to their rooms for a while, and then do.
    const later = last(out, (state) => state.step === out.step + 200)
    for (const id of ids) expect(guestOf(later, id).plan).toBe("sit")
    const back = last(later, (state) => !isPowerOut(state))
    expect(stateOf(back, world)).toBe(back)
    expect(minutesOf(back) - minutesOf(out)).toBeGreaterThan(rules.darkFor - 2)
    expect(back.lightsBackAt).toBeUndefined()
    last(back, (state) => ids.every((id) => guestOf(state, id).plan !== "sit"))
  })

  it("please all if they hold until it is over", () => {
    const ids = sitting(gathered)
    const { seance } = gathered
    const nearlyOver = {
      ...{ ...gathered, seance: { ...seance!, next: gathered.step + 9999 } },
    }
    const over = last(nearlyOver, (state) => state.seance === undefined)
    expect(minutesOf(over)).toBeGreaterThanOrEqual(seance!.until)
    for (const reasons of reasonsIn(over, ids)) {
      expect(reasons).toContain("goodSeance")
      expect(reasons).not.toContain("sawGhost")
    }
    last(over, (state) => ids.every((id) => guestOf(state, id).plan !== "sit"))
  })
})

it("has nobody whom it frightened ask for another room, as they can't be given one", () => {
  const out = last(loose, isPowerOut)
  const said = out.guests.flatMap(({ says }) => says?.line ?? [])
  expect(said).toContain("wontGoUpYet")
  for (const [locale, asks] of [
    ["en", /another room/i],
    ["es", /otra habitación/i],
  ] as const) {
    const about = { room: "2", bill: 50, wrong: null }
    for (const line of SEANCE_LINES)
      expect(createWords(locale).line(line, about)).not.toMatch(asks)
  }
})

describe("the teeth that make the noises", () => {
  it("chatter out in the inn, but not where the circle is", () => {
    const { at, by } = begun.seance!.teeth
    expect(by).toBeUndefined()
    expect(roomAt(world, at)).not.toBe(LOBBY)
  })

  it("are taken by a player with empty hands, and shown to the circle", () => {
    expect(taken.seance!.teeth.by).toBe("ann")
    const ids = sitting(taken)
    const shown = tick(world, withAnn(taken, besideOne(taken)), { ann: TAP })
    expect(shown.seance).toBeUndefined()
    expect(stateOf(shown, world)).toBe(shown)
    expect(shown.guests.some(({ says }) => says?.line === "areThoseMine")).toBe(
      true,
    )
    for (const reasons of reasonsIn(shown, ids))
      expect(reasons).toContain("goodSeance")
  })

  it("show who holds them where to take them, and else what to see to", () => {
    const { door } = whereItGoes(world, taken, taken.players[0], CONFIG)
    expect(door).not.toBeNull()
    const there = withAnn(taken, besideOne(taken))
    const shown = whereItGoes(world, there, there.players[0], CONFIG)
    expect(shown.door).toBeNull()
    expect(new Set(shown.goals.map(({ id }) => id))).toEqual(
      new Set(sitting(taken)),
    )
    // The fuse box, for as long as the fuses are loose
    const atIt = withAnn(loose, atBox)
    const toBox = whereItGoes(world, atIt, atIt.players[0], CONFIG)
    expect(toBox.goals.map(({ kind }) => kind)).toEqual(["fuses"])
  })

  it("are back where they were once who has them is gone", () => {
    for (const away of ["forGood", "briefly"] as const) {
      const input = { ...TAP, interactPressed: false, away }
      const gone = tick(world, tick(world, taken, { ann: input }), {
        ann: input,
      })
      expect(gone.seance!.teeth).toEqual(gathered.seance!.teeth)
    }
  })
})

it("ends without a fright once nobody is left in the circle", () => {
  const ids = new Set(idsIn(gathered))
  const left = {
    ...gathered,
    guests: gathered.guests.map((guest) =>
      ids.has(guest.id) ? { ...guest, checksOut: 0 } : guest,
    ),
  }
  const gone = tick(
    world,
    { ...left, guests: left.guests.filter(({ id }) => !ids.has(id)) },
    {},
  )
  expect(gone.seance).toBeUndefined()
  expect(isPowerOut(gone)).toBe(false)
})

it("is over with the lights back before that day is", () => {
  const { tries, lasts, darkFor } = rules
  const { comes } = LATER_EVENTS.find(({ id }) => id === "seance")!
  if ("in" in comes || "inRain" in comes)
    throw new Error("It never comes by itself")
  expect(comes.to + tries + lasts + darkFor).toBeLessThan(DAY)
})

it("leaves the time to walk from the circle to the fuse box, and push them in", () => {
  const { within, workSteps } = rules.fuses
  const [{ beside }] = world.seats
  const minutes = minutesToWalk(world, beside, atBox, CONFIG)
  expect(within).toBeGreaterThan(stepsIn(minutes, CONFIG) + workSteps)
})
