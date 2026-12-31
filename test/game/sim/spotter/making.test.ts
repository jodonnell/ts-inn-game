import { describe, expect, it } from "vitest"
import {
  LASTING,
  levelOf,
  MAKES,
  type MakeId,
} from "@/src/game/sim/refuge/making"
import { SCRAP } from "@/src/game/sim/refuge/numbers"
import { inTown } from "@/src/game/sim/refuge/places"
import type { Refuge, Thing } from "@/src/game/sim/refuge/state"
import { isAnswer, talkOf, whyNot } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import {
  knockedDown,
  liesFor,
  topOf,
  type Drone,
} from "@/src/game/sim/spotter/drone"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { doesText, MADE_NAMES } from "@/src/game/ui/refuge/words"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { MADE_ROUNDS } from "@/src/outside/town/sim/gives"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { packOf } from "@/src/outside/town/sim/packing"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"

const RECIPES = Object.values(MAKES).flatMap(({ of }) => of)

/* What the two make of what there is, before one of them goes out. */

const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const step = (state: SpotterState, input: Partial<PlayerInput> = {}) =>
  tickSpotter(state, { p1: { ...NO_INPUT, ...input } })
/** The first of them asks there. */
const asksAt = (state: SpotterState, spot: Point): SpotterState => {
  const { yard } = state
  const p1 = { ...yard.fighters.p1, ...inTown(yard.map, spot) }
  const fighters = { ...yard.fighters, p1 }
  return step(
    { ...state, yard: { ...yard, fighters } },
    { interactPressed: true },
  )
}
const makes = (state: SpotterState, ...all: readonly MakeId[]) =>
  all.reduce((now, id) => step(now, { choice: `make:${id}` }), state)
const withBag = (state: SpotterState, bag: Partial<Refuge["bag"]>) => ({
  ...state,
  refuge: { ...state.refuge, bag: { ...state.refuge.bag, ...bag } },
})
const RICH = { metal: 9, wood: 9, treat: 9 }
const rich = withBag(begun, RICH)
const atBench = (state: SpotterState) => asksAt(state, REFUGE.bench)
const choicesOf = (state: SpotterState) =>
  talkOf(asOne(state, "p1").refuge)?.choices ?? []
const cartridgesIn = ({ yard }: SpotterState) =>
  roundsOf(yard.fighters.p1).cartridges

describe("what things are made of", () => {
  it("is never what keeps somebody alive", () => {
    const vital: readonly Thing[] = [
      ...(["medicine", "battery", "fuel", "food"] as const),
    ]
    for (const of of RECIPES)
      for (const each of vital) expect(of).not.toHaveProperty(each)
  })

  it("is another mix for each", () => {
    const all = RECIPES.map((of) => JSON.stringify(of))
    expect(new Set(all).size).toBe(all.length)
  })

  it("is there at first for some of it, but not for all", () => {
    const { bag } = begun.refuge
    const canMake = (of: Partial<Refuge["bag"]>) =>
      Object.entries(of).every(([what, many]) => bag[what as Thing] >= many)
    // Plates for a vest one has to find.
    for (const [id, { of }] of Object.entries(MAKES))
      expect(canMake(of[0])).toBe(id !== "vest")
    const sumOf = (all: readonly number[]) =>
      all.reduce((sum, each) => sum + each, 0)
    const asked = Object.values(MAKES).flatMap(({ of }) => Object.values(of[0]))
    expect(sumOf(asked)).toBeGreaterThan(sumOf(Object.values(bag)))
  })

  it("leaves everybody in need of a trip", () => {
    const { refuge } = begun
    const evening: Refuge = { ...refuge, phase: "evening" }
    for (const thing of ["battery", "fuel", "metal"] as const)
      expect(whyNot(evening, "mechanic", thing)).not.toBeNull()
    expect(refuge.bag.medicine + refuge.bag.food).toBe(0)
    expect(refuge.bag.metal).toBeLessThan(SCRAP)
  })
})

