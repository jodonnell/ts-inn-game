import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { isBenchChoice, offersOf, type Offer } from "@/src/game/sim/bench"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { GUN_STEPS, KNIFE_STEPS } from "@/src/outside/combat/sim/raid/betters"
import {
  gunWith,
  kitOf,
  roundsOf,
  type FoundId,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  MADE_ROUNDS,
  MENDS,
  STEP_COSTS,
  WARES,
} from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { NO_INPUT } from "@/src/shared/sim/input"
import { dayOf, timeOf } from "@/src/sim/clock"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { after, pressing, withAt, withTown } from "./days"
import { besideArmorer } from "./atBench"

/* What the armorer makes at his desk: all of it on one panel, which E opens. */

const sent = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld)
const saying = (choice: string) => ({ ...NO_INPUT, choice })
/** With his panel open for ann, and a moment later, as E was only just pressed. */
const opened = (state: WholeState, id = "ann") =>
  after(after(state, 1, { [id]: pressing }), NIGHT.settles + 1)
const offers = (state: WholeState, id = "ann") =>
  offersOf(innWorld, state, id, CONFIG)
const offerOf = (state: WholeState, choice: string, id = "ann") =>
  offers(state, id).find((each) => each.choice === choice)
const has = (state: WholeState, what: readonly LootId[], id = "ann") =>
  withTown(state, {
    packs: { ...state.town!.packs, [id]: packOf(what) },
    people: {
      ...state.town!.people,
      [id]: { ...state.town!.people[id], arms: what as readonly FoundId[] },
    },
  })
const makes = (state: WholeState, choice: string, id = "ann") =>
  after(state, 1, { [id]: saying(choice) })
const kindsIn = (all: readonly Offer[]) => all.map(({ choice }) => choice)
const metalIn = (state: WholeState) => innHas(state.town!, "metal")
const withBlue = (state: WholeState, blue: number) =>
  withTown(state, {
    people: {
      ...state.town!.people,
      ann: { ...state.town!.people.ann, blue },
    },
  })

