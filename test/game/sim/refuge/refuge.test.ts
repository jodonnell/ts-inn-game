import { describe, expect, it } from "vitest"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { whatIn } from "@/src/outside/town/sim/packing"
import { inTown } from "@/src/game/sim/refuge/places"
import { SHOT } from "@/src/game/sim/refuge/numbers"
import type { Thing } from "@/src/game/sim/refuge/state"
import { nearOf, talkOf, whyNot } from "@/src/game/sim/refuge/talk"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { opened } from "../spotter/out"
import {
  at,
  begin,
  choose,
  goOut,
  homeWith,
  ID,
  press,
  refugeOf,
  sleep,
  step,
  talkTo,
  tell,
  wait,
  wake,
  wanting,
} from "./evening"

const choicesOf = (state: SpotterState) =>
  talkOf(refugeOf(state))?.choices ?? []
const lineOf = (state: SpotterState) => talkOf(refugeOf(state))?.line
/** The needle in, right in the middle of where it has to be. */
const inject = (state: SpotterState) =>
  press(state, Math.round((SHOT.from + SHOT.to) / 2))
/** With one's own there, and nothing about. */
const standing = (
  state: SpotterState,
  there: Readonly<{ x: number; y: number }>,
): SpotterState => {
  const { yard, town } = state
  const own = { ...yard.fighters[ID], ...there }
  const night = { ...town!.night!, leaves: { [ID]: 0 } }
  return {
    ...{ ...state, town: { ...town!, night } },
    yard: { ...yard, foes: {}, fighters: { ...yard.fighters, [ID]: own } },
  }
}

describe("before one goes out", () => {
  it("keeps one in there until one says at the door that one goes", () => {
    let state = begin()
    // South is down and to the left on the screen.
    for (let i = 0; i < 200; i += 1) state = step(state, { moveY: 1 })
    const { door } = mapOf(state.yard.map).home
    expect(state.yard.fighters[ID].y).toBeLessThan(door.y + door.height)
    expect(state.refuge.phase).toBe("leaving")
    expect(goOut(state).refuge.phase).toBe("out")
  })

  it("walks nowhere while somebody is talked to", () => {
    const talking = talkTo(begin(), "cook")
    const { x, y } = talking.yard.fighters[ID]
    const later = step(step(talking, { moveX: 1 }), { moveX: 1 })
    expect(later.yard.fighters[ID]).toMatchObject({ x, y })
    expect(refugeOf(choose(later, "bye")).talk).toBeUndefined()
  })

  it("asks each thing only once a day", () => {
    const talking = talkTo(begin(), "mother")
    expect(choicesOf(talking)).toContain("ask:way")
    const told = choose(talking, "ask:way")
    expect(lineOf(told)).toBe("mother.way1")
    expect(choicesOf(told)).not.toContain("ask:way")
  })
})