it("nothing is made of what somebody would be glad of as a gift", () => {
  for (const of of RECIPES) expect(of).not.toHaveProperty("treat")
})

describe("making things at the workbench", () => {
  it("takes what they are made of, and more for the next level", () => {
    const made = makes(atBench(rich), "vest")
    expect(levelOf(made.refuge, "vest")).toBe(1)
    for (const [what, many] of Object.entries(MAKES.vest.of[0]))
      expect(made.refuge.bag[what as Thing]).toBe(9 - many)
    const sum = (id: MakeId, level: number) =>
      Object.values(MAKES[id].of[level]).reduce((all, each) => all + each, 0)
    for (const id of LASTING) expect(sum(id, 1)).toBeGreaterThan(sum(id, 0))
  })

  it("is done once there is no higher level", () => {
    for (const id of LASTING) {
      const all = MAKES[id].of.map(() => id)
      const made = makes(atBench(rich), ...all)
      expect(levelOf(made.refuge, id)).toBe(all.length)
      expect(choicesOf(made)).not.toContain(`make:${id}`)
      expect(makes(made, id).refuge).toEqual(made.refuge)
    }
  })

  it("does nothing with too little for it", () => {
    const poor = atBench(withBag(begun, { metal: 0, wood: 0, treat: 0 }))
    expect(choicesOf(poor)).toContain("make:vest")
    expect(makes(poor, "vest", "frame", "rounds").refuge).toEqual(poor.refuge)
  })

  it("goes on in the evening too, with what was brought home", () => {
    const home = comeHome(goOutThere(rich, "p1"), "home")
    const made = makes(atBench(home), "vest")
    expect(levelOf(made.refuge, "vest")).toBe(1)
  })

  it("is done nowhere else", () => {
    for (const spot of [REFUGE.door, STATION])
      expect(choicesOf(asksAt(rich, spot)).join()).not.toContain("make")
  })

  it("is there again on the next day", () => {
    const made = makes(atBench(rich), "vest", "frame")
    const { made: later } = comeHome(goOutThere(made, "p1"), "fell").refuge
    expect(later?.owns).toEqual(["vest", "frame"])
  })

  it("comes over the network", () => {
    const made = makes(atBench(rich), "vest", "rounds")
    expect(stateOf(JSON.parse(JSON.stringify(made)))).toEqual(made)
  })
})

