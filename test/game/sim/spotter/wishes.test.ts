import { describe, expect, it } from "vitest"
import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import {
  PEOPLE,
  type PersonId,
  type Refuge,
  type Thing,
} from "@/src/game/sim/refuge/state"
import { talkOf, whyNot } from "@/src/game/sim/refuge/talk"
import {
  HEARTS,
  manyOf,
  TRIPS,
  wantedOf,
  type Wish,
} from "@/src/game/sim/refuge/wishes"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { stateOf } from "@/src/game/sim/spotter/check"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { fromPlan, inTown } from "@/src/game/sim/refuge/places"
import { sleepOver, wakeUp } from "@/src/game/sim/refuge/night"
import { endOf, lineOf, reportOf, wishOf } from "@/src/game/ui/refuge/words"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"

/* Each of the four asks for one thing before each trip, and thinks more or less of the two for it. */

const begin = (seed = 5) => beginSpotter({ seed, players: ["p1", "p2"] })
const step = (state: SpotterState, input: Partial<PlayerInput> = {}) =>
  tickSpotter(state, { p1: { ...NO_INPUT, ...input } })
const says = (state: SpotterState, choice: string) => step(state, { choice })
const wishesIn = ({ refuge }: SpotterState) => refuge.wishes!
/** With these changes to what somebody asks, or how they feel. */
const wishing = (
  state: SpotterState,
  all: Partial<Record<PersonId, Partial<Wish>>>,
): SpotterState => {
  const wishes = Object.fromEntries(
    PEOPLE.map((who) => [who, { ...wishesIn(state)[who], ...all[who] }]),
  ) as NonNullable<Refuge["wishes"]>
  return { ...state, refuge: { ...state.refuge, wishes } }
}
const having = (state: SpotterState, bag: Partial<Refuge["bag"]>) => ({
  ...state,
  refuge: { ...state.refuge, bag: { ...state.refuge.bag, ...bag } },
})
const evening = (state = begin()) => comeHome(goOutThere(state, "p1"), "home")
const asks = (state: SpotterState, at: Point): SpotterState => {
  const { yard } = state
  const fighters = { ...yard.fighters, p1: { ...yard.fighters.p1, ...at } }
  return step(
    { ...state, yard: { ...yard, fighters } },
    { interactPressed: true },
  )
}
const talksTo = (state: SpotterState, who: PersonId) =>
  asks(state, fromPlan(state.yard.map, state.refuge.people[who]))
const talkIn = (state: SpotterState) => talkOf(asOne(state, "p1").refuge)!
const sleeps = (state: SpotterState) =>
  says(asks(state, inTown(state.yard.map, REFUGE.bed)), "sleep")
/** To the next day, by the rules alone. */
const nextDay = (state: SpotterState) =>
  wakeUp(sleepOver(evening(state))) as SpotterState

describe("what they ask for", () => {
  it("is one thing each, and all of them begin with three hearts", () => {
    const wishes = wishesIn(begin())
    expect(Object.keys(wishes).toSorted()).toEqual(PEOPLE.toSorted())
    for (const { hearts, met } of Object.values(wishes))
      expect([hearts, met]).toEqual([HEARTS.starts, undefined])
  })

  it("isn't what lies about already", () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const state = begin(seed)
      for (const { wants } of Object.values(wishesIn(state)))
        expect(state.refuge.bag[wants]).toBeLessThan(manyOf(wants))
    }
  })

  it("is something else on the next day, and not the same in each game", () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 30; seed += 1) {
      const first = begin(seed)
      const second = nextDay(first)
      for (const who of PEOPLE) {
        const [was, is] = [wishesIn(first)[who], wishesIn(second)[who]]
        expect(is.wants).not.toBe(was.wants)
        expect(is.met).toBeUndefined()
        seen.add(`${who} ${is.wants}`)
      }
    }
    expect(seen.size).toBeGreaterThan(7)
  })

  it("is the same again if nothing else is of any use to them", () => {
    const fed = wishing(begin(), { mechanic: { wants: "food" } })
    const mended: SpotterState = {
      ...fed,
      refuge: { ...fed.refuge, machine: "mended", hand: "well" },
    }
    expect(wishesIn(nextDay(mended)).mechanic.wants).toBe("food")
  })

  it("can be found out there on each trip", () => {
    for (let seed = 0; seed < 12; seed += 1) {
      let state = begin(seed)
      for (let day = 1; day <= 3; day += 1) {
        const out = goOutThere(state, "p1")
        const lies = Object.values(out.town!.night!.lies).flat()
        const has = (thing: Thing) =>
          lies.reduce((sum, each) => {
            const [what, many] = (each && GOOD_FOR[each]) || []
            return what === thing ? sum + many! : sum
          }, 0)
        for (const [what, many] of Object.entries(wantedOf(out.refuge)))
          expect(
            has(what as Thing),
            `${what} on day ${day} of ${seed}`,
          ).toBeGreaterThanOrEqual(many)
        // Everybody stays, for the next one.
        const content = Object.fromEntries(
          PEOPLE.map((who) => [who, { met: true as const }]),
        )
        state = nextDay(wishing(state, content))
      }
    }
  })
})

