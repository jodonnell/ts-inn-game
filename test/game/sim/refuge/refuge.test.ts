import { describe, expect, it } from "vitest"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { whatIn } from "@/src/outside/town/sim/packing"
import { SHOT } from "@/src/game/sim/refuge/numbers"
import {
  PEOPLE,
  type RefugeState,
  type Thing,
} from "@/src/game/sim/refuge/state"
import { nearOf, talkOf, whyNot } from "@/src/game/sim/refuge/talk"
import {
  at,
  begin,
  choose,
  goOut,
  homeWith,
  ID,
  press,
  sleep,
  step,
  talkTo,
  tell,
  wait,
  wake,
} from "./evening"

const choicesOf = ({ refuge }: RefugeState) => talkOf(refuge)?.choices ?? []
const lineOf = ({ refuge }: RefugeState) => talkOf(refuge)?.line
/** The needle in, right in the middle of where it has to be. */
const inject = (state: RefugeState) =>
  press(state, Math.round((SHOT.from + SHOT.to) / 2))

describe("before one goes out", () => {
  it("begins in the diner, with everybody there and nothing to give", () => {
    const { refuge, yard, town } = begin()
    expect(refuge).toMatchObject({ day: 1, phase: "leaving" })
    expect(Object.values(refuge.bag).every((many) => many === 0)).toBe(true)
    expect(PEOPLE.every((who) => refuge.people[who].alive)).toBe(true)
    expect(yard.foes).toEqual({})
    expect(town?.night).toBeUndefined()
  })

  it("keeps one in there until one says at the door that one goes", () => {
    let state = begin()
    // South is down and to the left on the screen.
    for (let i = 0; i < 200; i += 1) state = step(state, { moveY: 1 })
    const { door } = mapOf("refuge").home
    expect(state.yard.fighters[ID].y).toBeLessThan(door.y + door.height)
    expect(state.refuge.phase).toBe("leaving")
    expect(goOut(state).refuge.phase).toBe("out")
  })

  it("walks nowhere while somebody is talked to", () => {
    const talking = talkTo(begin(), "cook")
    const { x, y } = talking.yard.fighters[ID]
    const later = step(step(talking, { moveX: 1 }), { moveX: 1 })
    expect(later.yard.fighters[ID]).toMatchObject({ x, y })
    expect(choose(later, "bye").refuge.talk).toBeUndefined()
  })

  it("asks each thing only once a day", () => {
    const talking = talkTo(begin(), "mother")
    expect(choicesOf(talking)).toContain("ask:way")
    const told = choose(talking, "ask:way")
    expect(lineOf(told)).toBe("mother.way1")
    expect(choicesOf(told)).not.toContain("ask:way")
    expect(told.refuge.knowsWay).toBe(true)
  })

  it("lets one promise the medicine", () => {
    const { refuge } = tell(begin(), "mother", "promise")
    expect(refuge.promised).toBe(true)
  })
})

describe("the way out and back", () => {
  it("is the town at night, with those who hunt in it", () => {
    const { town, yard } = goOut(begin())
    expect(town?.night).toBeDefined()
    expect(Object.keys(yard.foes).length).toBeGreaterThan(0)
    const { area } = mapOf("refuge").buildings.find(({ id }) => id === "diner")!
    const { y } = yard.fighters[ID]
    expect(y).toBeGreaterThan(area.y + area.height)
  })

  it("leads home through the same door, once one has been away from it", () => {
    let state = goOut(begin())
    const { door } = mapOf("refuge").home
    const { yard, town } = state
    const own = {
      ...yard.fighters[ID],
      x: door.x + door.width / 2,
      y: door.y + door.height / 2,
    }
    state = {
      ...state,
      yard: { ...yard, foes: {}, fighters: { [ID]: own } },
      town: { ...town!, night: { ...town!.night!, leaves: { [ID]: 0 } } },
    }
    state = wait(state, NIGHT.goesIn + 1)
    expect(state.refuge.phase).toBe("evening")
    expect(state.town?.night).toBeUndefined()
    expect(state.yard.foes).toEqual({})
  })

  it("puts what was found into one's hands, and leaves weapons and bandages in the backpack", () => {
    const { refuge } = homeWith(begin(), [
      ...(["food", "tins", "medicine", "metal", "battery"] as const),
      ...(["wood", "littleFuel", "coffee", "silver"] as const),
      ...(["shotgun", "bandage"] as const),
    ])
    expect(refuge.bag).toEqual({
      ...{ food: 3, bowl: 0, medicine: 1, metal: 1, battery: 1 },
      ...{ wood: 1, fuel: 1, treat: 1 },
    })
    expect(whatIn(refuge.pack).toSorted()).toEqual(["bandage", "shotgun"])
  })

  it("has who fell carried home with nothing at all", () => {
    const { refuge } = homeWith(begin(), ["medicine", "shotgun"], "fell")
    expect(refuge.bag.medicine).toBe(0)
    expect(refuge.pack).toEqual([])
    expect(refuge.fell).toBe(true)
  })

  it("has them all run to the door, and go back to what they were at", () => {
    const evening = homeWith(begin(), [])
    const inside = {
      x: REFUGE.inside.x * TILE,
      y: REFUGE.inside.y * TILE,
    }
    const farOf = ({ refuge }: RefugeState, who: "mother" | "cook") =>
      Math.hypot(
        refuge.people[who].x - inside.x,
        refuge.people[who].y - inside.y,
      )
    const met = wait(evening, 80)
    for (const who of ["mother", "cook"] as const)
      expect(farOf(met, who)).toBeLessThan(2.6 * TILE)
    const later = wait(met, 400)
    expect(later.refuge.people.mother).toMatchObject({
      x: evening.refuge.people.mother.x,
    })
  })
})

