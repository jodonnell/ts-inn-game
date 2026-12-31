import { ledTo, strayAt } from "@/src/outside/town/sim/stray"
import { packOf } from "@/src/outside/town/sim/packing"
import { describe, expect, it } from "vitest"
import { FOUND } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { LINES, type LineId } from "@/src/outside/town/sim/lines"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { firstArea } from "@/src/outside/town/sim/firstTrip"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import type { Bag } from "@/src/outside/town/sim/state"
import { beginStreet, type Street } from "@/src/outside/town/sim/stepStreet"
import { mapOf, TOWN } from "@/src/outside/town/sim/theMap"
import { placeNameOf, streetHudOf, tipOf } from "@/src/outside/town/ui/townHud"
import { siphonedShare } from "@/src/outside/town/ui/StreetHud"
import { TOWN_WORDS, townWordsOf } from "@/src/outside/town/ui/townWords"
import {
  REGULAR_LINES,
  type RegularLineId,
} from "@/src/outside/town/sim/regularLines"
import {
  STORY_LINES,
  type StoryLineId,
} from "@/src/outside/town/sim/storyLines"
import { withFighter, withNight } from "../sim/field"

const LOCALES = ["en", "es"] as const

describe("the words of the town", () => {
  it.each(LOCALES)("has all parts of each line in %s", (locale) => {
    for (const map of [undefined, "old"] as const) {
      const { lines } = townWordsOf(locale, map)
      for (const id of Object.keys(LINES) as LineId[])
        expect([id, lines[id].length]).toEqual([id, LINES[id].pages])
    }
  })

  it.each(LOCALES)("has a name in %s for each place of the map", (locale) => {
    const { places } = TOWN_WORDS[locale]
    for (const { buildings, parts } of [TOWN, mapOf("old")])
      for (const { id } of [...buildings, ...parts])
        expect(places).toHaveProperty(id)
  })

  it.each(LOCALES)("tells in %s of the town that is played", (locale) => {
    const [now, old] = [townWordsOf(locale), townWordsOf(locale, "old")]
    for (const id of ["armorer", "baker", "villa"] as const)
      expect(now.tasks[id]).not.toBe(old.tasks[id])
    expect(now.lines.tellerTells).not.toEqual(old.lines.tellerTells)
    expect(now.loot).toBe(old.loot)
  })

  /** What only the usual town has. */
  const ONLY_NOW = {
    en: /workshop|diner|forest|logg|\bcamp\b|cold room|counter|ice box/i,
    es: /\btaller\b|cafetería|bosque|madereros|campamento|cámara|\bbarra\b|nevera/i,
  }
  it.each(LOCALES)(
    "has no story in %s that is about the other town",
    (locale) => {
      const told = (map?: "old") => {
        const { lines, errands } = townWordsOf(locale, map)
        const ids = [
          ...(Object.keys(STORY_LINES) as StoryLineId[]),
          ...(Object.keys(REGULAR_LINES) as RegularLineId[]),
        ]
        return [
          ...ids.flatMap((id) => lines[id]),
          ...Object.values(errands).flatMap(({ leave, after }) => [
            leave,
            after,
          ]),
        ].filter((text) => ONLY_NOW[locale].test(text))
      }
      expect(told().length).toBeGreaterThan(5)
      expect(told("old")).toEqual([])
    },
  )
})

/** Out in the street, on the first night. */
const out = () =>
  beginStreet(TOWN, {
    ...{ seed: 5, step: 0, places: 8, captive: "baker", owns: [] },
    players: [{ id: "ann", meals: [] }],
  })
const standingAt = (street: Street, x: number, y: number) =>
  withFighter(street, { x, y })
const seen = ({ yard, night }: Street, minute = DAY.evening) =>
  streetHudOf(TOWN, yard, { nights: 0, night }, { step: 0, minute }, "ann")
const bag: Bag = {
  ...{ x: 40 * TILE, y: 12 * TILE, owner: "ann" },
  ...{ what: ["wood"], foes: [] },
}

