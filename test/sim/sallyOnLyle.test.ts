import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { GLOATS, GRUMBLES } from "@/src/sim/grumbling"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { isSaidBy } from "@/src/sim/speech"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt } from "@/src/sim/world"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"
import { frozenTick } from "./frozen"
import { LYLES_DAY as day, minuteOf, morning, playDay } from "./lylesDay"
import { withMess } from "./sallysDay"
import { HOUR } from "./saturday"
import { PRESS } from "./states"

const { gloatsUntil } = CONFIG.handyman
const inLobby = { id: "ann", place: world.desk }
const upstairs = {
  id: "ann",
  place: world.rooms.hallway.markers["room-2-door"],
}
/** The morning with him hired from and until these days, and a full day for her. */
const start = (hired: readonly number[], player = inLobby): GameState => {
  const early = withMess(morning(), ["room-1"])
  return {
    ...early,
    handyman: { hired, random: 1, day: day - 1 },
    extras: { ...early.extras, fullDays: [day - 1] },
    players: [player],
  }
}
const saysOf = ({ maid }: GameState) => maid.here?.says
/** All that she says, each time she does. */
const saidIn = (states: readonly GameState[]) => {
  const all = states.flatMap((state) => saysOf(state) ?? [])
  return all.filter(
    ({ since }, i) => all.findIndex((each) => each.since === since) === i,
  )
}
const linesIn = (states: readonly GameState[]) =>
  saidIn(states).map(({ line }) => line)
const isGloat = (line: LineId) => GLOATS.some((each) => each === line)

const hiredNow = playDay(start([day]), 13 * HOUR)
/** The same, with somebody in every room that she goes to. */
const followed = (from: GameState, until: number) => {
  const states = [from]
  while (minuteOf(states.at(-1)!) < until) {
    const state = states.at(-1)!
    const { here } = state.maid
    const room = here && !here.through && world.rooms[roomAt(world, here.place)]
    const place = room ? middleOf(room.floors[0]) : world.desk
    states.push(tick(world, { ...state, players: [{ id: "ann", place }] }, {}))
  }
  return states
}
const letGo = followed(start([day - 1, day]), 16 * HOUR)

describe("what Sally thinks of Lyle", () => {
  it("is said as she comes in on the first day that he is hired for", () => {
    expect(linesIn(hiredNow)[0]).toBe("hiredLyle")
    expect(linesIn(hiredNow).some(isGloat)).toBe(false)
    const { place } = hiredNow.find(saysOf)!.maid.here!
    const [first, next] = hiredNow.filter(saysOf)
    expect(first.maid.here!.place).toEqual(place)
    expect(next.maid.here!.place).toEqual(place)
  })

  it("isn't said again on the days after it", () => {
    const later = playDay(start([day - 1]), 10 * HOUR)
    expect(linesIn(later)).not.toContain("hiredLyle")
    expect(linesIn(later)).not.toContain("gotRidOfLyle")
  })

  it("is said after what else has changed, if anything has", () => {
    const both = start([day])
    const { tells } = playDay(
      { ...both, extras: { ...both.extras, coffeeBreaks: [day] } },
      CONFIG.bedtime.wakeAt + 5,
    ).at(-1)!.maid
    expect(tells).toEqual(["coffeeBreaks", "lyle"])
  })
})

describe("the morning on which Lyle is let go", () => {
  it("has her say so as she comes in, and then again and again until noon", () => {
    const said = saidIn(letGo)
    expect(said[0].line).toBe("gotRidOfLyle")
    const gloats = said.filter(({ line }) => isGloat(line))
    expect(gloats.length).toBeGreaterThanOrEqual(3)
    expect(new Set(gloats.map(({ line }) => line)).size).toBeGreaterThan(1)
    const last = letGo.findLast(({ step }) => step === gloats.at(-1)!.since)!
    expect(minuteOf(last)).toBeLessThan(gloatsUntil)
    // One is over before the next.
    said.slice(1).forEach((each, i) => {
      expect(isSaidBy(said[i], each.since, CONFIG)).toBe(true)
      expect(each.line).not.toBe(said[i].line)
    })
    for (const state of letGo) expect(stateOf(state, world)).toBe(state)
  })

  it("is quiet for who isn't where she is", () => {
    const alone = playDay(start([day - 1, day], upstairs), 9 * HOUR)
    const inHall = alone.filter(saysOf)
    for (const { maid } of inHall)
      expect(maid.here!.place.y).toBeLessThan(
        world.rooms.hallway.y + world.rooms.hallway.height,
      )
    const far = { id: "ann", place: world.wayOut! }
    const nobody = playDay(
      {
        ...start([day - 1, day]),
        players: [{ ...far, inBed: day }],
      },
      9 * HOUR,
    )
    expect(saidIn(nobody)).toEqual([])
  })

  it("doesn't keep her from her work", () => {
    const usual = followed(start([]), 16 * HOUR).at(-1)!
    expect(letGo.at(-1)!.litter).toEqual(usual.litter)
  })

  it("has nothing else for who speaks to her, and that is over by the afternoon", () => {
    const isByHer = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap?.kind ===
      "chat"
    const beside = (state: GameState): GameState => ({
      ...state,
      maid: {
        ...state.maid,
        here: { place: state.maid.here!.place, room: "room-1" },
      },
      players: [{ id: "ann", place: state.maid.here!.place }],
    })
    const answerAt = (from: number) => {
      const quiet = letGo.find(
        (state) =>
          minuteOf(state) > from &&
          state.maid.here &&
          !state.maid.here.through &&
          isByHer(beside(state)),
      )!
      return saysOf(frozenTick(world, beside(quiet), { ann: PRESS }))!.line
    }
    expect(GLOATS).toContain(answerAt(10 * HOUR))
    const { working, smoking } = GRUMBLES
    expect([...working, ...smoking]).toContain(answerAt(gloatsUntil + 5))
  })
})

describe.each(LOCALES)("what she calls people, in %s", (locale) => {
  const words = createWords(locale)
  const about = { bill: 0, wrong: null, room: "" }
  const hon = { en: /\bhon\b/i, es: /\bcielo\b/i }[locale]
  const text = (line: LineId) => words.line(line, about)

  it("is hon for players also as she speaks of him", () => {
    for (const line of ["hiredLyle", "gotRidOfLyle", ...GLOATS] as const) {
      expect(text(line)).toMatch(hon)
      expect(DIALOGUE[line].choices).toEqual([])
    }
  })
})