describe("who gets what", () => {
  it("feeds one with each piece of food, and nobody twice", () => {
    const fed = tell(homeWith(begin(), ["tins", "tins"]), "cook", "give:food")
    expect(fed.refuge.people.cook.fed).toBe(true)
    expect(fed.refuge.bag.food).toBe(1)
    expect(choicesOf(talkTo(fed, "cook"))).not.toContain("give:food")
  })

  it("lets one eat too, by the fire", () => {
    const state = homeWith(begin(), ["tins"])
    const { refuge } = choose(at(state, REFUGE.fire), "eat:food")
    expect(refuge).toMatchObject({ ate: true, bag: { food: 0 } })
  })

  it("has a pot go further than what is in it, if there is wood", () => {
    const without = homeWith(begin(), ["food", "food"])
    expect(choicesOf(talkTo(without, "cook"))).not.toContain("pot")
    const state = homeWith(begin(), ["food", "food", "wood"])
    const { bag } = tell(state, "cook", "pot").refuge
    expect(bag).toMatchObject({ food: 0, wood: 0, bowl: 6 })
  })

  it("has a machine that runs for a night on fuel or a battery, and for good on scrap", () => {
    const state = homeWith(begin(), ["battery", "metal", "metal", "littleFuel"])
    const machine = (choice: string) =>
      tell(state, "mechanic", choice).refuge.machine
    expect(machine("give:battery")).toBe("tonight")
    expect(machine("give:fuel")).toBe("tonight")
    expect(machine("give:metal")).toBe("mended")
  })

  it("takes both pieces of scrap to mend it", () => {
    const one = homeWith(begin(), ["metal"])
    expect(choicesOf(talkTo(one, "mechanic"))).not.toContain("give:metal")
    const two = homeWith(begin(), ["metal", "metal"])
    expect(tell(two, "mechanic", "give:metal").refuge.bag.metal).toBe(0)
  })

  it("warms the boy with a battery too, which is then gone for the machine", () => {
    const state = homeWith(begin(), ["battery"])
    const { refuge } = tell(state, "mother", "give:battery")
    expect(refuge).toMatchObject({ warm: true, bag: { battery: 0 } })
    expect(refuge.machine).toBe("dead")
  })
})

describe("the needle", () => {
  const ready = () =>
    choose(talkTo(homeWith(begin(), ["medicine"]), "son"), "give:medicine")

  it("helps him if one lets go at the right moment", () => {
    const { refuge } = inject(ready())
    expect(refuge.dosed).toBe(true)
    expect(refuge.shot).toBeUndefined()
    expect(refuge.bag.medicine).toBe(0)
  })

  it.each([
    ["too early", Math.floor(SHOT.from / 2)],
    ["too late", SHOT.lasts + 5],
  ])("hurts him %s, and can be tried again", (_, steps) => {
    const before = ready()
    const missed = press(before, steps)
    expect(missed.refuge.dosed).toBeUndefined()
    expect(missed.refuge.shot).toMatchObject({ misses: 1, held: 0 })
    expect(missed.refuge.people.mother.trust).toBeLessThan(
      before.refuge.people.mother.trust,
    )
    expect(inject(missed).refuge.dosed).toBe(true)
  })

  it("doesn't go in by the press that one has chosen it with", () => {
    let state = ready()
    for (let i = 0; i < SHOT.from; i += 1)
      state = step(state, { interactHeld: true })
    state = step(state)
    expect(state.refuge.shot).toEqual({ held: 0, misses: 0 })
  })

  it("isn't for him any more once the mechanic has it, and his mother sees that", () => {
    const before = homeWith(begin(), ["medicine"])
    const { refuge } = tell(before, "mechanic", "give:medicine")
    expect(refuge.hand).toBe("well")
    expect(refuge.bag.medicine).toBe(0)
    expect(refuge.people.mother.trust).toBeLessThan(
      before.refuge.people.mother.trust,
    )
  })
})