describe("giving it to them", () => {
  const ready = having(
    wishing(evening(), {
      ...{ cook: { wants: "wood" }, son: { wants: "treat" } },
      mechanic: { wants: "metal" },
    }),
    { wood: 3, treat: 3, metal: 1, food: 5, battery: 2 },
  )

  it("is worth a heart, once", () => {
    const talks = talksTo(ready, "cook")
    expect(talkIn(talks).choices).toContain("give:wood")
    const given = says(talks, "give:wood")
    expect(wishesIn(given).cook).toEqual({
      ...{ hearts: HEARTS.starts + 1, wants: "wood", met: true },
    })
    expect(given.refuge.bag.wood).toBe(2)
    expect(given.refuge.machine).toBe("dead")
    expect(talkIn(given).choices.join()).not.toContain("give:")
  })

  it("is the only thing that they take", () => {
    const { choices } = talkIn(talksTo(ready, "cook"))
    expect(choices.filter((each) => each.startsWith("give:"))).toEqual([
      "give:wood",
    ])
    expect(whyNot(ready.refuge, "cook", "food")).toBe("useless")
    expect(whyNot(ready.refuge, "mechanic", "metal")).toBe("few")
  })

  it("never makes more than five", () => {
    const full = wishing(ready, { son: { hearts: HEARTS.most } })
    const given = says(talksTo(full, "son"), "give:treat")
    expect(wishesIn(given).son.hearts).toBe(HEARTS.most)
  })

  it("counts for medicine once it is in the boy", () => {
    const ill = having(wishing(evening(), { mother: { wants: "medicine" } }), {
      medicine: 1,
    })
    let state = says(talksTo(ill, "mother"), "give:medicine")
    expect(wishesIn(state).mother.met).toBeUndefined()
    state = step(state)
    for (let i = 0; i < 32; i += 1) state = step(state, { interactHeld: true })
    state = step(state)
    expect(wishesIn(state).mother).toMatchObject({ met: true, hearts: 4 })
  })
})

describe("the night", () => {
  const after = (all: Parameters<typeof wishing>[1], state = evening()) =>
    sleepOver(wishing(state, all))
  const HAPPY = Object.fromEntries(
    PEOPLE.map((who) => [who, { met: true as const }]),
  )

  it("costs a heart of who didn't get theirs, and nobody dies of it", () => {
    const { refuge } = after({ ...HAPPY, cook: {} })
    expect(refuge.wishes!.cook.hearts).toBe(HEARTS.starts - 1)
    expect(refuge.wishes!.mechanic.hearts).toBe(HEARTS.starts)
    expect(refuge.report).toContain("cook.sad")
    expect(PEOPLE.every((who) => refuge.people[who].alive)).toBe(true)
  })

  it("has who has none left leave, and ask for nothing any more", () => {
    const night = after({ ...HAPPY, cook: { hearts: 1 } })
    expect(night.refuge.report).toContain("cook.left")
    const { refuge } = wakeUp(night)
    expect(refuge.people.cook.alive).toBe(false)
    expect(wantedOf({ ...refuge, wishes: { ...refuge.wishes! } })).toEqual(
      wantedOf(refuge),
    )
    const others = PEOPLE.filter((who) => who !== "cook")
    const sum = Object.values(wantedOf(refuge)).reduce((all, n) => all + n, 0)
    expect(sum).toBe(
      others.reduce((all, who) => all + manyOf(refuge.wishes![who].wants), 0),
    )
  })

  it.each(["mother", "son"] as const)(
    "has Nora and Toby go together, if it is %s who has had enough",
    (who) => {
      const { people, report } = after({
        ...HAPPY,
        [who]: { hearts: 1 },
      }).refuge
      expect([people.mother.alive, people.son.alive]).toEqual([false, false])
      expect(report.filter((each) => each.endsWith(".left"))).toHaveLength(1)
    },
  )

  it("has who has five hearts give something, each time", () => {
    const full = {
      ...HAPPY,
      cook: { met: true as const, hearts: HEARTS.most },
      son: { met: true as const, hearts: HEARTS.most },
      mother: { met: true as const, hearts: HEARTS.most },
      mechanic: { met: true as const, hearts: HEARTS.most },
    }
    const before = evening()
    const one = after(full, before)
    const { bag, made, report } = one.refuge
    expect(bag.food).toBeGreaterThan(before.refuge.bag.food)
    expect(bag.metal).toBeGreaterThan(before.refuge.bag.metal)
    expect(made!.rounds).toBeGreaterThan(before.refuge.made!.rounds)
    expect(made!.smokes).toBeGreaterThan(before.refuge.made!.smokes)
    expect(report.filter((each) => each.endsWith(".gives"))).toHaveLength(4)
    const next = evening(wakeUp(one) as SpotterState)
    const two = after(full, next)
    expect(two.refuge.bag.food).toBeGreaterThan(next.refuge.bag.food)
    expect(after({ ...HAPPY }).refuge.report).not.toContain("cook.gives")
  })
})