describe("the way out and back", () => {
  it("leads home through the same door, once one has been away from it", () => {
    const out = opened(goOut(begin()))
    const { door } = mapOf(out.yard.map).home
    const state = wait(
      standing(out, {
        x: Math.round(door.x + door.width / 2),
        y: Math.round(door.y + door.height / 2),
      }),
      NIGHT.goesIn + 1,
    )
    expect(state.refuge.phase).toBe("evening")
    expect(state.town?.night).toBeUndefined()
    expect(state.yard.foes).toEqual({})
  })

  it("puts what was found into one's hands, and leaves weapons and bandages in the backpack", () => {
    const { bag: before } = begin().refuge
    const { refuge } = homeWith(begin(), [
      ...(["food", "tins", "medicine", "metal", "battery"] as const),
      ...(["wood", "littleFuel", "coffee", "silver"] as const),
      ...(["shotgun", "bandage"] as const),
    ])
    const found = {
      ...{ food: 3, medicine: 1, metal: 1, battery: 1 },
      ...{ wood: 1, fuel: 1, treat: 1 },
    }
    for (const [what, many] of Object.entries(found))
      expect(refuge.bag[what as Thing] - before[what as Thing], what).toBe(many)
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
    const farOf = ({ refuge }: SpotterState, who: "mother" | "cook") =>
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

  it("has one at home who runs in, and doesn't stop in the door", () => {
    const out = opened(goOut(begin()))
    const { door, starts } = mapOf(out.yard.map).home
    let state = standing(out, {
      x: Math.round(door.x + door.width / 2),
      y: starts[0].y,
    })
    for (let i = 0; i < 60 && state.refuge.phase === "out"; i += 1)
      state = step(state, { moveY: -1 })
    expect(state.refuge).toMatchObject({ phase: "evening" })
    expect(state.refuge.fell).toBeUndefined()
  })
})

describe("who gets what", () => {
  it("feeds one with a piece of food, and nobody twice", () => {
    const home = wanting(homeWith(begin(), ["tins", "tins"]), { cook: "food" })
    const fed = tell(home, "cook", "give:food")
    expect(fed.refuge.bag.food).toBe(1)
    expect(choicesOf(talkTo(fed, "cook"))).not.toContain("give:food")
  })

  it("lets one eat too, by the fire", () => {
    const state = homeWith(begin(), ["tins"])
    const refuge = refugeOf(choose(at(state, REFUGE.fire), "eat:food"))
    expect(refuge).toMatchObject({ ate: true, bag: { food: 0 } })
  })

  it("has a machine that runs for a night on fuel or a battery, and for good on scrap", () => {
    const state = homeWith(begin(), ["battery", "metal", "metal", "littleFuel"])
    const machine = (what: Thing) =>
      tell(wanting(state, { mechanic: what }), "mechanic", `give:${what}`)
        .refuge.machine
    expect(machine("battery")).toBe("tonight")
    expect(machine("fuel")).toBe("tonight")
    expect(machine("metal")).toBe("mended")
  })

  it("takes both pieces of scrap to mend it", () => {
    const having = (metal: number) => {
      const state = wanting(homeWith(begin(), []), { mechanic: "metal" })
      const bag = { ...state.refuge.bag, metal }
      return { ...state, refuge: { ...state.refuge, bag } }
    }
    expect(choicesOf(talkTo(having(1), "mechanic"))).not.toContain("give:metal")
    const mended = tell(having(2), "mechanic", "give:metal")
    expect(mended.refuge.bag.metal).toBe(0)
  })

  it("takes the battery for the boy's heater, which is then gone for the machine", () => {
    const home = homeWith(begin(), ["battery"])
    const state = wanting(home, { mother: "battery", mechanic: "battery" })
    const { refuge } = tell(state, "mother", "give:battery")
    expect(refuge.bag.battery).toBe(0)
    expect(refuge.machine).toBe("dead")
  })
})

describe("the needle", () => {
  const ready = () =>
    choose(talkTo(homeWith(begin(), ["medicine"]), "mother"), "give:medicine")

  it("helps him if one lets go at the right moment", () => {
    const refuge = refugeOf(inject(ready()))
    expect(refuge.dosed).toBe(true)
    expect(refuge.shot).toBeUndefined()
    expect(refuge.bag.medicine).toBe(0)
  })

  it.each([
    ["too early", Math.floor(SHOT.from / 2)],
    ["too late", SHOT.lasts + 5],
  ])("hurts him %s, and can be tried again", (_, steps) => {
    const missed = press(ready(), steps)
    expect(refugeOf(missed).dosed).toBeUndefined()
    expect(refugeOf(missed).shot).toMatchObject({ misses: 1, held: 0 })
    expect(refugeOf(inject(missed)).dosed).toBe(true)
  })

  it("doesn't go in by the press that one has chosen it with", () => {
    let state = ready()
    for (let i = 0; i < SHOT.from; i += 1)
      state = step(state, { interactHeld: true })
    state = step(state)
    expect(refugeOf(state).shot).toEqual({ held: 0, misses: 0 })
  })

  it("isn't for him any more once the mechanic has it", () => {
    const before = wanting(homeWith(begin(), ["medicine"]), {
      mechanic: "medicine",
    })
    const { refuge } = tell(before, "mechanic", "give:medicine")
    expect(refuge.hand).toBe("well")
    expect(refuge.bag.medicine).toBe(0)
  })
})

describe("a night", () => {
  it("asks once more before one lies down", () => {
    const state = at(homeWith(begin(), []), REFUGE.bed)
    expect(state.refuge.phase).toBe("evening")
    expect(choose(state, "bye").refuge.phase).toBe("evening")
  })

  it("lets one sleep only after one was out", () => {
    expect(choicesOf(at(begin(), REFUGE.bed))).not.toContain("sleep")
  })

  it("has everybody with something to say again", () => {
    const asked = tell(homeWith(begin(), []), "cook", "ask:self")
    expect(asked.refuge.people.cook.asked).toEqual(["self"])
    const { refuge } = wake(sleep(asked))
    expect(refuge).toMatchObject({ day: 2, phase: "leaving" })
    expect(refuge.people.cook.asked).toEqual([])
  })
})

describe("what one did, on the next way out", () => {
  const nextOut = (state: SpotterState) => goOut(wake(sleep(state)))

  it("makes who has eaten harder to hurt", () => {
    const home = homeWith(begin(), ["tins"])
    const eaten = choose(choose(at(home, REFUGE.fire), "eat:food"), "bye")
    const blueOf = (state: SpotterState) =>
      nextOut(state).yard.fighters[ID].blue?.left ?? 0
    expect(blueOf(eaten)).toBe(blueOf(home) + 1)
  })

  it("gives who slept in clean air longer outside", () => {
    const outdoorsOf = (state: SpotterState) => state.town!.night!.outdoors[ID]
    const home = wanting(homeWith(begin(), ["littleFuel"]), {
      mechanic: "fuel",
    })
    expect(
      outdoorsOf(nextOut(tell(home, "mechanic", "give:fuel"))),
    ).toBeGreaterThan(outdoorsOf(nextOut(home)))
  })
})

it("says who is near enough to be talked to, but nobody who is gone", () => {
  const nearSon = (state: SpotterState) => {
    const { yard, refuge } = state
    const { x, y } = refuge.people.son
    const spot = inTown(yard.map, { x: x / TILE, y: y / TILE })
    const own = { ...yard.fighters[ID], ...spot }
    const there = {
      ...state,
      yard: { ...yard, fighters: { ...yard.fighters, [ID]: own } },
    }
    return nearOf(asOne(there, ID))
  }
  const state = begin()
  expect(nearSon(state)).toBe("son")
  const { people } = state.refuge
  const gone = { ...people, son: { ...people.son, alive: false } }
  const refuge = { ...state.refuge, people: gone }
  expect(nearSon({ ...state, refuge })).not.toBe("son")
})

describe("what somebody has been given", () => {
  const gotOf = (state: SpotterState, who: "mother" | "mechanic" | "son") =>
    refugeOf(state).people[who].got

  it("is theirs until they have slept", () => {
    const home = wanting(homeWith(begin(), ["metal", "metal"]), {
      mechanic: "metal",
    })
    expect(gotOf(home, "mechanic")).toEqual([])
    const given = tell(home, "mechanic", "give:metal")
    expect(gotOf(given, "mechanic")).toEqual(["metal", "metal"])
    expect(gotOf(sleep(given), "mechanic")).toEqual([])
  })

  it("is the boy's once it is in him, though his mother asked for it", () => {
    const talks = talkTo(homeWith(begin(), ["medicine"]), "mother")
    const starts = choose(talks, "give:medicine")
    expect(gotOf(starts, "mother")).toEqual([])
    const done = inject(starts)
    expect(gotOf(done, "son")).toEqual(["medicine"])
    expect(gotOf(done, "mother")).toEqual([])
  })

  it("is only what they asked for", () => {
    const home = homeWith(begin(), ["tins", "wood"])
    const bag = { ...home.refuge.bag, metal: 1 }
    const state = { ...home, refuge: { ...home.refuge, bag } }
    const why = (wants: Thing, what: Thing) =>
      whyNot(
        refugeOf(wanting(state, { mechanic: wants })),
        ...(["mechanic", what] as const),
      )
    expect(why("food", "food")).toBeNull()
    expect(why("metal", "metal")).toBe("few")
    expect(why("food", "wood")).toBe("useless")
  })
})

it("begins with what is said, so that nothing is given by mistake", () => {
  const home = homeWith(begin(), ["medicine", "battery", "food"])
  expect(choicesOf(talkTo(home, "mother"))).toEqual([
    ...["ask:way", "ask:self", "ask:others", "bye", "give:medicine"],
  ])
})
