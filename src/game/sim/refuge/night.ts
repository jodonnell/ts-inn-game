import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { atHome } from "./begin"
import { DAYS, SPARE_ROUNDS, TRUSTS } from "./numbers"
import { NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
import {
  PEOPLE,
  type Person,
  type PersonId,
  type Refuge,
  type RefugeState,
} from "./state"

/* What becomes of everybody until the morning. */

/** What they have eaten or not, once it is too late for it. */
const slept = (person: Person): Person => {
  const { fed, met: _, ...rest } = person
  void _
  return { ...rest, asked: [], got: [], hungry: fed ? 0 : person.hungry + 1 }
}

/** The boy without anything against it: he is dead by the morning. */
const isSpared = ({ dosed, warm, wasWarm }: Refuge) =>
  Boolean(dosed || (warm && !wasWarm))

export const sleepOver = <S extends RefugeState>(state: S): S => {
  const { refuge, step, yard, players } = state
  const { talk: _, dosed, warm, lied, promised, ...rest } = refuge
  void _
  const { people, machine } = refuge
  const { son, mother } = people
  const report: string[] = []
  const all: Record<PersonId, Person> = { ...people }
  let bag = refuge.bag

  const isHungry = (who: PersonId) => people[who].alive && !people[who].fed
  if (son.alive && !isSpared(refuge)) {
    all.son = { ...son, alive: false }
    report.push("son.died")
    const isFound = lied && bag.medicine > 0
    if (isFound) report.push("mother.found")
    all.mother = {
      ...mother,
      trust: mother.trust - (isFound ? 9 : promised ? 3 : 1),
    }
  } else if (son.alive) {
    report.push(dosed ? "son.slept" : "son.warm")
    const kept = bag.food > 0 ? "food" : bag.bowl > 0 ? "bowl" : null
    if (isHungry("son") && kept) {
      bag = { ...bag, [kept]: bag[kept] - 1 }
      all.son = { ...son, fed: true }
      report.push("mother.stole")
    } else if (isHungry("son"))
      report.push(mother.fed ? "mother.shared" : "son.hungry")
  }
  report.push(machine === "dead" ? "air.bad" : `air.${machine}`)
  if (refuge.hand === "bad") report.push(`hand.${refuge.day}`)
  if (isHungry("cook")) report.push("cook.skipped")
  if (isHungry("mechanic")) report.push("mechanic.hungry")
  if (!refuge.ate) report.push("you.hungry")
  let rounds = refuge.rounds
  if (people.mechanic.trust >= TRUSTS && refuge.day < DAYS) {
    const { cartridges } = rounds ?? NO_ROUNDS
    const more = cartridges + SPARE_ROUNDS
    rounds = { ...NO_ROUNDS, ...rounds, cartridges: more }
    report.push("mechanic.spares")
  }
  return {
    ...state,
    yard: atHome(
      ...([yard.map, yard.seed, players.map(({ id }) => id), step] as const),
      REFUGE.beside,
    ),
    refuge: {
      ...{ ...rest, bag, phase: "morning", since: step, report },
      people: Object.fromEntries(
        PEOPLE.map((who) => [who, slept(all[who])]),
      ) as Refuge["people"],
      ...((warm || refuge.wasWarm) && { wasWarm: true as const }),
      ...(rounds && { rounds }),
      // For who asks about it in the morning
      ...(lied && !all.son.alive && { lied }),
      ...(promised && !all.son.alive && { promised }),
    },
  }
}

/** Up again, on the next day, or at the end of it all. */
export const wakeUp = <S extends RefugeState>(state: S): S => {
  const { refuge, step } = state
  if (refuge.day >= DAYS)
    return { ...state, refuge: { ...refuge, phase: "over", since: step } }
  return {
    ...state,
    refuge: {
      ...refuge,
      ...{ day: refuge.day + 1, phase: "leaving", since: step },
    },
  }
}
