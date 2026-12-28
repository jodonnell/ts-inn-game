import { describe, expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf, type Point, type Rect } from "@/src/shared/sim/places"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { clockOf } from "@/src/outside/town/sim/clock"
import { isNight } from "@/src/outside/town/sim/check"
import { stepLeaving } from "@/src/outside/town/sim/leaving"
import { packOf } from "@/src/outside/town/sim/packing"
import { firstArea } from "@/src/outside/town/sim/firstTrip"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import {
  beginStreet,
  stepStreet,
  type Street,
} from "@/src/outside/town/sim/stepStreet"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { doing } from "../../combat/sim/yard/play"
import { played, withFighter, withNight } from "./field"

/* The first trip: one car with fuel, one enemy, no hurry, and nobody who loses anything. */

const map: TownMap = TOWN
const first = (players: readonly string[] = ["ann"], seed = 5): Street =>
  beginStreet(map, {
    ...{ seed, step: 0, places: 8, captive: "baker", owns: [] },
    players: players.map((id) => ({ id, meals: [] })),
    isFirst: true,
  })
const begun = first()
const [carId] = Object.keys(begun.night.cars!)
const { cap, ...car } = map.cars!.find(({ id }) => id === carId)!
/** Beside the filler, on the side where one can stand. */
const besideCar = {
  x: cap.x + Math.sign(cap.x - car.x - car.width / 2) * 0.55 * TILE,
  y: cap.y,
}
const holds = { ...NO_INPUT, interactHeld: true }
const run = (from: Street, steps: number, inputs = {}, at = 0) =>
  played(from, steps, inputs, { map, first: at }).at(-1)!
const until = (
  from: Street,
  isSo: (street: Street) => boolean,
  inputs = {},
  at = 0,
) => {
  let now = from
  for (let i = 0; i < 1500; i += 1) {
    if (isSo(now)) return { street: now, step: at + i }
    now = stepStreet(map, now, at + i, inputs)
  }
  throw new Error("It never came to that")
}
const foesOf = ({ yard }: Street) => Object.values(yard.foes)
/** With somebody at the car until the enemy comes. */
const cameTo = (players: readonly string[]) =>
  until(
    withFighter(first(players), besideCar),
    (street) => foesOf(street).length > 0,
    { ann: holds },
  )
const came = cameTo(["ann"])

describe("the first trip, as it begins", () => {
  it("has one car with fuel, the nearest to the inn's door, and nobody about", () => {
    const { door } = map.home
    const farTo = (at: Readonly<{ x: number; y: number }>) =>
      farBetween(at, middleOf(door))
    expect(Object.values(begun.night.cars!)).toEqual([0])
    expect(farTo(cap)).toBe(
      Math.min(...map.cars!.map((each) => farTo(each.cap))),
    )
    expect(foesOf(begun)).toEqual([])
    expect(begun.night.captive).toBeUndefined()
    const later = run(begun, 400)
    expect(foesOf(later)).toEqual([])
    expect(later.yard.phase.kind).toBe("fight")
  })

  it("has no hurry: the minute doesn't run", () => {
    const out = run(withFighter(begun, besideCar), 200)
    expect(out.night.spent).toEqual({})
    expect(clockOf(map, out, "ann")).toBeNull()
  })
})

