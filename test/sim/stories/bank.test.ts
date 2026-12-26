import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  mortgageOf,
  mortgageOn,
  mortgageDueOn,
  payEvening,
} from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { pickBeat } from "@/src/sim/stories/beats"
import { letterOn } from "@/src/sim/stories/letters"
import { STORY_BEATS } from "@/src/sim/stories/list"
import type { StoryStep } from "@/src/sim/stories/story"
import { renamed } from "@/src/sim/stories/visits"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { at, DAY, HOUR, minutesOf } from "../saturday"
import {
  answered,
  beatIn,
  begun,
  castIn,
  innAt,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  talkedTo,
} from "./playing"

const TODAY = 9
const { asks, leaves, pays, comesIn } = CONFIG.stories.bank
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)
const rich = (state: GameState): GameState => ({ ...state, takenBefore: 1e5 })

describe("Prudence Tull, who writes the letters", () => {
  const come = playedUntil(
    begun("bank-1"),
    (state) => namedIn(state, "prudence")?.plan === "wait",
    60,
  )
  /** In the evening, after letters that got so rude. */
  const evening = (letters?: 1 | 2 | 3): GameState => {
    const stories = { ...come.stories!, ...(letters && { letters }) }
    const there = settledIn(
      { ...come, stories },
      ...(["prudence", "room-1", 19 * HOUR - 1] as const),
    )
    return playedFor(there, 6)
  }

  it("reads one of those that the inn has had, or one all the same", () => {
    expect(namedIn(evening(), "prudence")!.toTell).toBe("prudenceIsHurt")
    expect(namedIn(evening(1), "prudence")!.toTell).toBe("prudenceReadsFirst")
    expect(namedIn(evening(2), "prudence")!.toTell).toBe("prudenceReadsSecond")
    const third = evening(3)
    expect(namedIn(third, "prudence")!.toTell).toBe("prudenceReadsCoops")
    expect(["goSit", "sit"]).toContain(namedIn(third, "prudence")!.plan)
    isRight(third)
  })

  it("stays up in her room for as long as she still waits for something", () => {
    const { reads, goesDownFor } = CONFIG.stories.bank
    const at = TODAY * DAY + reads - 30
    const craving = { level: 0, at, rises: CONFIG.coffee.rises.from }
    const wish = { calledAt: at, craving }
    const there = settledIn(come, "prudence", "room-1", reads - 1, wish)
    const { step } = there
    let state = renamed(there, "prudence", {
      wants: { what: "coffee", since: step },
    })
    isRight(state)
    const until = TODAY * DAY + reads + goesDownFor / 2
    while (minutesOf(state) < until) {
      state = tick(world, state, {})
      expect(namedIn(state, "prudence")!.plan).toBe("stay")
      isRight(state)
    }
    // Once she has it, she goes all the same.
    const guests = state.guests.map(({ wants: _, ...guest }) => {
      void _
      return guest
    })
    const down = playedFor({ ...state, guests }, 5)
    expect(["goSit", "sit"]).toContain(namedIn(down, "prudence")!.plan)
    isRight(down)
  })

  it.each([
    ["itHurt", "hurt"],
    ["tooMild", "mild"],
    ["coopsWereGood", "coops"],
  ] as const)("takes note of it if one says %s", (choice, deed) => {
    const there = evening(3)
    const said = answered(talkedTo(there, namedIn(there, "prudence")!), choice)
    expect(beatIn(said, "bank-1")!.did).toEqual([deed])
  })

  it("remembers the rudest letter that the inn has had", () => {
    const start = { ...innAt(4 * HOUR - 1, { day: TODAY }), paidUp: TODAY - 3 }
    const poor = playedFor(at(start, TODAY * DAY + 4 * HOUR - 1 + DAY), 2)
    expect(poor.stories?.letters).toBe(3)
    const paid = { ...start, paidUp: TODAY }
    const well = playedFor(at(paid, TODAY * DAY + 4 * HOUR - 1 + DAY), 2)
    expect(well.stories?.letters).toBeUndefined()
  })
})