describe("what one is told of the keys when it is of use", () => {
  const ann = out().yard.fighters.ann
  /** Somebody right beside them who is at that. */
  const beside = (mood: "hunts" | "chases", street = out()): Street => {
    const at = { x: ann.x + 3 * TILE, y: ann.y }
    const foe = hunterOf("clay", at, 0, 0)
    const mind = { ...foe.mind!, mood, saw: 0 } as const
    const foes = { one: { ...foe, mind } as Foe }
    return { ...street, yard: { ...street.yard, foes } }
  }
  const tip = (street: Street, step = 0, nights = 1, isSeen = true) =>
    tipOf(
      street.yard,
      { nights, night: street.night },
      step,
      "ann",
      () => isSeen,
    )
  const LATER = 60 * 20

  it("is how to walk as one comes out for the first time, and not for long", () => {
    expect(tip(out())).toBe("walk")
    expect(tip(out(), LATER)).toBeNull()
    expect(tip(out(), 0, 2)).toBeNull()
  })

  it("is how to shoot once somebody comes for them, until they have", () => {
    expect(tip(beside("chases"), LATER)).toBe("shoot")
    expect(tip(beside("chases"))).toBe("shoot")
    expect(tip(beside("hunts"), LATER)).toBeNull()
    const knows = withFighter(beside("chases"), { fired: 1 })
    expect(tip(knows, LATER)).toBeNull()
  })

  it("doesn't give away who isn't seen", () => {
    expect(tip(beside("chases"), LATER, 1, false)).toBeNull()
  })
})