describe("the days", () => {
  it("are five, or fewer once nobody is left", () => {
    let state = begin()
    for (let day = 1; day < TRIPS; day += 1) {
      expect(state.refuge.day).toBe(day)
      const content = Object.fromEntries(
        PEOPLE.map((who) => [who, { hearts: 4 }]),
      )
      state = nextDay(wishing(state, content))
    }
    expect(state.refuge.phase).toBe("leaving")
    expect(nextDay(state).refuge.phase).toBe("over")
    let alone = begin()
    for (let day = 0; day < HEARTS.starts; day += 1) alone = nextDay(alone)
    expect(alone.refuge.phase).toBe("over")
  })

  it("have air for a night only with what was given for it", () => {
    const given = having(
      wishing(evening(), { mechanic: { wants: "battery" } }),
      { battery: 1 },
    )
    const runs = says(talksTo(given, "mechanic"), "give:battery")
    expect(runs.refuge.machine).toBe("tonight")
    const morning = wakeUp(sleepOver(says(runs, "bye"))) as SpotterState
    expect(goOutThere(morning, "p1").refuge.machine).toBe("tonight")
    expect(evening(morning).refuge.machine).toBe("dead")
  })
})

it("comes over the network", () => {
  const slept = sleeps(evening())
  expect(slept.refuge.phase).toBe("morning")
  for (const state of [begin(), slept])
    expect(stateOf(JSON.parse(JSON.stringify(state)))).toEqual(state)
  const wrong = wishing(begin(), { cook: { hearts: 6 } })
  expect(stateOf(JSON.parse(JSON.stringify(wrong)))).toBeNull()
})

it("has words for all of it", () => {
  const told = new Set<string>()
  for (let seed = 0; seed < 40; seed += 1) {
    let state = begin(seed)
    for (let day = 0; day < 3; day += 1) {
      for (const who of PEOPLE) {
        if (!state.refuge.people[who].alive) continue
        const { line, choices } = talkIn(talksTo(state, who))
        expect(lineOf(line), line).not.toBe("")
        told.add(line)
        for (const each of choices.filter((one) => one.startsWith("ask:"))) {
          const answer = talkIn(says(talksTo(state, who), each)).line
          expect(lineOf(answer), answer).not.toBe("")
        }
        const { wants } = wishesIn(state)[who]
        expect(wishOf(who, wants), `${who} ${wants}`).not.toBe("")
        const home = evening(state)
        const full = having(home, { [wants]: 3 })
        const got = says(talksTo(full, who), `give:${wants}`)
        const lines = [
          talkIn(talksTo(home, who)).line,
          talkIn(talksTo(full, who)).line,
          ...(asOne(got, "p1").refuge.shot ? [] : [talkIn(got).line]),
          ...(asOne(got, "p1").refuge.shot
            ? []
            : [talkIn(talksTo(says(got, "bye"), who)).line]),
        ]
        for (const each of lines) expect(lineOf(each), each).not.toBe("")
      }
      const content = Object.fromEntries(
        PEOPLE.map((who, i) => [who, { hearts: 1 + ((seed + i) % 5) }]),
      )
      const night = sleepOver(evening(wishing(state, content)))
      for (const each of night.refuge.report)
        expect(reportOf(each), each).not.toBe("")
      state = wakeUp(night) as SpotterState
      if (state.refuge.phase === "over") break
    }
    for (const who of PEOPLE)
      expect(endOf(who, state.refuge.people[who], state.refuge)).not.toBe("")
  }
  expect(told.size).toBeGreaterThan(9)
})
