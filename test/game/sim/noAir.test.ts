import { describe, expect, it } from "vitest"
import { WALK_ALONG } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { AIR, airIs, airOf } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { burnsInADay, TANK } from "@/src/game/sim/generator"
import { comeIn } from "@/src/game/sim/leaving"
import { headsOf, portionsOf, withoutAny } from "@/src/game/sim/portions"
import { stepNoAir } from "@/src/game/sim/noAir"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { goOut } from "@/src/game/sim/leaving"
import { tick } from "@/src/game/sim/tick"
import { minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { isPowerOut } from "@/src/sim/power"
import { DAY } from "@/src/outside/town/sim/hours"
import { innWorld } from "@/src/sim/rooms"
import { downAt, isAtIt, lackOf } from "@/src/game/sim/residents"
import {
  after,
  atTime,
  begun,
  BOTH,
  beside,
  hidden,
  livingHere,
  lodgerIn,
  pressing,
  withIll,
} from "./days"
import { until, withAt, withTown } from "./days"

/* What becomes of the inn once there is no air left in it. */

const TWO = ["ann", "ben"] as const
const HAS = { food: 6, water: 5, fuel: 4, littleFuel: 0 }
/** Two steps before there is none left, at an hour of the next day. */
const nearly = (
  players: readonly string[] = ["ann"],
  has: Partial<typeof HAS> = HAS,
  hour = 15,
): WholeState => {
  const state = atTime(begun(players), (24 + hour) * 60)
  const stock = { ...state.town!.stock, ...has }
  return withTown(state, { tank: 0, air: 2, stock })
}
const isUp = (id: string) => (state: WholeState) =>
  !isOut(state, id) &&
  state.players.some((each) => each.id === id && each.inBed === undefined)
/** Those who had a room, but for who can't get up. */
const lodgers = ({ guests, town }: WholeState) =>
  guests.filter(
    ({ id, room }) => room !== null && id !== town!.events?.fever?.who,
  )

const before = nearly()
const fell = after(before, 4)
const next = until(fell, isUp("ann"))

describe("no air at all", () => {
  it("has everybody dragged out, to wake up in bed the next morning", () => {
    expect(fell.players[0].inBed).toBeDefined()
    // Nothing that they press gets them up.
    const pressed = after(fell, 5, { ann: pressing })
    expect(pressed.players[0].inBed).toBeDefined()
    expect(todayOf(next, CONFIG)).toBe(todayOf(before, CONFIG) + 1)
    expect(minutesIntoDay(timeOf(next, CONFIG), CONFIG)).toBeCloseTo(
      CONFIG.bedtime.wakeAt,
      -1,
    )
  })

  it("is over by then, though there is still no power", () => {
    expect(isPowerOut(next)).toBe(true)
    expect(airIs(next)).toBe("good")
    expect(airOf(next)).toBeGreaterThan(AIR.holds - CONFIG.stepsPerDay / 24)
    // And then it is as before.
    expect(airOf(after(next, 20))).toBeLessThan(airOf(next))
  })

  it("is over also after a short night", () => {
    // The day of the inn begins between midnight and when they get up.
    for (const hour of [3, 3.9]) {
      const up = until(after(nearly(["ann"], HAS, hour), 4), isUp("ann"))
      expect(airOf(up)).toBeGreaterThan(AIR.holds - CONFIG.stepsPerDay / 24)
    }
  })

  it("has guests go too who work for their bed, or are on their way out for a walk", () => {
    const [one, other] = lodgers(before)
    const { night: _, ...town } = before.town!
    void _
    const busy: WholeState = {
      ...before,
      guests: before.guests.map((each) =>
        each.id === one.id
          ? { ...each, works: {} }
          : each.id === other.id
            ? { ...each, plan: "stay" as const, place: innWorld.desk }
            : each,
      ),
      town: {
        ...town,
        events: {
          wentOut: {
            ...{ who: other.id, does: "goes", since: before.step },
            at: { x: 0, y: 0 },
          },
        },
      },
    }
    const now = after(busy, 4)
    expect(now.town!.events?.wentOut).toBeUndefined()
    expect(now.guests.every(({ works }) => works === undefined)).toBe(true)
    const later = after(now, CONFIG.stepsPerDay / 8)
    const ids = later.guests.map(({ id }) => id)
    expect(ids).not.toContain(one.id)
    expect(ids).not.toContain(other.id)
  })

  it("costs the guests, who leave without paying and without their keys", () => {
    const had = lodgers(before)
    expect(had.length).toBeGreaterThan(0)
    for (const { id, room } of had) {
      expect(next.guests.some((each) => each.id === id)).toBe(false)
      expect(next.keys[room!]).toBe("rack")
    }
    expect(next.payments).toEqual(before.payments)
  })

  it("leaves whoever is ill in bed, as they can't go", () => {
    const id = lodgerIn(before)
    const ill = withIll(before, id)
    const find = (state: WholeState) =>
      state.guests.find((each) => each.id === id)!
    const later = after(ill, 200)
    expect(lodgers(later)).toEqual([])
    expect(find(later)).toMatchObject({ place: find(ill).place, ill: true })
  })

  it("costs some of the stores, but not all", () => {
    const had = before.town!
    const has = fell.town!
    for (const what of ["water", "fuel"] as const) {
      expect(has.stock[what]).toBeLessThan(had.stock[what])
      expect(has.stock[what]).toBeGreaterThan(0)
    }
    expect(portionsOf(has)).toBeLessThan(portionsOf(had))
    expect(portionsOf(has)).toBeGreaterThan(0)
    expect(fell.town!.news!.ann).toMatchObject({ kind: "noAir" })
    expect(fell.town!.news!.ann.lost).toContain("water")
  })

  it("leaves what is in the chest and in a backpack, and shuts what one had open", () => {
    const packs = { ann: packOf(["fuel", "food", "silver"]), ben: [] }
    const chest = packOf(["wood", "book"], CHEST)
    const looks = { ann: { since: before.step } }
    const open = withTown(withAt(nearly(TWO), beside("chest")), {
      ...{ packs, chest, looks },
    })
    expect(after(open, 1).town!.looks?.ann).toBeDefined()
    const { town } = after(open, 4)
    expect(town!.news!.ann.kind).toBe("noAir")
    expect(town!.packs).toEqual(packs)
    expect(town!.chest).toEqual(chest)
    expect(town!.looks).toBeUndefined()
    expect(town!.news!.ann.lost).not.toContain("silver")
    expect(stateOf(after(open, 4), innWorld)).not.toBeNull()
  })

  it("always leaves food and water for that day, and a can to start again", () => {
    const nothing = { food: 0, water: 0, fuel: 0, littleFuel: 0 }
    const poor = until(after(nearly(["ann"], nothing), 4), isUp("ann"))
    expect(portionsOf(poor.town!)).toBeGreaterThanOrEqual(headsOf(poor).length)
    // The box of water for that day may be open by then.
    expect(
      [...(poor.town!.supplied?.water ?? [])].length > 0 ||
        poor.town!.stock.water > 0,
    ).toBe(true)
    expect(poor.town!.news!.ann.lost).toEqual([])
    const at = withAt(poor, beside("generator"))
    const lit = after(tick(innWorld, at, { ann: pressing }), 2)
    expect(isPowerOut(lit)).toBe(false)
    expect(lit.town!.tank).toBeGreaterThanOrEqual(
      Math.min(TANK.small, burnsInADay(lit)) - 100,
    )
  })

  it("tells whose rooms are empty now, once they are up", () => {
    const { meanwhile } = next.town!.news!.ann
    expect(meanwhile!.left).toEqual(lodgers(before).map(({ room }) => room))
  })

  it("happens to nobody twice before they have had time to do something", () => {
    const later = after(next, CONFIG.stepsPerDay / 8)
    expect(later.players[0].inBed).toBeUndefined()
    expect(airIs(later)).toBe("good")
  })
})

describe("no air for two", () => {
  it("has both dragged out, each to a bed of their own", () => {
    const both = after(nearly(TWO), 4)
    const [ann, ben] = both.players
    expect(ann.inBed).toBeDefined()
    expect(ben.inBed).toBeDefined()
    expect(ann.place).not.toEqual(ben.place)
    const up = until(both, isUp("ben"))
    expect(isUp("ann")(up)).toBe(true)
    expect(todayOf(up, CONFIG)).toBe(todayOf(before, CONFIG) + 1)
  })

  it("leaves who is out there, who is told of it at home", () => {
    const state = nearly(TWO)
    const out = hidden(goOut(state, state.town!, false, ["ben"]))
    const now = after(out, 4)
    expect(isOut(now, "ben")).toBe(true)
    expect(isOut(now, "ann")).toBe(false)
    expect(now.players[0].inBed).toBeDefined()
    const home = after(comeIn(innWorld, now, ["ben"], "home", CONFIG), 1)
    expect(isUp("ben")(home)).toBe(true)
    const { kind, meanwhile, lost } = home.town!.news!.ben
    expect(kind).toBe("home")
    expect(meanwhile!.left.length).toBeGreaterThan(0)
    expect(lost).toEqual(now.town!.news!.ann.lost)
    expect(stateOf(now, innWorld)).not.toBeNull()
  })

  /** With ben out there. */
  const caught = (hour: number) => {
    const inn = nearly(TWO, HAS, hour)
    return hidden(goOut(inn, inn.town!, false, ["ben"]))
  }
  const minutes = (state: WholeState) => timeOf(state, CONFIG)

  it.each([
    ["by day", 12],
    ["in the evening", 22],
  ])("lets who is at the inn sleep for some hours only, %s", (_, hour) => {
    const out = caught(hour)
    const had = out.town!.stock.water
    const down = after(out, 4)
    expect(down.players[0].inBed).toBeDefined()
    const up = until(down, isUp("ann"))
    expect(minutes(up) - minutes(down)).toBeCloseTo(DAY.sleeps, -1)
    expect(todayOf(up, CONFIG)).toBe(todayOf(out, CONFIG))
    expect(isOut(up, "ben")).toBe(true)
    expect(airOf(up)).toBeGreaterThan(AIR.holds - CONFIG.stepsPerDay / 24)
    expect(up.town!.news!.ann).toMatchObject({ kind: "noAir" })
    expect(up.town!.news!.ann.lost).toContain("water")
    expect(up.town!.stock.water).toBeLessThan(had)
    expect(stateOf(down, innWorld)).not.toBeNull()
  })

  it("lets them sleep until the morning if it is late", () => {
    const out = caught(24.5)
    const down = after(out, 4)
    const up = until(down, isUp("ann"), {}, 6000)
    expect(minutesIntoDay(timeOf(up, CONFIG), CONFIG)).toBeCloseTo(
      CONFIG.bedtime.wakeAt,
      -1,
    )
  })

  it("happens with both out as well, and neither falls", () => {
    const now = after(hidden(nearly(TWO)), 4)
    for (const { id, inBed } of now.players) {
      expect(isOut(now, id)).toBe(true)
      expect(inBed).toBeUndefined()
    }
    expect(now.town!.stock.water).toBeLessThan(HAS.water)
    expect(lodgers(now).every(({ plan }) => plan === "leave")).toBe(true)
    expect(airOf(after(now, 20))).toBeGreaterThan(airOf(now))
    const home = after(comeIn(innWorld, now, ["ben"], "home", CONFIG), 1)
    expect(home.town!.news!.ben.lost).toContain("water")
  })
})

describe("whatever goes on as it happens", () => {
  it.each([3, 9, 12, 18.5, 22.5])(
    "is a state as any other all the while, from %s o'clock on",
    (hour) => {
      let state = nearly(TWO, HAS, hour)
      for (let i = 0; i < 200; i += 1) {
        state = tick(innWorld, state, {})
        if (i % 9 === 0 || i < 8)
          expect(stateOf(state, innWorld)).not.toBeNull()
      }
    },
  )
})

describe("no air where somebody lives for good", () => {
  const nothing = { food: 0, water: 0, fuel: 0, littleFuel: 0 }
  const state = nearly(TWO, nothing)
  const lives = livingHere(state, {
    armorer: { thanked: TWO },
    baker: { thanked: TWO },
  })
  const both = after(lives, 4)

  it("has them stay, in their beds, and do no work while the inn airs", () => {
    // One player is out, so that no hours go by at once.
    const one = after(hidden(goOut(lives, lives.town!, false, ["ben"])), 1500)
    expect(one.town!.airing).toBeDefined()
    expect(one.livedIn).toEqual(lives.livedIn)
    for (const who of BOTH) {
      const { doing } = downAt(innWorld, one, who, CONFIG) ?? {}
      expect(doing, who).toBe("sleeping")
      expect(isAtIt(one, who, CONFIG), who).toBe(false)
    }
    expect(stateOf(one, innWorld)).not.toBeNull()
  })

  it("leaves food and water for all of them the next morning, however many", () => {
    // More than are in a box
    const { guests } = both
    const [lodger] = lives.guests.filter(({ room }) => room !== null)
    const more = [1, 2, 3].map((i) => ({ ...lodger, id: `more-${i}` }))
    const wakes = both.town!.airing!
    const step = { ...both, step: wakes }
    const up = stepNoAir(
      innWorld,
      { ...step, guests: [...guests, ...more] },
      CONFIG,
    )
    expect(headsOf(up).length).toBeGreaterThan(4)
    for (const what of ["food", "water"] as const)
      expect(portionsOf(up.town!, what)).toBeGreaterThanOrEqual(
        withoutAny(up, what, CONFIG).length,
      )
    const morning = until(both, isUp("ann"))
    const later = after(atTime(morning, (48 + 12.2) * 60), 2)
    for (const who of BOTH)
      expect(["food", "water"]).not.toContain(lackOf(later, who))
  })
})

describe("no air at all while something goes on", () => {
  const began = (event: string, isSo: (state: WholeState) => boolean) =>
    until(eventInTown(innWorld, { seed: 5, players: ["ann"], event }), isSo)
  const eventsIn = (state: WholeState) => state.town!.events ?? {}
  const airless = (state: WholeState) =>
    after(withTown(state, { tank: 0, air: 2 }), 6)

  it.each([
    ["mr-halloway", "halloway"],
    ["own-air", "ownAir"],
    ["vote", "vote"],
    ["walk-along", "walkAlong"],
    ["one-too-many", "count"],
  ] as const)("is the end of %s, as whoever it is about leaves", (id, key) => {
    const during = began(id, (now) => eventsIn(now)[key] !== undefined)
    const isIn = ({ id: who }: Readonly<{ id: string }>) =>
      during.guests.some((each) => each.id === who && each.plan !== "out")
    const state = airless(during)
    expect(state.players[0].inBed).toBeDefined()
    expect(eventsIn(state)).not.toHaveProperty(key)
    expect(eventsIn(state)).not.toHaveProperty("homeward")
    expect(stateOf(state, innWorld)).not.toBeNull()
    const later = after(state, CONFIG.stepsPerDay / 8)
    expect(lodgers(later).filter(isIn)).toEqual([])
  })

  it.each(["only-one", "receipt"])("has the visitor of %s go too", (id) => {
    const asks = began(id, (now) => eventsIn(now).visit?.does === "asks")
    const { visit } = eventsIn(airless(asks))
    // While everybody sleeps they may have gone already.
    expect(visit?.does ?? "goes").toBe("goes")
  })

  it("lets who is out for a walk come back from it as ever", () => {
    const asks = began("walk-along", (now) => !!eventsIn(now).walkAlong)
    const { who } = eventsIn(asks).walkAlong!
    const alone = atTime(asks, WALK_ALONG.until)
    const out = until(alone, ({ guests }) =>
      guests.some(({ id, plan }) => id === who && plan === "out"),
    )
    expect(eventsIn(airless(out)).walkAlong?.does).toBe("alone")
  })
})
