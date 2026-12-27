import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { deskOf } from "@/src/sim/standing"
import { interactionsOf } from "@/src/sim/interaction"
import { thingIdOf } from "@/src/sim/keepsakes"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { settle } from "@/src/sim/settle"
import type { GameState } from "@/src/sim/state"
import { pinnedIn } from "@/src/sim/stories/board"
import { IDA_BEATS } from "@/src/sim/stories/ida"
import { cluesOf } from "@/src/sim/stories/panel"
import { middleOf } from "@/src/sim/world"
import { at, DAY, HOUR } from "../saturday"
import {
  answered,
  beatIn,
  begun,
  castIn,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  standingAt,
  talkedTo,
} from "./playing"

const CASE = thingIdOf("suitcase")
const { money } = CONFIG.stories.ida
const ROOMS = Object.keys(world.guestRooms)
const TODAY = 9
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)

/** It with the panel in this room, and she in another or the same, in the evening. */
const visit = (
  beat: "ida-1" | "ida-2" | "ida-3",
  named: "idaFirst" | "idaAgain" | "idaKnowing",
  { panel = ROOMS[2], has = ROOMS[0], minutes = 18 * HOUR } = {},
): GameState => {
  const before = {
    "ida-1": [],
    "ida-2": ["ida-1"],
    "ida-3": ["ida-1", "ida-2"],
  }
  const past = before[beat].map((id) => [id] as [never])
  const begins = begun(beat, { past })
  // As it would have begun with it in there
  const stories = { ...begins.stories!, ida: { room: panel } }
  const comes = IDA_BEATS.find(({ id }) => id === beat)!.start(
    world,
    { ...begins, stories, guests: [], luggage: {} },
    CONFIG,
  )
  const start = playedUntil(
    comes,
    (state) => namedIn(state, named)?.plan === "wait",
    60,
  )
  const { toTell } = namedIn(start, named)!
  const there = settledIn(start, named, has, minutes, {
    toTell,
  })
  return playedFor(there, 0.2)
}
const tellsIn = (
  state: GameState,
  named: "idaFirst" | "idaAgain" | "idaKnowing",
) => namedIn(state, named)?.toTell

/** What a tap does there, and the state after it. */
const tapAt = (state: GameState, place: { x: number; y: number }) => {
  const there = standingAt(state, place)
  const { tap } = interactionsOf(world, there, there.players[0], CONFIG)
  const does = (): GameState => {
    const did = [tap!] as never
    const stepped = [{ player: there.players[0], did, worked: null }]
    return {
      ...{ ...there, ...settle(world, there, stepped, CONFIG) },
      step: there.step + 1,
    }
  }
  return { tap, does }
}
const inFrontOf = (room: string, kind: string) => {
  const { x, y, width, height } = world.rooms[room].furniture.find(
    (each) => each.kind === kind,
  )!
  return { x: x + width / 2, y: y + height }
}
const found = (state: GameState, panel = ROOMS[2]) =>
  tapAt(state, inFrontOf(panel, "wardrobe")).does()
const atDesk = {
  x: middleOf(deskOf(world)!).x,
  y: world.counter!.behind.y + world.counter!.behind.height / 2,
}
const kept = (state: GameState) => tapAt(found(state), atDesk).does()

describe("what Ida Thripp remembers", () => {
  it("leaves some rooms and not others each time, and in the end the one", () => {
    for (const about of ["isNear", "isSunny"] as const) {
      const [yes, no] = [true, false].map((so) =>
        ROOMS.filter((room) => cluesOf(world, room, CONFIG)[about] === so),
      )
      expect(yes.length).toBeGreaterThan(0)
      expect(no.length).toBeGreaterThan(0)
    }
  })

  it.each(ROOMS)(
    "is said so that it leads to %s, whichever room she has",
    (panel) => {
      const { isNear, isSunny } = cluesOf(world, panel, CONFIG)
      const has = ROOMS.find((room) => room !== panel)!
      const about = { panel, has }
      expect(tellsIn(visit("ida-1", "idaFirst", about), "idaFirst")).toBe(
        isNear ? "idaHeardPhone" : "idaHeardNothing",
      )
      expect(tellsIn(visit("ida-2", "idaAgain", about), "idaAgain")).toBe(
        isSunny ? "idaSawSun" : "idaSawNoSun",
      )
      const third = visit("ida-3", "idaKnowing", about)
      expect(tellsIn(third, "idaKnowing")).toBe("idaKnowsRoom")
      isRight(third)
    },
  )

  it("comes back to her at once if she has the room itself", () => {
    const [panel] = ROOMS
    const there = visit("ida-2", "idaAgain", { panel, has: panel })
    expect(tellsIn(there, "idaAgain")).toBe("idaKnowsWall")
  })

  it("goes by a room that is open", () => {
    const start = begun("ida-1")
    expect(ROOMS).toContain(start.stories!.ida!.room)
    expect(start.closedRooms).not.toContain(start.stories!.ida!.room)
  })
})