describe("what is over the street", () => {
  // One that somebody can stand before, to the south of it
  const spot = TOWN.spots.find(({ always }) => always === "water")!
  const beside = (street: Street) =>
    standingAt(street, spot.x + spot.width / 2, spot.y + spot.height + TILE / 2)

  it("says what E does here: nothing, or search, or free somebody", () => {
    expect(seen(out()).prompt).toBeNull()
    expect(seen(beside(out())).prompt).toBe("search")
    const { baker } = TOWN.people
    expect(seen(standingAt(out(), baker.x, baker.y + TILE)).prompt).toBe("free")
  })

  it("says that E leaves what is to be left there, and for a while what came of it", () => {
    const there = beside(out())
    const errand = { what: "jamPan", spot: spot.id } as const
    const packs = { ann: packOf(["jamPan"]) }
    const hud = seen(withNight(there, { errands: [errand], packs }))
    expect(hud).toMatchObject({ prompt: "leave", errand: "jamPan" })
    expect(seen(withNight(there, { errands: [errand] })).prompt).toBe("search")
    const left = (leftAt: number, step: number) => {
      const { yard, night } = withNight(there, {
        errands: [{ ...errand, leftAt }],
      })
      const at = { step, minute: DAY.evening }
      return streetHudOf(TOWN, yard, { nights: 0, night }, at, "ann")
    }
    expect(left(1, 1)).toMatchObject({ prompt: "search", left: "jamPan" })
    expect(left(1, 10_000).left).toBeNull()
  })

  it("says what E does beside a guest of the inn who sits there, and what they say", () => {
    const at = { x: TOWN.home.starts[0].x + 4 * TILE, y: TOWN.home.starts[0].y }
    const stray = strayAt(at, { id: "guest-1", look: 1 }, 0)
    const state = withNight(standingAt(out(), at.x, at.y + TILE), { stray })
    expect(seen(state).prompt).toBe("helpUp")
    expect(seen(standingAt(state, at.x, at.y + 9 * TILE)).prompt).not.toBe(
      "helpUp",
    )
    const said = Array.from(
      { length: 40 },
      (_, i) => seen(withNight(state, { seed: i })).stray,
    )
    expect(said.some((each) => each?.does === "waits")).toBe(true)
    expect(seen(out()).stray).toBeNull()
  })

  it("has who is walked somewhere say where to, and something else once they are there", () => {
    const [at] = TOWN.home.starts
    const led = ledTo(at, { id: "guest-1", look: 1 }, 0, { x: at.x, y: 0 })
    const said = (isThere?: true) => {
      const stray = { ...led, ...(isThere && { isThere }) }
      const all = Array.from({ length: 40 }, (_, i) => {
        const now = withNight(standingAt(out(), at.x, at.y), { stray, seed: i })
        return seen(now).stray?.walked
      })
      return new Set(all.filter((each) => each !== undefined))
    }
    expect([...said()]).toEqual(["along"])
    expect([...said(true)]).toEqual(["there"])
  })

  it("tells of a bag beside one, and of a backpack that nothing fits into", () => {
    const state = withNight(standingAt(out(), bag.x, bag.y), { bags: [bag] })
    expect(seen(state).prompt).toBe("fetchBag")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(
      seen(withNight(state, { packs: { ann: packOf(tins) } })).prompt,
    ).toBe("bagIsFull")
  })

  it("tells of what somebody dropped, and if it doesn't fit", () => {
    const { x, y } = TOWN.home.starts[0]
    const state = withNight(standingAt(out(), x, y), {
      drops: { one: { x, y, what: "money" } },
    })
    expect(seen(state).prompt).toBe("pickUp")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(
      seen(withNight(state, { packs: { ann: packOf(tins) } })).prompt,
    ).toBe("dropIsTooBig")
  })

  it("says at a pump what it is at", () => {
    const { id, noise } = TOWN.pumps![0]
    const at = standingAt(out(), noise.x, noise.y)
    const promptWith = (
      pump: Street["night"]["pump"],
      pack: readonly LootId[] = [],
    ) => seen(withNight(at, { pump, packs: { ann: packOf(pack) } })).prompt
    expect(seen(at).prompt).toBe("pump")
    const { takes } = NIGHT.pump
    expect(promptWith({ at: id, ran: 5 })).toBe("pumping")
    expect(promptWith({ at: id, ran: takes })).toBe("takeCan")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(promptWith({ at: id, ran: takes }, tins)).toBe("canIsTooBig")
    expect(promptWith({ at: id, ran: takes, taken: true })).toBe("pumpIsDry")
  })

  it("says at the filler of a car with fuel that there is some, and how far one is", () => {
    const { id, cap } = TOWN.cars![0]
    const at = withNight(standingAt(out(), cap.x, cap.y), { cars: { [id]: 0 } })
    expect(seen(at).prompt).toBe("siphon")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const full = { packs: { ann: packOf(tins) } }
    expect(seen(withNight(at, full)).prompt).toBe("smallCanIsTooBig")
    const dry = seen(withNight(at, { cars: {} })).prompt
    expect(["search", null]).toContain(dry)
  })

  it("has a bar for it over who is beside it, once some has run out", () => {
    const { id, cap } = TOWN.cars![0]
    const shareWith = (ran: number, x = cap.x) => {
      const at = standingAt(out(), x, cap.y)
      const { yard, night } = withNight(at, { cars: { [id]: ran } })
      return siphonedShare("ann")({ yard, town: { nights: 0, night } })
    }
    const { takes, reach } = NIGHT.siphon
    expect(shareWith(0)).toBeNull()
    expect(shareWith(takes / 4)).toBe(0.25)
    expect(shareWith(takes / 4, cap.x + 2 * reach)).toBeNull()
  })

  it("shows what is uncovered in what one looks into, and only how many more there are", () => {
    const state = withNight(beside(out()), {
      searches: { ann: { spot: spot.id, since: 0 } },
      lies: { [spot.id]: ["wood", null, "silver", "tins"] },
      uncovered: { [spot.id]: { shown: 3, took: 7 } },
      packs: { ann: packOf(["flour"]) },
    })
    const { open, prompt } = seen(state)
    expect(prompt).toBeNull()
    expect(open!.there).toEqual([
      { what: "wood", fits: true },
      { what: null },
      { what: "silver", fits: true },
      { isCovered: true },
    ])
    // Not what it is, but that it is being uncovered
    expect(JSON.stringify(open!.there)).not.toContain("tins")
    expect(open!.share).toBeGreaterThan(0)
    expect(open).toMatchObject({ used: FOUND.flour.size, most: 8 })
  })

  it("says how loud what one carries is, outside and beside the backpack", () => {
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const empty = seen(out())
    const full = seen(withNight(out(), { packs: { ann: packOf(tins) } }))
    expect(empty.loud.is).toBe(0)
    expect(full.loud.is).toBe(full.loud.most)
    const looking = withNight(out(), {
      packs: { ann: packOf(tins) },
      searches: { ann: { spot: spot.id, since: 0 } },
    })
    expect(seen(looking).open!.loud).toEqual(full.loud)
  })

  it("warns before it gets light", () => {
    expect(seen(out(), DAY.evening).isDawnNear).toBe(false)
    expect(seen(out(), DAY.warns + 1).isDawnNear).toBe(true)
  })
})