describe("the letters of the bank", () => {
  const inn = (...beats: StoryStep[]) =>
    rich(innAt(22 * HOUR, { past: beats, day: TODAY + 20 }))
  const poorOn = (state: GameState, evenings: number) => ({
    ...{ ...state, takenBefore: 0, paidUp: TODAY + 20 - evenings },
  })
  const letterIn = (state: GameState, day = TODAY + 20) =>
    letterOn(state, day, CONFIG)

  it("go by what she was told", () => {
    const kinds = ([[], ["hurt"], ["mild"], ["coops"]] as const).map((did) =>
      letterIn(poorOn(inn(["bank-1", ...did]), 1)),
    )
    expect(kinds.map((letter) => letter!.id)).toEqual([
      ...["plain1", "gentle1", "cruel1", "long1"],
    ])
    const late = letterIn(poorOn(inn(["bank-1", "hurt"]), 7))
    expect(late!.id).toBe("gentle3")
    expect(letterIn(inn(["bank-1", "hurt"]))).toBeNull()
  })

  it("are printed once she is named, and signed once she is promoted", () => {
    const [named, right] = (["named", "booksRight"] as const).map((how) =>
      letterIn(poorOn(inn(["bank-1", "mild"], ["bank-2"], ["bank-3", how]), 2)),
    )
    expect(named!.id).toBe("printed2")
    expect(right).toMatchObject({ id: "cruel2", isSigned: true })
  })

  it("tell between the lines on which day the director comes, owed or not", () => {
    const evening = begun("bank-2", { past: [["bank-1", "mild"]] })
    const letter = letterIn(rich(evening), TODAY)
    expect(letter).toEqual({ id: "cruelVisit", day: TODAY + comesIn })
    expect(letterIn(rich(evening), TODAY + 1)).toBeNull()
  })

  it("tell on the evening after him how it went", () => {
    const ways = [
      ...(["covered", "named", "booksRight", undefined] as const),
    ].map((how) => {
      const past = [["bank-3", ...(how ? [how] : [])]] as const
      const state = rich(innAt(HOUR * 22, { past, day: TODAY }))
      return letterIn(state, beatIn(state, "bank-3")!.day + 1)!.id
    })
    expect(ways).toEqual([
      ...["afterCovered", "afterNamed", "afterBooks", "afterNothing"],
    ])
  })
})

describe("the day of the director", () => {
  const past = [["bank-1"], ["bank-2"]] as const

  it("is the one in the letter, whatever else could come", () => {
    const state = innAt(12 * HOUR, { past: [], day: TODAY })
    const day = TODAY + comesIn
    const beats = [
      ...[
        { beat: "affair-1", day: TODAY - 6, did: [], over: true },
        { beat: "bank-1", day: TODAY - 4, did: [], over: true },
        { beat: "bank-2", day: TODAY, did: [], over: true },
        // Two days in a row have had a beat, and another has waited for longer.
        { beat: "ida-1", day: day - 1, did: [], over: true },
      ],
    ] as const
    const now = { ...state, stories: { beats } }
    const inn = { ...{ world, state: now, day }, config: CONFIG }
    const pick = pickBeat(STORY_BEATS, day, beats, inn, CONFIG.stories)
    expect(pick?.id).toBe("bank-3")
  })

  it("never brings the inspector or the valuer too", () => {
    const beats = [{ beat: "bank-2", day: TODAY, did: [], over: true }] as const
    const day = TODAY + comesIn
    const start = innAt(12 * HOUR, { day: TODAY })
    for (let random = 1; random < 200; random += 1) {
      const troubles = { ...start.troubles, day: day - 1, random }
      const state = { ...at(start, day * DAY + 5 * HOUR), troubles }
      const { due } = stepTroubles(
        ...([world, { ...state, stories: { beats } }, CONFIG] as const),
      ).troubles
      const ids = due.map(({ id }) => id)
      expect(ids).toContain("bank-3")
      expect(ids).not.toContain("inspector")
      expect(ids).not.toContain("valuer")
    }
  })

  const start = rich(begun("bank-3", { past }))
  const seen = playedUntil(
    start,
    (state) => castIn(state, "crewe")?.does === "sits",
    6 * 60,
  )

  it("has him look at the inn as the inspector does, for no fine", () => {
    const looking = playedUntil(
      start,
      ({ inspector }) => (inspector?.seen.length ?? 0) > 0,
      3 * 60,
    )
    expect(castIn(looking, "crewe")!.place).toEqual(looking.inspector!.place)
    isRight(looking)
    expect(seen.inspector).toBeNull()
    expect(seen.inspections).toEqual(start.inspections)
    isRight(seen)
  })

  /** The evening, at the hour at which he asks. */
  const evening = (state: GameState, filthy = false): GameState => {
    const beats = state.stories!.beats.map((beat) =>
      beat.beat === "bank-3"
        ? { ...beat, did: filthy ? (["filthy"] as const) : [] }
        : beat,
    )
    const now = { ...state, stories: { ...state.stories!, beats } }
    return playedFor(at(now, TODAY * DAY + asks), 0.2)
  }
  const asked = (state: GameState) => talkedTo(state, castIn(state, "crewe")!)
  const how = (state: GameState) => beatIn(state, "bank-3")!.did

  it("has him ask about a file in the evening, and pay for a name", () => {
    const there = asked(evening(seen))
    expect(there.players[0].talk!.line).toBe("creweAsks")
    expect(how(answered(there, "coverForHer"))).toEqual(["covered"])
    expect(how(answered(there, "showBooks"))).toEqual(["booksRight"])
    const named = answered(there, "nameHer")
    expect(how(named)).toEqual(["named"])
    expect(named.rewards?.at(-1)?.amount).toBe(pays)
    isRight(named)
    expect(
      castIn(
        playedUntil(named, (now) => !castIn(now, "crewe")),
        "crewe",
      ),
    ).toBeUndefined()
  })

  it("has the books help only if nothing is owed", () => {
    const poor = { ...evening(seen), takenBefore: 0 }
    const there = asked(playedFor(poor, 0.1))
    expect(there.players[0].talk!.line).toBe("creweAsksOwed")
    expect(how(answered(there, "showBooks"))).toEqual([])
  })

  it("has him ask nothing if the inn is filthy", () => {
    const there = asked(evening(seen, true))
    expect(there.players[0].talk!.line).toBe("creweIsDisgusted")
  })

  it("is over that night, if nobody has said a word", () => {
    const late = playedFor(at(evening(seen), TODAY * DAY + leaves), 0.2)
    expect(castIn(late, "crewe")?.does).toBe("leaves")
    const night = playedUntil(late, (state) => !castIn(state, "crewe"))
    expect(how(night)).toEqual([])
  })
})