describe("a night", () => {
  const reportOf = (state: RefugeState) => state.refuge.report

  it("kills the boy without medicine", () => {
    const morning = sleep(homeWith(begin(), []))
    expect(morning.refuge.phase).toBe("morning")
    expect(morning.refuge.people.son.alive).toBe(false)
    expect(reportOf(morning)).toContain("son.died")
  })

  it("spares him with medicine, for as long as that lasts", () => {
    const evening = homeWith(begin(), ["medicine"])
    const dosed = inject(choose(talkTo(evening, "son"), "give:medicine"))
    const morning = sleep(dosed)
    expect(morning.refuge.people.son.alive).toBe(true)
    const second = sleep(homeWith(wake(morning), []))
    expect(second.refuge.people.son.alive).toBe(false)
  })

  it("spares him by warmth once, and not twice", () => {
    const warmed = (state: RefugeState) =>
      sleep(tell(homeWith(state, ["battery"]), "mother", "give:battery"))
    const first = warmed(begin())
    expect(first.refuge.people.son.alive).toBe(true)
    expect(warmed(wake(first)).refuge.people.son.alive).toBe(false)
  })

  it("has his mother find the medicine that one said there was none of", () => {
    const lied = tell(homeWith(begin(), ["medicine"]), "mother", "lie")
    expect(lied.refuge.lied).toBe(true)
    const morning = sleep(lied)
    expect(reportOf(morning)).toContain("mother.found")
    expect(lineOf(talkTo(wake(morning), "mother"))).toBe("mother.knows")
  })

  it("has her take food for him that was kept while he had none", () => {
    const morning = sleep(homeWith(begin(), ["tins", "tins", "medicine"]))
    // He is dead otherwise, and she takes nothing any more.
    const spared = sleep(
      inject(
        choose(
          talkTo(homeWith(begin(), ["tins", "tins", "medicine"]), "son"),
          "give:medicine",
        ),
      ),
    )
    expect(morning.refuge.bag.food).toBe(2)
    expect(spared.refuge.bag.food).toBe(1)
    expect(reportOf(spared)).toContain("mother.stole")
  })

  it("asks once more before one lies down", () => {
    const state = at(homeWith(begin(), []), REFUGE.bed)
    expect(state.refuge.phase).toBe("evening")
    expect(choose(state, "bye").refuge.phase).toBe("evening")
  })

  it("lets one sleep only after one was out", () => {
    expect(choicesOf(at(begin(), REFUGE.bed))).not.toContain("sleep")
  })
})

describe("what one did, on the next way out", () => {
  const nextOut = (what: Parameters<typeof homeWith>[1], ...did: string[]) => {
    const evening = did.reduce(
      (now, each) =>
        each === "eat"
          ? choose(choose(at(now, REFUGE.fire), "eat:food"), "bye")
          : tell(now, "mechanic", each),
      homeWith(begin(), what),
    )
    return goOut(wake(sleep(evening)))
  }

  it("makes who has eaten harder to hurt", () => {
    expect(nextOut([]).yard.fighters[ID].blue).toBeUndefined()
    expect(nextOut(["tins"], "eat").yard.fighters[ID].blue?.left).toBe(1)
  })

  it("gives who slept in clean air longer outside", () => {
    const outdoorsOf = (state: RefugeState) => state.town!.night!.outdoors[ID]
    expect(outdoorsOf(nextOut(["littleFuel"], "give:fuel"))).toBeGreaterThan(
      outdoorsOf(nextOut([])),
    )
  })

  it("has everybody hungry and with something to say again", () => {
    const { refuge } = wake(
      sleep(tell(homeWith(begin(), ["tins"]), "cook", "give:food")),
    )
    expect(refuge).toMatchObject({ day: 2, phase: "leaving" })
    expect(refuge.people.cook.fed).toBeUndefined()
    expect(refuge.people.cook.asked).toEqual([])
  })

  it("is over after the second night", () => {
    const second = wake(sleep(homeWith(begin(), [])))
    const end = wake(sleep(homeWith(second, [])))
    expect(end.refuge.phase).toBe("over")
  })
})