it("knows where in the town something is", () => {
  const { baker } = TOWN.people
  expect(placeNameOf(TOWN, baker)).toMatch(/^diner/)
  const [part] = TOWN.parts
  const { x, y, height } = part.area
  expect(placeNameOf(TOWN, { x: x + TILE, y: y + height / 2 })).toBe(part.id)
  expect(placeNameOf(TOWN, { x: -TILE, y: 0 })).toBeNull()
})

it("says from when on one can go out", () => {
  for (const { opensAt } of Object.values(TOWN_WORDS))
    expect(opensAt).toContain(` ${DAY.opens / 60}:00`)
})

describe("what is said on the first trip", () => {
  const begun = beginStreet(TOWN, {
    ...{ seed: 5, step: 0, places: 8, captive: "baker", owns: [] },
    players: [{ id: "ann", meals: [] }],
    isFirst: true,
  })
  const { ann } = begun.yard.fighters
  const clay = (does: Foe["does"], tiles: number): Street => ({
    ...begun,
    yard: {
      ...begun.yard,
      foes: {
        one: {
          ...hunterOf("clay", { x: ann.x + tiles * TILE, y: ann.y }, 0, 0),
          does,
        },
      },
    },
  })
  const hintOf = (street: Street) => seen(street).hint

  it("is where to go, how to shoot and to roll when one has to, and to come home", () => {
    expect(hintOf(begun)).toBe("fuel")
    expect(hintOf(clay("walks", 30))).toBe("fuel")
    expect(hintOf(clay("walks", 6))).toBe("shoot")
    expect(hintOf(clay("warns", 2))).toBe("roll")
    expect(hintOf(clay("runs", 2))).toBe("roll")
    expect(hintOf(clay("rests", 2))).toBe("shoot")
    const packs = { ann: packOf(["littleFuel"]) }
    expect(hintOf(withNight(begun, { packs }))).toBe("home")
    const down = withFighter(begun, { down: { since: 0, helped: 0 } })
    expect(hintOf(down)).toBe("down")
  })

  it("is to stay there, for who would go off into the dark without the fuel", () => {
    const { x, y, height } = firstArea(TOWN)
    const atEdge = standingAt(begun, x, y + height / 2)
    expect(hintOf(atEdge)).toBe("stay")
    const packs = { ann: packOf(["littleFuel"]) }
    expect(hintOf(withNight(atEdge, { packs }))).toBe("home")
  })

  it("isn't to come home with what somebody has who is gone", () => {
    const two = beginStreet(TOWN, {
      ...{ seed: 5, step: 0, places: 8, captive: "baker", owns: [] },
      players: ["ann", "bob"].map((id) => ({ id, meals: [] })),
      isFirst: true,
    })
    const packs = { ann: [], bob: packOf(["littleFuel"]) }
    const has = withNight(two, { packs })
    expect(hintOf(has)).toBe("home")
    expect(hintOf(withFighter(has, { away: true }, "bob"))).toBe("fuel")
  })

  it("is nothing on any other night, and takes the place of all the keys", () => {
    expect(hintOf(out())).toBeNull()
    expect(seen(out()).isNew).toBe(true)
    expect(seen(begun).isNew).toBe(false)
    expect(seen(begun).clock).toBeNull()
  })

  it("doesn't say that one goes in as long as there is no fuel", () => {
    const { x, y, width, height } = TOWN.home.door
    const inDoor = standingAt(begun, x + width / 2, y + height / 2)
    expect(seen(inDoor).leaves).toBeNull()
    const packs = { ann: packOf(["littleFuel"]) }
    expect(seen(withNight(inDoor, { packs })).leaves).toBe("in")
  })

  it.each(LOCALES)("has short words for all of it in %s", (locale) => {
    const { hints } = TOWN_WORDS[locale]
    for (const id of ["fuel", "shoot", "roll", "home", "down"] as const) {
      const { keys, pad, does } = hints[id]
      expect(does.length).toBeLessThan(50)
      expect(Boolean(keys)).toBe(id === "shoot" || id === "roll")
      expect(Boolean(pad)).toBe(Boolean(keys))
    }
  })
})