describe.each([[["ann"]], [["ann", "bob"]]])("the panel for %j", (players) => {
  const rich = besideArmorer(players, 20)
  const open = opened(rich)

  it("opens with E at his desk, and closes on a word or for who walks off", () => {
    expect(actOf(innWorld, rich, rich.players[0], CONFIG)).toEqual({
      ...{ kind: "bench", who: "armorer" },
    })
    expect(open.town!.looks!.ann.maker).toBe("armorer")
    expect(sent(open)).toEqual(open)
    expect(makes(open, "leave").town!.looks).toBeUndefined()
    const walks = after(open, 1, { ann: { ...NO_INPUT, moveX: 1 } })
    expect(walks.town!.looks).toBeUndefined()
    const elsewhere = after(withAt(open, innWorld.desk, "ann"), 1)
    expect(elsewhere.town!.looks).toBeUndefined()
  })

  it("closes once he is no longer at it", () => {
    const { armorer } = open.town!.residents
    const residents = { armorer: { ...armorer!, hungry: true } as const }
    expect(after(withTown(open, { residents }), 1).town!.looks).toBeUndefined()
  })

  it("has the mending of a blue heart first, for who has a broken one", () => {
    expect(kindsIn(offers(open))).not.toContain("make mend")
    const broken = withBlue(open, 0)
    expect(offers(broken)[0]).toMatchObject({
      ...{ choice: "make mend", price: MENDS, metal: 0, lacks: null },
    })
    const mended = makes(broken, "make mend")
    expect(mended.town!.people.ann.blue).toBe(1)
    expect(moneyOf(mended)).toBe(moneyOf(broken) - MENDS)
    expect(metalIn(mended)).toBe(metalIn(broken))
    // He says something about it, for which the panel closes.
    expect(mended.town!.looks).toBeUndefined()
    expect(mended.town!.talks.ann.line).toBe("armorerMends")
    expect(sent(mended)).toEqual(mended)
  })

  it("has the plate, which is one more blue heart for all who have one", () => {
    const { price, needs } = WARES.plate
    const next = makes(open, "make plate")
    expect(next.town!.owns).toEqual(["plate"])
    for (const id of players) expect(next.town!.people[id].blue).toBe(2)
    expect(moneyOf(next)).toBe(moneyOf(open) - price)
    expect(metalIn(next)).toBe(metalIn(open) - needs.metal)
    // It stays where it was, so that the mark isn't on something else then.
    expect(kindsIn(offers(next))).toEqual(kindsIn(offers(open)))
    expect(offerOf(next, "make plate")).toMatchObject({ lacks: "nothing" })
    expect(makes(next, "make plate").town!.owns).toEqual(["plate"])
    expect(sent(next)).toEqual(next)
  })

  it("has rounds for each kind of gun that one has, a few for one piece of metal", () => {
    expect(kindsIn(offers(open))).toContain("make cartridges")
    expect(kindsIn(offers(open))).not.toContain("make shells")
    const armed = has(open, ["shotgun1", "nailer"])
    expect(kindsIn(offers(armed))).toEqual(
      expect.arrayContaining(["make shells", "make nails"]),
    )
    if (players.length > 1)
      expect(kindsIn(offers(armed, "bob"))).not.toContain("make shells")
    const next = makes(armed, "make shells")
    expect(next.town!.people.ann.rounds.shells).toBe(MADE_ROUNDS.shells.gives)
    expect(metalIn(next)).toBe(metalIn(open) - 1)
    expect(moneyOf(next)).toBe(moneyOf(open))
    expect(sent(next)).toEqual(next)
    const out = goOut(next, next.town!)
    expect(roundsOf(out.yard!.fighters.ann).shells).toBe(
      MADE_ROUNDS.shells.gives,
    )
  })

  it("has rounds for the pistol besides those that anybody goes out with", () => {
    const next = makes(open, "make cartridges")
    const out = goOut(next, next.town!)
    expect(roundsOf(out.yard!.fighters.ann).cartridges).toBe(
      RAID.pistol.starts + MADE_ROUNDS.cartridges.gives,
    )
  })

  it("makes no more rounds than one can keep count of", () => {
    let now = open
    for (let i = 0; i < 10; i += 1) now = makes(now, "make cartridges")
    const { cartridges } = now.town!.people.ann.rounds
    expect(cartridges).toBeLessThanOrEqual(MADE_ROUNDS.cartridges.most)
    expect(cartridges).toBeGreaterThan(
      MADE_ROUNDS.cartridges.most - MADE_ROUNDS.cartridges.gives,
    )
    expect(offerOf(now, "make cartridges")).toMatchObject({ lacks: "need" })
  })

  it("betters the pistol and the knife of all, one step after another", () => {
    let now = open
    for (let step = 1; step <= GUN_STEPS; step += 1) {
      const { price, needs } = STEP_COSTS[step - 1]
      expect(offerOf(now, `make pistol ${step}`)).toMatchObject({
        ...{ price, metal: needs.metal, lacks: null, has: step - 1 },
      })
      // None can be left out.
      expect(makes(now, `make pistol ${step + 1}`).town!.owns).toEqual(
        now.town!.owns,
      )
      now = makes(now, `make pistol ${step}`)
    }
    now = makes(now, "make knife 1")
    const out = goOut(now, now.town!)
    for (const id of players)
      expect(out.yard!.fighters[id].gear).toMatchObject({
        ...{ pistol: GUN_STEPS, knife: KNIFE_STEPS },
      })
    // They are still on the panel, with nothing left to be made of them.
    const done = offers(now).filter(({ lacks }) => lacks === "nothing")
    expect(done.map(({ has }) => has)).toEqual([GUN_STEPS, KNIFE_STEPS])
    expect(sent(now)).toEqual(now)
  })

  it("betters just the gun that one has with them", () => {
    const armed = has(has(open, ["shotgun"]), ["shotgun"], players.at(-1))
    const next = makes(armed, "make shotgun 1")
    expect(whatIn(next.town!.packs.ann)).toEqual(["shotgun1"])
    expect(next.town!.people.ann.arms).toEqual(["shotgun1"])
    if (players.length > 1)
      expect(whatIn(next.town!.packs.bob)).toEqual(["shotgun"])
    expect(sent(next)).toEqual(next)
    const out = goOut(next, next.town!)
    expect(kitOf(out.yard!.fighters.ann).arms).toMatchObject([
      { kind: "shotgun", steps: 1 },
    ])
  })

  it("takes metal out of one's own backpack first, and none without enough of it", () => {
    const { metal } = STEP_COSTS[0].needs
    const chest = packOf(Array.from({ length: metal }, () => "metal" as const))
    const own = has(withTown(open, { chest }), ["metal"])
    const next = makes(own, "make pistol 1")
    expect(whatIn(next.town!.packs.ann)).toEqual([])
    expect(metalIn(next)).toBe(1)
    const none = withTown(next, { chest: [] })
    expect(offerOf(none, "make pistol 2")).toMatchObject({ lacks: "metal" })
    expect(makes(none, "make pistol 2").town!.owns).toEqual(["magazine"])
    const poor = {
      ...open,
      takenBefore: open.takenBefore - moneyOf(open) + STEP_COSTS[0].price - 1,
    }
    expect(offerOf(poor, "make pistol 1")).toMatchObject({ lacks: "money" })
    expect(makes(poor, "make pistol 1").town!.owns).toEqual([])
  })
})

it("isn't bought from by who has only just pressed E", () => {
  const just = after(besideArmorer(["ann"], 5), 1, { ann: pressing })
  expect(makes(just, "make pistol 1").town!.owns).toEqual([])
})