it("says who is near enough to be talked to, but nobody who is dead", () => {
  const nearSon = (state: RefugeState) => {
    const { x, y } = state.refuge.people.son
    const own = { ...state.yard.fighters[ID], x, y }
    return nearOf({ ...state, yard: { ...state.yard, fighters: { p1: own } } })
  }
  expect(nearSon(begin())).toBe("son")
  const dead = wake(sleep(homeWith(begin(), [])))
  expect(nearSon(dead)).not.toBe("son")
})

describe("what somebody has been given", () => {
  const gotOf = ({ refuge }: RefugeState, who: "mother" | "mechanic" | "son") =>
    refuge.people[who].got

  it("is theirs until they have slept", () => {
    const home = homeWith(begin(), ["metal", "metal", "tins"])
    expect(gotOf(home, "mechanic")).toEqual([])
    const given = tell(home, "mechanic", "give:metal", "give:food")
    expect(gotOf(given, "mechanic")).toEqual(["metal", "metal", "food"])
    expect(gotOf(sleep(given), "mechanic")).toEqual([])
  })

  it("is the boy's once it is in him, whoever took the medicine", () => {
    const talks = talkTo(homeWith(begin(), ["medicine"]), "mother")
    const starts = choose(talks, "give:medicine")
    expect(gotOf(starts, "mother")).toEqual([])
    const done = inject(starts)
    expect(gotOf(done, "son")).toEqual(["medicine"])
    expect(gotOf(done, "mother")).toEqual([])
  })

  it("is only what is of use to them", () => {
    const home = homeWith(begin(), ["metal", "tins", "tins", "wood"])
    const why = (who: "mechanic" | "mother", what: Thing, state = home) =>
      whyNot(state.refuge, who, what)
    expect(why("mechanic", "food")).toBeNull()
    expect(why("mechanic", "metal")).toBe("few")
    expect(why("mother", "wood")).toBe("useless")
    const fed = tell(home, "mother", "give:food")
    expect(why("mother", "food", fed)).toBe("fed")
  })
})

describe("what one can answer", () => {
  const all = (state: RefugeState, who: "mother" | "mechanic") =>
    talkOf(talkTo(state, who).refuge)!.choices

  it("begins with what is said, so that nothing is given by mistake", () => {
    const loaded = homeWith(begin(), ["medicine", "battery", "food"])
    expect(all(loaded, "mother")).toEqual([
      ...["ask:way", "ask:self", "ask:others", "lie", "bye"],
      ...["give:medicine", "give:battery", "give:food"],
    ])
    for (const who of ["mother", "mechanic"] as const) {
      const empty = all(homeWith(begin(), []), who)
      expect(empty.filter((each) => each.startsWith("ask:"))).toHaveLength(3)
    }
  })

  it("has all that somebody would take, however much that is", () => {
    const loaded = homeWith(begin(), [
      ...(["medicine", "metal", "metal", "battery", "littleFuel"] as const),
      "food",
    ])
    const gives = all(loaded, "mechanic").filter((each) =>
      each.startsWith("give:"),
    )
    expect(gives).toHaveLength(5)
  })
})

it("has one at home who runs in, and doesn't stop in the door", () => {
  let state = goOut(begin())
  const [start] = mapOf("refuge").home.starts
  const { door } = mapOf("refuge").home
  const { [ID]: own } = state.yard.fighters
  const x = Math.round(door.x + door.width / 2)
  const fighters = { [ID]: { ...own, x, y: start.y } }
  const { night } = state.town!
  state = {
    ...{ ...state, yard: { ...state.yard, fighters } },
    town: { ...state.town!, night: { ...night!, leaves: { [ID]: 0 } } },
  }
  for (let i = 0; i < 60 && state.refuge.phase === "out"; i += 1)
    state = step(state, { moveY: -1 })
  expect(state.refuge).toMatchObject({ phase: "evening" })
  expect(state.refuge.fell).toBeUndefined()
})