describe("the mortgage after the director", () => {
  const paidWith = (did: "covered" | "named" | "booksRight") => {
    const state = rich(
      innAt(22 * HOUR, { past: [["bank-3", did]], day: TODAY }),
    )
    const { day } = beatIn(state, "bank-3")!
    return { state, day }
  }

  it("goes down for good from the next evening on, by how it went", () => {
    for (const [did, parts] of [
      ...([
        ["covered", 3],
        ["booksRight", 6],
      ] as const),
    ]) {
      const { state, day } = paidWith(did)
      const on = (each: number) => mortgageDueOn(state, each, CONFIG)
      expect(on(day)).toBe(mortgageOn(day, CONFIG))
      for (const each of [day + 1, day + 30]) {
        const usual = mortgageOn(each, CONFIG)
        expect(on(each)).toBe(usual - Math.floor(usual / parts))
      }
    }
    const { state, day } = paidWith("named")
    expect(mortgageDueOn(state, day + 1, CONFIG)).toBe(
      mortgageOn(day + 1, CONFIG),
    )
  })

  it("is what the bill asks for, with nothing left over from any evening", () => {
    const { state, day } = paidWith("covered")
    const paid = payEvening(state, day, CONFIG)
    expect(mortgageOf(paid, day + 1, CONFIG).due).toBe(
      mortgageDueOn(state, day + 1, CONFIG),
    )
    const next = payEvening(paid, day + 1, CONFIG)
    expect(mortgageOf(next, day + 1, CONFIG).due).toBe(0)
  })
})

describe("Prudence, once she is covered for", () => {
  it("takes a room for a week to write a novel", () => {
    const past = [["bank-3", "covered"]] as const
    const come = playedUntil(
      begun("bank-4", { past }),
      (state) => namedIn(state, "prudenceWrites")?.plan === "wait",
      60,
    )
    const her = namedIn(come, "prudenceWrites")!
    expect(her.checksOut - her.cameOn).toBe(7)
    const there = settledIn(come, "prudenceWrites", "room-1", 19 * HOUR - 1)
    const later = at(there, minutesOf(there) + 2 * DAY)
    const tells = playedFor(later, 1.5)
    expect(namedIn(tells, "prudenceWrites")!.toTell).toBe("prudenceIsStuck")
    isRight(tells)
  })
})