describe("the suitcase behind the wardrobe", () => {
  const evening = visit("ida-1", "idaFirst")

  it("is found by who looks there, and nowhere else", () => {
    const { tap } = tapAt(evening, inFrontOf(ROOMS[2], "wardrobe"))
    expect(tap).toEqual({ kind: "findThing", id: CASE, room: ROOMS[2] })
    const other = tapAt(evening, inFrontOf(ROOMS[3], "wardrobe")).tap
    expect(other?.kind).not.toBe("findThing")
    const has = found(evening)
    expect(has.keepsakes[CASE]).toMatchObject({ kind: "carried" })
    isRight(has)
    // There is only one.
    const again = standingAt(
      { ...has, keepsakes: { [CASE]: { kind: "floor", ...world.desk } } },
      world.desk,
    )
    const { tap: second } = tapAt(again, inFrontOf(ROOMS[2], "wardrobe"))
    expect(second?.kind).not.toBe("findThing")
  })

  it("can be given to her as it is", () => {
    const has = found(evening)
    const given = tapAt(has, namedIn(has, "idaFirst")!.place).does()
    expect(given.keepsakes).toEqual({})
    expect(namedIn(given, "idaPacked")?.says?.line).toBe("idaGetsCase")
    expect(given.stories!.ida).toMatchObject({ case: "hers" })
    isRight(given)
  })

  it("can be opened at the desk, and she gets it all the same", () => {
    const shut = kept(evening)
    expect(shut.players[0].talk).toMatchObject({ line: "caseIsShut" })
    isRight(shut)
    const waits = playedFor(shut, 0.2)
    expect(waits.stories!.ida!.case).toBe("desk")
    const inside = answered(waits, "openIt")
    const poor = answered(inside, "takeMoney")
    expect(poor.rewards?.at(-1)?.amount).toBe(money)
    expect(poor.stories!.ida!.lacks).toBe("money")
    isRight(poor)
    const hers = playedUntil(
      poor,
      (state) => state.stories!.ida!.case === "hers",
      60,
    )
    expect(namedIn(hers, "idaPoor")).toBeDefined()
    const light = answered(inside, "binLetter")
    expect(light.rewards).toBeUndefined()
    expect(light.stories!.ida!.lacks).toBe("letter")
    const other = playedUntil(
      light,
      (state) => state.stories!.ida!.case === "hers",
      60,
    )
    expect(namedIn(other, "idaLight")).toBeDefined()
    expect(answered(waits, "leaveItShut").stories!.ida).not.toHaveProperty(
      "lacks",
    )
  })

  it("waits at the desk for her next visit if it is still about", () => {
    const later = playedFor(
      at(
        { ...found(evening), guests: [], luggage: {} },
        (TODAY + 1) * DAY + 13 * HOUR,
      ),
      1,
    )
    expect(later.keepsakes).toEqual({})
    expect(later.stories!.ida!.case).toBe("desk")
    expect(beatIn(later, "ida-1")!.over).toBe(true)
  })
})

describe("what Ida takes for it meanwhile", () => {
  const evening = { ...visit("ida-1", "idaFirst"), takenBefore: 100 }
  const morning = playedFor(at(evening, (TODAY + 1) * DAY + 8 * HOUR), 0.2)
  const noon = (state: GameState) =>
    playedFor(
      at({ ...state, guests: [], luggage: {} }, (TODAY + 1) * DAY + 13 * HOUR),
      0.2,
    )
  const cost = CONFIG.stories.ida.costs

  it("is given back if she is asked, and else has to be bought anew", () => {
    const her = namedIn(morning, "idaFirst")!
    expect(her.toTell).toBe("idaHasCup")
    const asked = talkedTo(morning, her)
    const back = answered(asked, "askBack")
    expect(moneyOf(noon(back))).toBe(moneyOf(morning))
    expect(moneyOf(noon(answered(asked, "letHerKeep")))).toBe(
      moneyOf(morning) - cost,
    )
    expect(moneyOf(noon(morning))).toBe(moneyOf(morning) - cost)
  })
})

