import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CLUES, cluesOf, type ClueId } from "@/src/sim/clues"
import { CONFIG } from "@/src/sim/config"
import { isRemark, REMARKS } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"
import { dyingForOne } from "./coffeeTime"
import { guestIn, morning, ROOM } from "./downstairs"
import { DAY, HOUR, until } from "./saturday"
import { awakeSince, wornOut } from "./tired"

/*
 * What guests say in passing that gives a clue to what they are like: see clues.ts.
 */

const { restless, clues, coffee } = CONFIG
const NOON = 12 * HOUR
/** The kinds of clue of somebody who is ordinary, rested and at ease, but for this. */
const kindsOf = (change: Partial<Guest>, minutes = NOON) => {
  const guest = guestIn(
    morning({
      minutes,
      change: { plan: "goSit", doing: undefined, ...change },
    }),
  )
  const lines = cluesOf(guest, minutes, CONFIG)
  return (Object.keys(CLUES) as ClueId[]).filter((id) =>
    CLUES[id].some((line) => lines.includes(line)),
  )
}
const early = clues.earlyUntil - HOUR
const late = clues.lateFrom + HOUR
const SATURDAY = DAY

describe("the clues of a guest in passing", () => {
  it("are none for who is ordinary, and wants nothing", () => {
    expect(kindsOf({})).toEqual([])
    expect(kindsOf({}, early)).toEqual([])
  })

  it("are of the hour, for who is lively then", () => {
    expect(kindsOf({ trait: "earlyBird" }, early)).toEqual(["upEarly"])
    expect(kindsOf({ trait: "earlyBird" })).toEqual([])
    for (const trait of ["nightOwl", "partyAnimal"] as const) {
      const fresh = { trait, ...awakeSince(NOON) }
      // Also once it is past midnight
      for (const minutes of [late, DAY + HOUR])
        expect(kindsOf(fresh, minutes)).toEqual(["upLate"])
      expect(kindsOf({ trait }, early)).toEqual([])
    }
  })

  it("are of how tired they are, and then they aren't lively", () => {
    expect(kindsOf(wornOut)).toEqual(["tired"])
    expect(kindsOf({ ...wornOut, trait: "earlyBird" }, early)).toEqual([
      "tired",
    ])
    expect(kindsOf({ ...wornOut, trait: "nightOwl" }, late)).toEqual(["tired"])
  })

  it("are of nothing but a hangover, for who has one, and of a coffee", () => {
    const ill = {
      purpose: "party",
      trait: "earlyBird",
      hungover: true,
    } as const
    expect(kindsOf({ ...ill, ...wornOut, plan: "goOut" }, early)).toEqual([
      "hungover",
    ])
    expect(kindsOf({ ...ill, ...dyingForOne(NOON) })).toEqual([
      "hungover",
      "wantsCoffee",
    ])
  })

  it("are of their work, on the way there and back", () => {
    const works = { purpose: "work" } as const
    expect(kindsOf({ ...works, plan: "goOut" })).toEqual(["offToWork"])
    expect(kindsOf({ ...works, plan: "comeBack" })).toEqual(["backFromWork"])
    // On a free day they only go for a walk.
    for (const plan of ["goOut", "comeBack"] as const)
      expect(kindsOf({ ...works, plan }, SATURDAY + NOON)).toEqual([])
    const shift = { from: 9 * HOUR, until: NOON }
    const inLobby = { ...works, worksHere: true, shift } as const
    expect(kindsOf({ ...inLobby, plan: "goUp" })).toEqual(["backFromWork"])
    expect(kindsOf({ ...inLobby, plan: "goUp" }, NOON - HOUR)).toEqual([])
  })

  it("are of what else they are here for, but not as they leave for good", () => {
    const away = { purpose: "vacation" } as const
    for (const plan of ["goOut", "comeBack", "goSit"] as const)
      expect(kindsOf({ ...away, plan })).toEqual(["onVacation"])
    expect(kindsOf({ ...away, plan: "leave" })).toEqual([])
    const party = { purpose: "party" } as const
    expect(kindsOf({ ...party, plan: "goOut" })).toEqual(["offToParty"])
    expect(kindsOf({ ...party, plan: "goSit" })).toEqual([])
    // Nobody longs for bed on the way out to dance.
    expect(kindsOf({ ...party, ...wornOut, plan: "goOut" })).toEqual([
      "offToParty",
    ])
  })

  it("are of a coffee that they want, until they have one", () => {
    const thirsty = dyingForOne(NOON)
    expect(kindsOf({ ...thirsty, plan: "getCoffee" })).toEqual(["wantsCoffee"])
    expect(kindsOf({ ...thirsty, cup: NOON + 5 })).toEqual([])
    const evening = coffee.until + HOUR
    expect(kindsOf(dyingForOne(evening), evening)).toEqual([])
  })

  it("are of their four walls, on the way out of them", () => {
    const stuck = {
      restless: { level: restless.full, at: NOON, rises: 200 },
    } as const
    for (const plan of ["goSit", "goOut"] as const)
      expect(kindsOf({ ...stuck, plan })).toEqual(["cooped"])
    for (const plan of ["goUp", "comeBack", "walk"] as const)
      expect(kindsOf({ ...stuck, plan })).toEqual([])
  })

  it("are remarks, with two for each, that don't name what they are", () => {
    const secrets: Record<(typeof LOCALES)[number], RegExp> = {
      en: /early bird|night owl|party|ordinary|vacation|holiday|hangover|hungover|here to rest/i,
      es: /madrugador|noctámbul|trasnochador|fiesta|juerg|vacacion|resaca|descansar aquí/i,
    }
    const lines = Object.values(CLUES).flat()
    expect(new Set(lines).size).toBe(lines.length)
    for (const own of Object.values(CLUES)) expect(own).toHaveLength(2)
    for (const line of lines) {
      expect(isRemark(line)).toBe(true)
      for (const locale of LOCALES)
        for (const sentence of createWords(locale).sentences(line, {
          ...{ bill: 50, wrong: "bed", room: "3" },
        }))
          expect(sentence).not.toMatch(secrets[locale])
    }
  })
})