it("is open for two at once, and each has theirs", () => {
  const players = ["ann", "bob"]
  const both = opened(opened(besideArmorer(players, 2)), "bob")
  expect(Object.keys(both.town!.looks!)).toEqual(players)
  // One piece is left for one of them, and it isn't had twice.
  const next = after(withTown(both, { chest: packOf(["metal"]) }), 1, {
    ann: saying("make cartridges"),
    bob: saying("make cartridges"),
  })
  const [ann, bob] = players.map((id) => next.town!.people[id].rounds)
  expect(ann.cartridges).toBeGreaterThan(bob.cartridges)
  expect(metalIn(next)).toBe(0)
  expect(Object.keys(next.town!.looks!)).toEqual(players)
})

describe("the same steps once more", () => {
  const open = opened(besideArmorer(["ann"], 20))
  const [first] = STEP_COSTS
  const bettered = makes(has(open, ["nailer"]), "make nailer 1")
  /** With a new one in place of that, which is there. */
  const again = (state: WholeState) =>
    offers(has(state, ["nailer"])).find(({ choice }) =>
      choice.startsWith("make nailer 1"),
    )!
  const half = first.price / 2

  it("cost half once the gun is gone for good", () => {
    expect(again(bettered)).toMatchObject({ price: half, isAgain: true })
    expect(again(bettered).metal).toBeLessThanOrEqual(first.needs.metal / 2)
    const next = makes(has(bettered, ["nailer"]), "make nailer 1 again")
    expect(moneyOf(next)).toBe(moneyOf(bettered) - half)
    // That one is there again, so another would cost all of it.
    const other = withTown(next, { chest: packOf(["nailer1"]) })
    expect(again(other)).toMatchObject({ price: first.price })
    expect(sent(next)).toEqual(next)
  })

  it("cost all of it while it still lies somewhere, or was never made", () => {
    const bag = { ...{ x: 0, y: 0, owner: "ann" }, foes: [] }
    const bags = [{ ...bag, what: [gunWith("nailer", 1)] }]
    expect(again(withTown(bettered, { bags })).price).toBe(first.price)
    const chest = packOf(["nailer1"])
    expect(again(withTown(bettered, { chest })).price).toBe(first.price)
    const lies = { shelf: [null, gunWith("nailer", 2)] }
    const today = { day: 0, trips: 1, left: { lies, uncovered: {} } }
    const isToday = (state: WholeState) =>
      again(withTown(state, { today: { ...today, day: dayNow(state) } }))
    expect(isToday(bettered).price).toBe(first.price)
    // What lay there on a day before is gone.
    expect(again(withTown(bettered, { today })).price).toBe(half)
    const shotgun = offerOf(has(bettered, ["shotgun"]), "make shotgun 1")!
    expect(shotgun.price).toBe(first.price)
  })
})

describe("the same steps while a friend is out", () => {
  const both = ["ann", "bob"]
  const [first] = STEP_COSTS
  const open = opened(besideArmorer(both, 20))
  const bettered = makes(has(open, ["nailer"]), "make nailer 1")
  const plain = has(bettered, ["nailer"])
  /** With bob out there, and that gun in a suitcase or with him. */
  const out = (where: "bag" | "bob" | null) => {
    const state = goOut(plain, plain.town!, false, ["bob"])
    const night = state.town!.night!
    const what = [gunWith("nailer", 1)]
    const bag = { x: 0, y: 0, owner: "ann", foes: [], what }
    return withTown(state, {
      night: {
        ...night,
        ...(where === "bag" && { bags: [bag] }),
        ...(where === "bob" && {
          packs: { ...night.packs, bob: packOf(what) },
        }),
      },
    })
  }
  /** What was paid for whichever is had, by what the panel says. */
  const paid = (state: WholeState, choice: string) =>
    moneyOf(state) - moneyOf(makes(state, choice))

  it("cost all of it for a gun that is still out there, as the panel says", () => {
    for (const where of ["bag", "bob"] as const) {
      expect(offerOf(out(where), "make nailer 1")!.price).toBe(first.price)
      expect(paid(out(where), "make nailer 1")).toBe(first.price)
      expect(paid(out(where), "make nailer 1 again")).toBe(0)
      const next = makes(out(where), "make nailer 1")
      expect(sent(next)).toEqual(next)
    }
  })

  it("cost half for one that is gone", () => {
    expect(paid(out(null), "make nailer 1 again")).toBe(first.price / 2)
  })

  it("cost half only once, for two who ask for it at once", () => {
    const two = opened(has(plain, ["nailer"], "bob"), "bob")
    const words = saying("make nailer 1 again")
    const next = after(two, 1, { ann: words, bob: words })
    expect(moneyOf(two) - moneyOf(next)).toBe(first.price / 2)
    expect(whatIn(next.town!.packs.bob)).toEqual(["nailer"])
  })
})
const dayNow = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)

it("takes only its own words", () => {
  for (const choice of ["make mend", "make shells", "make nailer 2 again"])
    expect(isBenchChoice(choice)).toBe(true)
  for (const choice of [
    "make",
    "make tea",
    "make pistol 9",
    "make pistol 1 again",
  ])
    expect(isBenchChoice(choice)).toBe(false)
})