describe("how it ends for Ida", () => {
  const evening = visit("ida-2", "idaAgain")
  const has = found(evening)
  const given = tapAt(has, namedIn(has, "idaAgain")!.place).does()
  const lacking = (lacks?: "money" | "letter"): GameState => ({
    ...given,
    guests: given.guests.map((guest) =>
      guest.named === "idaPacked"
        ? {
            ...guest,
            named:
              lacks === "money" ? "idaPoor" : lacks ? "idaLight" : "idaPacked",
          }
        : guest,
    ),
    stories: {
      ...given.stories!,
      ida: { ...given.stories!.ida!, ...(lacks && { lacks }) },
    },
  })
  /** She has paid, and is on her way out. */
  const leaving = (state: GameState): GameState => {
    const morning = at(state, (TODAY + 1) * DAY + 9 * HOUR)
    const [her] = morning.guests.filter(({ named }) => named?.startsWith("ida"))
    const { doing: _, toTell: __, ...rest } = her
    void [_, __]
    const out = {
      ...rest,
      room: null,
      plan: "leave",
      place: world.desk,
    } as const
    const keys = { ...morning.keys, [her.room!]: "rack" } as const
    return { ...morning, keys, luggage: {}, guests: [out] }
  }
  const kinds = (state: GameState, day: number) =>
    pinnedIn(at(state, day * DAY), CONFIG).map(({ line }) => line)

  it("has her sit down with the case, ask for the bus, and be off", () => {
    const sits = playedUntil(
      leaving(lacking()),
      (state) => castIn(state, "ida")?.does === "sits",
    )
    expect(sits.keepsakes[CASE]).toEqual({ kind: "carried", by: "ida" })
    // What she has just said at the desk isn't cut short.
    const says = { line: "idaPaysPacked", since: 1 } as const
    const paid = leaving(lacking())
    const talks = {
      ...paid,
      guests: paid.guests.map((her) => ({ ...her, says })),
    }
    const up = playedFor(talks, 0.1)
    expect(castIn(up, "ida")?.says?.line).toBe("idaPaysPacked")
    isRight(sits)
    const asked = answered(talkedTo(sits, castIn(sits, "ida")!), "busIsOutside")
    const off = playedUntil(asked, (state) => !castIn(state, "ida"))
    expect(off.keepsakes).toEqual({})
    isRight(off)
    // Also if nobody says a word
    const alone = playedUntil(sits, (state) => !castIn(state, "ida"))
    expect(alone.keepsakes).toEqual({})
    expect(kinds(off, TODAY + 90)).toEqual(["cardFromSea", "cardFromFurther"])
  })

  it("has her go home without a word more if the money is gone", () => {
    const out = playedUntil(
      leaving(lacking("money")),
      ({ guests, stories }) => guests.length === 0 && !stories!.cast,
    )
    expect(kinds(out, TODAY + 90)).toEqual([])
  })

  it("has her go on, and lighter, if it is the letter", () => {
    const sits = playedUntil(
      leaving(lacking("letter")),
      (state) => castIn(state, "ida")?.does === "sits",
    )
    expect(kinds(sits, TODAY + 90)).toEqual(["cardFromSea", "cardFromFurther"])
  })

  it("has her come every other week if it was never found", () => {
    const over = playedFor(
      at(
        { ...visit("ida-3", "idaKnowing"), guests: [], luggage: {} },
        (TODAY + 1) * DAY + 13 * HOUR,
      ),
      0.2,
    )
    expect(beatIn(over, "ida-3")!.over).toBe(true)
    const { comes, every } = CONFIG.stories.ida.regulars
    const after = (days: number, state = over) =>
      namedIn(
        playedFor(at(state, (TODAY + days) * DAY + comes - 1), 1.2),
        "idaRegular",
      )
    expect(after(every)).toBeDefined()
    expect(after(every - 1)).toBeUndefined()
    const ida = { ...over.stories!.ida!, case: "hers" as const, on: TODAY }
    const hers = { ...over, stories: { ...over.stories!, ida } }
    expect(after(every, hers)).toBeUndefined()
  })
})