describe("where one can go on the first trip", () => {
  const area = firstArea(map)
  const isOn = ({ x, y }: Point, { width, height, ...from }: Rect) =>
    x >= from.x && x <= from.x + width && y >= from.y && y <= from.y + height
  const ways = [-1, 0, 1].flatMap((moveX) =>
    [-1, 0, 1].map((moveY) => ({ moveX, moveY })),
  )
  /** Everywhere that somebody is who only runs or rolls this way, from beside the car. */
  const placesOf = (
    way: (typeof ways)[number],
    rolls: boolean,
    from = withFighter(begun, besideCar),
  ) =>
    played(from, 150, { ann: doing({ rolls }, way) }, { map }).map(
      ({ yard }) => yard.fighters.ann,
    )

  it("is only right before the door and round the car, whichever way they go", () => {
    for (const way of ways)
      for (const rolls of [false, true])
        for (const at of placesOf(way, rolls)) expect(isOn(at, area)).toBe(true)
    const across = Math.max(area.width, area.height)
    expect(across).toBeLessThanOrEqual(16 * TILE)
  })

  it("has the car in it, with room all around for a roll", () => {
    const room = 2.5 * TILE
    for (const at of [besideCar, ...map.home.starts]) {
      expect(at.x - area.x).toBeGreaterThanOrEqual(room)
      expect(area.x + area.width - at.x).toBeGreaterThanOrEqual(room)
      expect(at.y - area.y).toBeGreaterThanOrEqual(room)
      expect(area.y + area.height - at.y).toBeGreaterThanOrEqual(room)
    }
  })

  it("is all of the town on any other trip", () => {
    const { first: _, ...night } = begun.night
    void _
    const places = ways.flatMap((way) =>
      placesOf(way, false, { ...begun, night }).slice(-1),
    )
    expect(places.some((at) => !isOn(at, area))).toBe(true)
  })
})

describe("the one enemy of the first trip", () => {
  it("comes while the fuel runs, from where one can't be surprised by them", () => {
    const { street } = came
    const [foe] = foesOf(street)
    expect(foe.kind).toBe("clay")
    const ran = street.night.cars![carId]
    expect(ran).toBeGreaterThan(0)
    expect(ran).toBeLessThan(NIGHT.siphon.takes)
    expect(farBetween(foe, street.yard.fighters.ann)).toBeGreaterThan(
      RAID.hunters.clay.runsFrom * 2,
    )
  })

  it("gives its sign from far enough off for one to see it", () => {
    for (let seed = 1; seed <= 24; seed += 1) {
      const isWarning = (street: Street) => foesOf(street)[0]?.does === "warns"
      const { street } = until(
        ...([withFighter(first(["ann"], seed), besideCar), isWarning] as const),
        ...([{ ann: holds }] as const),
      )
      const far = farBetween(foesOf(street)[0], street.yard.fighters.ann)
      expect(far, `${seed}`).toBeGreaterThan(1.8 * TILE)
    }
  })

  it("lunges at who only stands there, after a sign that is far longer than usual", () => {
    const { street, step } = came
    const warned = until(
      ...([
        street,
        (now) => foesOf(now)[0].does === "warns",
        {},
        step,
      ] as const),
    )
    const ran = until(
      ...([warned.street, (now) => foesOf(now)[0].does !== "warns"] as const),
      ...([{}, warned.step] as const),
    )
    expect(foesOf(ran.street)[0].does).toBe("runs")
    expect(ran.step - warned.step).toBeGreaterThanOrEqual(
      2 * RAID.hunters.clay.warns,
    )
  })

  it("misses who rolls aside once they run", () => {
    const { street, step } = came
    const lunges = until(
      ...([street, (now) => foesOf(now)[0].does === "runs", {}, step] as const),
    )
    const [{ way }] = foesOf(lunges.street)
    const rolls = doing({ rolls: true, way: (way + 1024) % 4096 })
    const rolled = stepStreet(map, lunges.street, lunges.step, { ann: rolls })
    const after = run(rolled, 12, {}, lunges.step + 1)
    expect(after.yard.fighters.ann.down).toBeUndefined()
    expect(foesOf(after)[0].does).toBe("rests")
  })

  it("is the only one: nobody else comes after they are gone", () => {
    const { street, step } = came
    const gone = { ...street, yard: { ...street.yard, foes: {} } }
    const held = until(
      ...([gone, ({ night }) => night.packs.ann.length > 0] as const),
      ...([{ ann: holds }, step] as const),
    )
    expect(foesOf(run(held.street, 600, {}, held.step))).toEqual([])
  })
})

