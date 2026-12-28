import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { RESIDENTS } from "@/src/game/sim/residents"
import type { Town, WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { spotIn } from "@/src/game/sim/stories/places"
import { STORIES, STORY } from "@/src/game/sim/stories/residents"
import type { Stories, StoryId, Telling } from "@/src/game/sim/stories/state"
import { goOut } from "@/src/game/sim/leaving"
import { placesIn } from "@/src/outside/town/sim/gives"
import { lineOf, type LineId } from "@/src/outside/town/sim/lines"
import { CHEST, NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  beside,
  hidden,
  livingHere,
  pressing,
  withAt,
  withoutAskers,
  withTown,
} from "./days"

/* What those want who live at the inn: three things each, one after another. */

const HOUR = 60
const NOON = 12 * HOUR + 30
const HEARD = ["armorer", "baker", "sally", "villa"] as const
const IDS = Object.keys(STORIES) as StoryId[]
const PLAYERS = [["ann"], ["ann", "bob"]] as const

const homes = Object.fromEntries(
  PLAYERS.map((players) => [
    players.length,
    withTown(
      livingHere(withoutAskers(begun(players)), {
        armorer: { thanked: [...players] },
        baker: { thanked: [...players] },
      }),
      {
        heard: HEARD,
        people: Object.fromEntries(
          Object.entries(begun(players).town!.people).map(([id, each]) => [
            id,
            { ...each, blue: 1 },
          ]),
        ),
      },
    ),
  ]),
)

const storiesOf = (state: WholeState): Stories => state.town!.stories!
const dayOfState = (state: WholeState) => todayOf(state, CONFIG)
/** Some days later, at noon, with enough to live on, and nothing else going on. */
const daysOn = (state: WholeState, days: number): WholeState => {
  const { events: _, supplied: __, ...town } = state.town!
  void [_, __]
  const later = atTime(state, days * 24 * HOUR + NOON)
  const stock = { ...town.stock, food: 9, water: 9 }
  const day = dayOfState(later)
  const fed = [...later.guests.map(({ id }) => id), "armorer", "baker"]
  return {
    ...later,
    troubles: { ...later.troubles, day, due: [] },
    town: {
      ...town,
      ...{ stock, tank: begun().town!.tank },
      supplied: { day, food: fed, water: fed },
    },
  }
}
const step = (state: WholeState) => after(state, 1)
const withStories = (state: WholeState, more: Partial<Stories>): WholeState =>
  withTown(state, {
    stories: {
      ...{ residents: {}, made: [] },
      ...state.town!.stories,
      ...more,
    },
  })
/** With somebody at this step of theirs, and nothing of the other's. */
const at = (
  who: StoryId,
  i: number,
  does: Telling["does"],
  state: WholeState = homes[1],
  /** Days since then */
  ago = 0,
): WholeState => {
  const on = daysOn(state, 1)
  const day = dayOfState(on)
  return withStories(on, {
    residents: { [who]: { step: i, does, since: day - ago } },
    last: day,
  })
}
/** With a player beside whoever it is. */
const near = (state: WholeState, who: StoryId, id = "ann") => {
  const { place } = state.town!.residents[STORIES[who].who]!
  return withAt(state, place, id)
}
const press = (state: WholeState, id = "ann") =>
  after(state, 1, { [id]: pressing })
/** All that somebody says to a player now, to its end. */
const hearing = (state: WholeState, who: StoryId, id = "ann") => {
  let now = press(near(state, who, id), id)
  const line = now.town!.talks[id]?.line
  for (let i = 0; line && i < lineOf(line).pages; i += 1) now = press(now, id)
  expect(now.town!.talks[id]).toBeUndefined()
  return { line, state: now }
}
const isRight = (state: WholeState) =>
  expect(stateOf(structuredClone(state), innWorld)).not.toBeNull()
const withOne = (state: WholeState, what: Town["had"][number]) =>
  withTown(state, { chest: packOf([what], 40) })

describe("a wish", () => {
  it.each(IDS)("comes some days after %s has got a room", (who) => {
    const first = step(daysOn(homes[1], 0))
    expect(storiesOf(first).residents[who]).toMatchObject({
      ...{ step: 0, does: "rests" },
    })
    const doesNow = (state: WholeState) => storiesOf(state).residents[who]!.does
    let now = first
    const days: string[] = []
    // The other's may come first.
    for (let i = 0; i <= STORY.apart; i += 1) {
      now = step(daysOn(now, 1))
      days.push(doesNow(now))
    }
    const rests = days.indexOf("asks")
    expect(rests).toBeGreaterThanOrEqual(STORY.apart - 1)
    expect(days.slice(0, rests).every((does) => does === "rests")).toBe(true)
  })

  it("isn't there for who has no room", () => {
    const { livedIn: _, ...rest } = homes[1]
    void _
    expect(step(daysOn(rest, 1)).town!.stories?.residents ?? {}).toEqual({})
  })

  it("comes on a day of its own, who has waited longest first", () => {
    const start = daysOn(homes[1], 1)
    const day = dayOfState(start)
    const both = withStories(start, {
      residents: {
        ambrose: { step: 0, does: "rests", since: day - STORY.apart },
        basil: { step: 0, does: "rests", since: day - STORY.apart - 1 },
      },
    })
    const does = (state: WholeState) =>
      IDS.map((who) => storiesOf(state).residents[who]!.does)
    const first = after(both, 5)
    expect(does(first)).toEqual(["rests", "asks"])
    expect(does(after(daysOn(first, 1), 5))).toEqual(["asks", "asks"])
  })

  it("never comes on the day of a fever, nor while one lies ill", () => {
    const start = at("ambrose", 0, "rests", homes[1], STORY.apart)
    const day = dayOfState(start)
    const free = withStories(start, { last: undefined })
    const does = (state: WholeState) =>
      storiesOf(step(state)).residents.ambrose!.does
    expect(does(free)).toBe("asks")
    const later = { id: "fever", at: day * 24 * HOUR + 20 * HOUR } as const
    const due = { ...free.troubles, due: [later] }
    expect(does({ ...free, troubles: due })).toBe("rests")
    expect(does(withTown(free, { fevered: day }))).toBe("rests")
    // It came, and there was nobody to fall ill.
    const past = { ...later, at: day * 24 * HOUR + 9 * HOUR }
    const nobody = { ...free.troubles, due: [past] }
    expect(does({ ...free, troubles: nobody })).toBe("asks")
  })
})

describe.each(PLAYERS)("with %s", (...players) => {
  const home = homes[players.length]
  const all = IDS.flatMap((who) =>
    STORIES[who].steps.map((each, i) => ({ who, i, ...each })),
  )

  it.each(all)("is told once, by $asks", ({ who, i, asks, waits }) => {
    const last = players.at(-1)!
    const told = hearing(at(who, i, "asks", home), who, last)
    expect(told.line).toBe(asks)
    expect(storiesOf(told.state).residents[who]).toMatchObject({
      ...{ step: i, does: "waits" },
    })
    isRight(told.state)
    // It is one story for both.
    for (const id of players)
      expect(hearing(told.state, who, id).line).toBe(waits)
  })

  const fetched = all.filter(({ does }) => does === "fetch")
  it.each(fetched)(
    "is done as $what is brought",
    ({ who, i, what, gets, leaves }) => {
      const waits = at(who, i, "waits", home)
      const last = players.at(-1)!
      const with_ = withOne(waits, what)
      const { line, state } = hearing(with_, who, last)
      expect(line).toBe(gets)
      expect(innHas(state.town!, what)).toBe(0)
      expect(storiesOf(state).made).toEqual([leaves])
      expect(storiesOf(state).residents[who]).toEqual({
        ...{ step: i + 1, does: "rests", since: dayOfState(state) },
      })
      isRight(state)
    },
  )
})

describe("what is to be fetched", () => {
  const steps = IDS.flatMap((who) =>
    STORIES[who].steps.flatMap((each, i) =>
      each.does === "fetch" ? [{ who, i, ...each }] : [],
    ),
  )
  const liesAt = ({ town }: WholeState, what: string) =>
    Object.entries(town!.night!.lies)
      .filter(([, all]) => all.some((each) => each === what))
      .map(([spot]) => spot)

  it.each(steps)("lies out there once $who has told", ({ who, i, ...one }) => {
    const { what, place } = one
    for (const map of [undefined, "old"] as const) {
      const waits = withTown(at(who, i, "waits"), map ? { map } : {})
      const out = step(hidden(waits))
      expect(liesAt(out, what)).toEqual([spotIn(mapOf(map), place)!.id])
      // Only one, also if somebody has it already.
      expect(liesAt(after(out, 3), what)).toHaveLength(1)
      const has = withOne(waits, what)
      expect(liesAt(step(hidden(has)), what)).toEqual([])
      const asks = withTown(at(who, i, "asks"), map ? { map } : {})
      expect(liesAt(step(hidden(asks)), what)).toEqual([])
    }
  })

  it.each(steps)("isn't there twice if $what is in a lost suitcase", (one) => {
    const { who, i, what } = one
    const out = hidden(at(who, i, "waits", homes[2]))
    const bag = { x: 0, y: 0, owner: "ann", foes: [], what: [what] }
    // Whoever had it was carried home, and the other is still out.
    const lost = step(withTown(out, { bags: [bag] }))
    expect(liesAt(lost, what)).toEqual([])
  })
})

describe("what is to be taken somewhere", () => {
  const steps = IDS.flatMap((who) =>
    STORIES[who].steps.flatMap((each, i) =>
      each.does === "carry" ? [{ who, i, ...each }] : [],
    ),
  )

  it.each(steps)("is given by $who as they ask", ({ who, i, what }) => {
    const { state } = hearing(at(who, i, "asks"), who)
    const has = whatIn(state.town!.packs.ann ?? []).includes(what)
    expect(has || innHas(state.town!, what) > 0).toBe(true)
  })

  it.each(steps)(
    "is left there for $who, and then answered",
    ({ who, i, what, place, answers, between, gets, leaves }) => {
      const told = at(who, i, "waits")
      const out = step(
        hidden(withTown(told, { packs: { ann: packOf([what]) } })),
      )
      const spot = spotIn(mapOf(undefined), place)!
      const [errand] = out.town!.night!.errands!
      expect(errand).toEqual({ what, spot: spot.id })
      const left = withTown(out, {
        night: {
          ...out.town!.night!,
          errands: [{ ...errand, leftAt: out.step }],
          packs: { ann: [] },
        },
      })
      const done = step(left)
      const now = storiesOf(done).residents[who]!
      expect(now.does).toBe(answers === 0 ? "answers" : "left")
      const { night: _, ...town } = done.town!
      const { yard: __, ...rest } = done
      void [_, __]
      const people = { ann: { ...town.people.ann, at: "inn" as const } }
      const inside = { ...rest, town: { ...town, people } }
      if (between) expect(hearing(inside, who).line).toBe(between)
      const next = step(daysOn(inside, answers))
      const heard = hearing(next, who)
      expect(heard.line).toBe(gets)
      expect(storiesOf(heard.state).made).toEqual([leaves])
      expect(storiesOf(heard.state).residents[who]!.step).toBe(i + 1)
      isRight(heard.state)
    },
  )

  /** Nothing goes into that any more: it is one of these after another. */
  const FULL = packOf(Array(placesIn([])).fill("tins"))
  const FULL_CHEST = packOf(Array(40).fill("tins"), CHEST)
  const withPack = (state: WholeState, pack: Pack) =>
    withTown(state, { packs: { ...state.town!.packs, ann: pack } })

  it.each(steps)(
    "goes into the chest if $who has no hand free for it",
    (one) => {
      const { who, i, what } = one
      const { state } = hearing(withPack(at(who, i, "asks"), FULL), who)
      const { packs, chest, stock } = state.town!
      expect(whatIn(packs.ann)).not.toContain(what)
      expect(whatIn(chest)).toContain(what)
      expect(stock[what]).toBe(0)
    },
  )

  it.each(steps)("stays with $who until there is room for it", (one) => {
    const { who, i, what } = one
    const full = withTown(withPack(at(who, i, "asks"), FULL), {
      chest: FULL_CHEST,
    })
    const { state } = hearing(full, who)
    const isThere = ({ town }: WholeState) =>
      innHas(town!, what) > 0 || whatIn(town!.packs.ann).includes(what)
    expect(isThere(after(state, 5))).toBe(false)
    expect(storiesOf(state).residents[who]).toMatchObject({
      ...{ does: "waits", keeps: true },
    })
    isRight(state)
    // It makes no difference that a friend is out.
    const both = hearing(
      withTown(withPack(at(who, i, "asks", homes[2]), FULL), {
        chest: FULL_CHEST,
      }),
      who,
    ).state
    const out = goOut(both, both.town!, false, ["bob"])
    expect(isThere(step(withTown(out, { chest: [] })))).toBe(true)
    // Nor is it lost on the days after that.
    const later = step(daysOn(state, 1))
    expect(isThere(later)).toBe(false)
    expect(isThere(step(withTown(later, { shelves: 1 })))).toBe(true)
    const has = step(withTown(later, { chest: [] }))
    expect(whatIn(has.town!.chest)).toEqual([what])
    expect(has.town!.stock[what]).toBe(0)
    expect(storiesOf(has).residents[who]).not.toHaveProperty("keeps")
  })

  it.each(steps)("is in no lost suitcase once it is too late: $what", (one) => {
    const { who, i, what } = one
    const bag = { x: 0, y: 0, owner: "ann", foes: [] }
    const old = withTown(at(who, i, "waits", homes[1], STORY.waits), {
      bags: [
        { ...bag, what: ["comb", what] },
        { ...bag, what: [what] },
      ],
    })
    const { bags } = step(old).town!
    expect(bags.map((each) => each.what)).toEqual([["comb"]])
  })

  it.each(steps)("is made again if it is lost ($what)", (one) => {
    const { who, i, what } = one
    const next = step(daysOn(at(who, i, "waits"), 1))
    expect(innHas(next.town!, what)).toBe(1)
    expect(innHas(step(next).town!, what)).toBe(1)
  })
})

describe("doing nothing", () => {
  const all = IDS.flatMap((who) =>
    STORIES[who].steps.map((each, i) => ({ who, i, ...each })),
  )

  it.each(all)("is noticed by $who, and ends it: $late", (one) => {
    const { who, i, late, what } = one
    for (const does of ["asks", "waits"] as const) {
      const old = step(at(who, i, does, homes[1], STORY.waits))
      expect(storiesOf(old).residents[who]!.does).toBe("late")
      const { line, state } = hearing(old, who)
      expect(line).toBe(late)
      expect(storiesOf(state).made).toEqual([])
      expect(storiesOf(state).residents[who]).toMatchObject({
        ...{ step: i + 1, does: "rests" },
      })
      expect(innHas(state.town!, what)).toBe(0)
      isRight(state)
    }
  })

  it("isn't, for as long as what was wanted is on its way", () => {
    const { what } = STORIES.ambrose.steps[0]
    const old = at("ambrose", 0, "waits", homes[1], STORY.waits + 1)
    const has = step(withOne(old, what))
    expect(storiesOf(has).residents.ambrose!.does).toBe("waits")
  })

  it("ends by itself, also if nobody hears of it", () => {
    const old = step(at("ambrose", 0, "late", homes[1], STORY.waits))
    expect(storiesOf(old).residents.ambrose).toMatchObject({
      ...{ step: 1, does: "rests" },
    })
  })
})

it("is over after three", () => {
  for (const who of IDS) {
    const over = at(who, STORIES[who].steps.length, "rests", homes[1], 20)
    const next = after(withStories(over, { last: undefined }), 3)
    expect(storiesOf(next).residents[who]!.does).toBe("rests")
    const { says } = RESIDENTS[STORIES[who].who]
    const usual: readonly LineId[] = Object.values(says)
    const { line } = hearing(next, who)
    expect(usual).toContain(line)
  }
})

it("is heard only by who stays for it", () => {
  const start = at("ambrose", 0, "asks")
  const begins = press(near(start, "ambrose"))
  expect(begins.town!.talks.ann.line).toBe(STORIES.ambrose.steps[0].asks)
  const away = after(withAt(begins, beside("larder")), 2)
  expect(away.town!.talks.ann).toBeUndefined()
  expect(storiesOf(away).residents.ambrose!.does).toBe("asks")
})

describe("what stays", () => {
  const made = (...all: Stories["made"]) =>
    withStories(daysOn(homes[1], 1), { made: all })

  it("is a loaf more a day, with the sourdough", () => {
    const morning = (state: WholeState) =>
      after(
        withTown(atTime(state, 8 * HOUR), {
          bread: undefined,
          chest: packOf(["flour"], 40),
        }),
        2,
      ).town!.bread!.loaves
    expect(morning(made("starter"))).toBe(morning(made()) + 1)
  })

  it("is that Ambrose mends for nothing, once he has paid his debt", () => {
    const broken = (state: WholeState) => {
      const { people } = state.town!
      return near(
        withTown(state, { people: { ann: { ...people.ann, blue: 0 } } }),
        "ambrose",
      )
    }
    const poor = (state: WholeState) => ({
      ...state,
      takenBefore: state.takenBefore - moneyOf(state),
    })
    const [owes, free] = [made(), made("ticket")].map((state) =>
      after(after(press(broken(poor(state))), NIGHT.settles + 1), 1, {
        ann: { ...NO_INPUT, choice: "make mend" },
      }),
    )
    expect(owes.town!.people.ann.blue).toBe(0)
    expect(free.town!.people.ann.blue).toBe(1)
  })
})