describe("a guest with a clue to give who passes by a player", () => {
  /** What they say to who is where they come out of their room, over some steps. */
  const saidBy = (change: Partial<Guest>) => {
    const { hallwayEntrance, guestDestination } = world.guestRooms[ROOM]
    const start = morning({
      minutes: NOON,
      players: { ann: world.desk },
      change: {
        ...{ purpose: "vacation", plan: "goOut", doing: undefined },
        ...{ busyUntil: undefined, place: guestDestination, ...change },
        outing: { at: NOON, lasts: 2 * HOUR },
      },
    })
    const near = { x: hallwayEntrance.x, y: hallwayEntrance.y }
    return Array.from({ length: 12 }, (_, later) => {
      const from = {
        ...{ ...start, step: start.step + later },
        players: [{ id: "ann", place: near }],
      }
      const said = until(world, from, (state) => !!guestIn(state).says).at(-1)!
      expect(stateOf(said, world)).toBe(said)
      return guestIn(said).says!.line
    })
  }

  it("gives it about every other time, and else says how they feel", () => {
    const lines = saidBy({ ignored: true })
    const given = lines.filter(
      (line) => !REMARKS.plain.some((it) => it === line),
    )
    expect(new Set(given)).toEqual(new Set(CLUES.onVacation))
    expect(given.length).toBeGreaterThan(lines.length / 4)
    expect(given.length).toBeLessThan((lines.length * 3) / 4)
  })

  it("keeps it to themselves while they are unhappy here", () => {
    for (const line of saidBy({ woken: 1 }))
      expect(REMARKS.unhappy).toContain(line)
  })
})