describe("whoever falls on the first trip", () => {
  const { street, step } = came
  const fell = until(
    ...([street, ({ yard }) => Boolean(yard.fighters.ann.down)] as const),
    ...([{}, step] as const),
  )

  it("gets up again right there, with all that they had", () => {
    expect(fell.street.yard.phase.kind).toBe("fight")
    const lying = fell.street.yard.fighters.ann
    const up = until(
      ...([fell.street, ({ yard }) => !yard.fighters.ann.down] as const),
      ...([{}, fell.step] as const),
    )
    const { ann } = up.street.yard.fighters
    expect([ann.x, ann.y]).toEqual([lying.x, lying.y])
    expect(ann.hearts).toBeGreaterThan(0)
    expect(ann.found).toEqual(lying.found)
    expect(up.step - fell.step).toBeLessThan(5 * 20)
  })

  it("has a moment to do something before the next lunge", () => {
    const up = until(
      ...([fell.street, ({ yard }) => !yard.fighters.ann.down] as const),
      ...([{}, fell.step] as const),
    )
    const again = until(
      ...([up.street, (now) => foesOf(now)[0].does === "runs"] as const),
      ...([{}, up.step] as const),
    )
    expect(again.step - up.step).toBeGreaterThan(40)
  })

  it("gets up for two as well, whether or not the other one helps", () => {
    const two = cameTo(["ann", "bob"])
    const down = { hearts: 0, down: { since: two.step, helped: 0 } }
    const both = withFighter(withFighter(two.street, down), down, "bob")
    const after = run(both, NIGHT.first.lies + 2, {}, two.step)
    expect(after.yard.phase.kind).toBe("fight")
    for (const { down } of Object.values(after.yard.fighters))
      expect(down).toBeUndefined()
  })
})

describe("the end of the first trip", () => {
  const door = middleOf(map.home.door)
  const leaves = (street: Street) =>
    stepLeaving(
      map,
      withNight(street, { leaves: { ann: NIGHT.goesIn, bob: NIGHT.goesIn } }),
    ).goIn.length > 0
  const withFuel = (street: Street, id = "ann") =>
    withNight(street, {
      packs: { ...street.night.packs, [id]: packOf(["littleFuel"]) },
    })

  it("comes as somebody goes in with the fuel, and not without it", () => {
    const there = withFighter(begun, door)
    expect(leaves(there)).toBe(false)
    expect(leaves(withFuel(there))).toBe(true)
    expect(leaves(withFuel(withFighter(begun, besideCar)))).toBe(false)
  })

  it("comes for two as soon as the one with the fuel is in", () => {
    const two = withFighter(first(["ann", "bob"]), door, "bob")
    expect(leaves(two)).toBe(false)
    expect(leaves(withFuel(two))).toBe(false)
    expect(leaves(withFuel(two, "bob"))).toBe(true)
  })

  it("waits for who lies there, for them to lose nothing", () => {
    const two = withFuel(withFighter(first(["ann", "bob"]), door))
    const down = { hearts: 0, down: { since: 0, helped: 0 } }
    expect(leaves(withFighter(two, down, "bob"))).toBe(false)
    expect(leaves(two)).toBe(true)
  })

  it("can still come if the one with the fuel is gone", () => {
    const two = withFuel(first(["ann", "bob"]), "bob")
    const empty = withNight(two, { cars: {}, first: { came: 0 } })
    expect(run(empty, 1).night.cars).toEqual({})
    const gone = { bob: { ...NO_INPUT, away: "briefly" as const } }
    expect(run(empty, 1, gone).night.cars).toEqual({ [carId]: 0 })
  })

  it("is told to a friend's window like any night", () => {
    expect(isNight(begun.night)).toBe(true)
    expect(isNight(came.street.night)).toBe(true)
    expect(isNight({ ...begun.night, first: { came: "soon" } })).toBe(false)
  })
})
