import { describe, expect, it } from "vitest"
import { MAKES, type MakeId } from "@/src/game/sim/refuge/making"
import { SCRAP } from "@/src/game/sim/refuge/numbers"
import { inTown } from "@/src/game/sim/refuge/places"
import type { Refuge, Thing } from "@/src/game/sim/refuge/state"
import { isAnswer, talkOf, whyNot } from "@/src/game/sim/refuge/talk"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { topOf } from "@/src/game/sim/spotter/drone"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { answerOf, recipeOf } from "@/src/game/ui/refuge/words"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { MADE_ROUNDS } from "@/src/outside/town/sim/gives"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { packOf } from "@/src/outside/town/sim/packing"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"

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
const atDoor = (state: SpotterState) => asksAt(state, REFUGE.door)
const choicesOf = (state: SpotterState) =>
  talkOf(asOne(state, "p1").refuge)?.choices ?? []
const cartridgesIn = ({ yard }: SpotterState) =>
  roundsOf(yard.fighters.p1).cartridges

describe("what things are made of", () => {
  it("is never what keeps somebody alive", () => {
    const vital: readonly Thing[] = [
      ...(["medicine", "battery", "fuel", "food", "bowl"] as const),
    ]
    for (const { of } of Object.values(MAKES))
      for (const each of vital) expect(of).not.toHaveProperty(each)
  })

  it("is another mix for each", () => {
    const all = Object.values(MAKES).map(({ of }) => JSON.stringify(of))
    expect(new Set(all).size).toBe(all.length)
  })

  it("is there at first for some of it, but not for all", () => {
    const { bag } = begun.refuge
    const canMake = (of: Partial<Refuge["bag"]>) =>
      Object.entries(of).every(([what, many]) => bag[what as Thing] >= many)
    for (const { of } of Object.values(MAKES)) expect(canMake(of)).toBe(true)
    const sumOf = (all: readonly number[]) =>
      all.reduce((sum, each) => sum + each, 0)
    const asked = Object.values(MAKES).flatMap(({ of }) => Object.values(of))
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

describe("making things at the door", () => {
  it("takes what they are made of, and is done once", () => {
    const made = makes(atDoor(rich), "vest")
    expect(made.refuge.made?.owns).toEqual(["vest"])
    for (const [what, many] of Object.entries(MAKES.vest.of))
      expect(made.refuge.bag[what as Thing]).toBe(9 - many)
    expect(choicesOf(made)).not.toContain("make:vest")
    expect(makes(made, "vest").refuge).toEqual(made.refuge)
  })

  it("does nothing with too little for it", () => {
    const poor = atDoor(withBag(begun, { metal: 0, wood: 0, treat: 0 }))
    expect(choicesOf(poor)).toContain("make:vest")
    expect(makes(poor, "vest", "frame", "rounds").refuge).toEqual(poor.refuge)
  })

  it("isn't for the evening", () => {
    const home = comeHome(goOutThere(rich, "p1"), "home")
    expect(choicesOf(atDoor(home))).toEqual(["bye"])
  })

  it("is there again on the next day", () => {
    const made = makes(atDoor(rich), "vest", "frame")
    const { made: later } = comeHome(goOutThere(made, "p1"), "fell").refuge
    expect(later?.owns).toEqual(["vest", "frame"])
  })

  it("comes over the network", () => {
    const made = makes(atDoor(rich), "vest", "rounds")
    expect(stateOf(JSON.parse(JSON.stringify(made)))).toEqual(made)
  })
})

describe("out there", () => {
  const plain = goOutThere(rich, "p1")

  it("one takes a hit more with the vest", () => {
    expect(plain.yard.fighters.p1.hearts).toBe(HUNT.hearts)
    const { hearts, gear } = goOutThere(makes(atDoor(rich), "vest"), "p1").yard
      .fighters.p1
    expect([hearts, gear?.hearts]).toEqual([HUNT.hearts + 1, HUNT.hearts + 1])
  })

  it("the backpack holds more with the frame, also on its way over the network", () => {
    const out = goOutThere(makes(atDoor(rich), "frame"), "p1")
    const { places } = out.town!.night!
    expect(places).toBeGreaterThan(plain.town!.night!.places)
    const pack = packOf(Array(places).fill("bandage"), places)
    const night = { ...out.town!.night!, packs: { p1: pack } }
    const home = comeHome({ ...out, town: { ...out.town!, night } }, "home")
    expect(home.refuge.pack).toHaveLength(places)
    expect(stateOf(JSON.parse(JSON.stringify(home)))).toEqual(home)
  })

  it("rounds that were made come on top of those one always has", () => {
    expect(cartridgesIn(plain)).toBe(RAID.pistol.starts)
    const out = goOutThere(makes(atDoor(rich), "rounds", "rounds"), "p1")
    const { gives } = MADE_ROUNDS.cartridges
    expect(cartridgesIn(out)).toBe(RAID.pistol.starts + 2 * gives)
    // They are in the pockets now, and not made again for the next trip.
    expect(out.refuge.made?.rounds).toBe(0)
  })

  it("smoke is made one by one, and stays until it is used", () => {
    const made = makes(atDoor(rich), "smoke", "smoke")
    expect(goOutThere(made, "p1").refuge.made?.smokes).toBe(2)
  })

  it("no more rounds are made than one can carry", () => {
    const many = Array<MakeId>(9).fill("rounds")
    const { made } = makes(atDoor(rich), ...many).refuge
    expect(made!.rounds).toBeLessThanOrEqual(MADE_ROUNDS.cartridges.most)
  })

  it("the drone goes higher with the longer aerial, which is made at its desk", () => {
    const atDesk = asksAt(rich, STATION)
    const { drone } = goOutThere(makes(atDesk, "aerial"), "p1").hunt
    expect(topOf(drone)).toBeGreaterThan(topOf(plain.hunt.drone))
    expect(choicesOf(atDoor(rich))).not.toContain("make:aerial")
  })
})

it("has words for each, and for what it takes", () => {
  for (const id of Object.keys(MAKES) as MakeId[]) {
    expect(answerOf("door", `make:${id}`)).not.toBe("")
    expect(recipeOf(id)).toMatch(/^\d× /)
    expect(isAnswer(`make:${id}`)).toBe(true)
  }
  expect(isAnswer("make:money")).toBe(false)
})