describe("out there", () => {
  const plain = goOutThere(rich, "p1")

  it("one takes a hit more with the vest", () => {
    expect(plain.yard.fighters.p1.hearts).toBe(HUNT.hearts)
    const { hearts, gear } = goOutThere(makes(atBench(rich), "vest"), "p1").yard
      .fighters.p1
    expect([hearts, gear?.hearts]).toEqual([HUNT.hearts + 1, HUNT.hearts + 1])
  })

  it("one takes another with the second plate, and goes faster in better boots", () => {
    const walker = (...all: readonly MakeId[]) =>
      goOutThere(makes(atBench(rich), ...all), "p1").yard.fighters.p1
    expect(walker("vest", "vest").hearts).toBe(HUNT.hearts + 2)
    const speeds = [walker(), walker("boots"), walker("boots", "boots")].map(
      ({ gear }) => gear!.speed,
    )
    expect(speeds).toEqual([...new Set(speeds)].sort((a, b) => a - b))
  })

  /** Home again with so many hits taken, and at the workbench. */
  const homeHit = (state: SpotterState, hits: number) => {
    const { yard } = state
    const { p1 } = yard.fighters
    const fighters = {
      ...yard.fighters,
      p1: { ...p1, hearts: p1.hearts - hits },
    }
    return atBench(comeHome({ ...state, yard: { ...yard, fighters } }, "home"))
  }
  const heartsOf = ({ refuge, ...state }: SpotterState) =>
    goOutThere({ ...state, refuge: { ...refuge, phase: "leaving" } }, "p1").yard
      .fighters.p1.hearts

  it("a hit tears the vest until it is mended with scrap", () => {
    const out = goOutThere(makes(atBench(rich), "vest", "vest"), "p1")
    const home = homeHit(out, 1)
    expect(heartsOf(home)).toBe(HUNT.hearts + 1)
    const mended = makes(home, "vest")
    expect(mended.refuge.bag).toEqual({
      ...home.refuge.bag,
      metal: home.refuge.bag.metal - 1,
    })
    expect(heartsOf(mended)).toBe(HUNT.hearts + 2)
    expect(choicesOf(mended)).not.toContain("make:vest")
  })

  it("no more is torn than there is of it, and none by a trip without a hit", () => {
    const out = goOutThere(makes(atBench(rich), "vest"), "p1")
    expect(heartsOf(homeHit(out, 0))).toBe(HUNT.hearts + 1)
    expect(heartsOf(homeHit(out, 2))).toBe(HUNT.hearts)
    expect(heartsOf(makes(homeHit(out, 2), "vest"))).toBe(HUNT.hearts + 1)
  })

  it("the backpack holds more with the frame, also on its way over the network", () => {
    const once = goOutThere(makes(atBench(rich), "frame"), "p1")
    const out = goOutThere(makes(atBench(rich), "frame", "frame"), "p1")
    const { places } = out.town!.night!
    expect(once.town!.night!.places).toBeGreaterThan(plain.town!.night!.places)
    expect(places).toBeGreaterThan(once.town!.night!.places)
    const pack = packOf(Array(places).fill("bandage"), places)
    const night = { ...out.town!.night!, packs: { p1: pack } }
    const home = comeHome({ ...out, town: { ...out.town!, night } }, "home")
    expect(home.refuge.pack).toHaveLength(places)
    expect(stateOf(JSON.parse(JSON.stringify(home)))).toEqual(home)
  })

  it("rounds that were made come on top of those one always has", () => {
    expect(cartridgesIn(plain)).toBe(RAID.pistol.starts)
    const out = goOutThere(makes(atBench(rich), "rounds", "rounds"), "p1")
    const { gives } = MADE_ROUNDS.cartridges
    expect(cartridgesIn(out)).toBe(RAID.pistol.starts + 2 * gives)
    // They are in the pockets now, and not made again for the next trip.
    expect(out.refuge.made?.rounds).toBe(0)
  })

  it("smoke is made one by one, and stays until it is used", () => {
    const made = makes(atBench(rich), "smoke", "smoke")
    expect(goOutThere(made, "p1").refuge.made?.smokes).toBe(2)
  })

  it("no more rounds are made than one can carry", () => {
    const many = Array<MakeId>(9).fill("rounds")
    const { made } = makes(atBench(rich), ...many).refuge
    expect(made!.rounds).toBeLessThanOrEqual(MADE_ROUNDS.cartridges.most)
  })

  it("the drone goes higher, and then is sooner back up", () => {
    const flies = (...all: readonly MakeId[]) =>
      goOutThere(makes(atBench(rich), ...all), "p1").hunt.drone
    expect(topOf(flies("aerial"))).toBeGreaterThan(topOf(flies()))
    const lies = (drone: Drone) => liesFor(knockedDown(drone))
    expect(lies(flies("aerial"))).toBe(lies(flies()))
    expect(lies(flies("aerial", "aerial"))).toBeLessThan(lies(flies()))
  })
})

it("has words for each level, and for what it takes", () => {
  const seen = new Set<string>()
  for (const id of Object.keys(MAKES) as MakeId[]) {
    MAKES[id].of.forEach((_, level) => seen.add(doesText(id, level)))
    expect(MADE_NAMES[id]).not.toBe("")
    expect(isAnswer(`make:${id}`)).toBe(true)
  }
  expect(seen.size).toBe(RECIPES.length)
  expect([...seen].join()).not.toContain("undefined")
  expect(isAnswer("make:money")).toBe(false)
})
