import { along, farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { isMakeId, makesLeft, withMade } from "./making"
import { manyOf, withGiven } from "./wishes"
import { REACH, SCRAP } from "./numbers"
import { fromPlan, inTown } from "./places"
import {
  PEOPLE,
  THINGS,
  type Person,
  type PersonId,
  type Refuge,
  type RefugeState,
  type Talk,
  type Thing,
  type Topic,
  type With,
} from "./state"

/*
 * Who says what, and what one can answer. Lines and answers are only named here: what they
 * say is in ui/refuge/words.ts.
 */

export type Said = Readonly<{
  with: With
  line: string
  choices: readonly string[]
}>

const isPerson = (who: With): who is PersonId =>
  PEOPLE.some((each) => each === who)

const TOPICS: Readonly<Record<PersonId, readonly Topic[]>> = {
  mother: ["way", "self", "others"],
  son: ["self", "others"],
  mechanic: ["way", "self", "others"],
  cook: ["way", "self", "others"],
}

/** What of one's things somebody would take now. */
const takes = (refuge: Refuge, who: PersonId): readonly Thing[] => {
  const { wants, met } = refuge.wishes[who]
  return !met && refuge.bag[wants] >= manyOf(wants) ? [wants] : []
}

/** What they would say where that could be found, if that is what they ask for. */
const WAYS: Readonly<Record<PersonId, readonly Thing[]>> = {
  ...{ mother: ["medicine"], son: [], mechanic: ["battery", "fuel"] },
  cook: ["food"],
}
/** They have something to say of themselves for so many days. */
const CHATS = 2

/** How somebody begins, by whether they have what they asked for. */
const opening = (
  { phase, bag, fell, wishes }: Refuge,
  who: PersonId,
): string => {
  const { wants, met } = wishes[who]
  if (phase !== "evening") return `${who}.wants.${wants}`
  if (met) return `${who}.glad`
  if (bag[wants] >= manyOf(wants)) return `${who}.hopes`
  return fell && who === "cook" ? "cook.fell" : `${who}.without`
}

const openingOf = (refuge: Refuge, who: With): string => {
  if (isPerson(who)) return opening(refuge, who)
  if (who === "bed")
    return refuge.phase === "evening" ? "bed.lies" : "bed.early"
  if (who === "door")
    return refuge.phase === "evening" ? "door.late" : "door.out"
  if (who === "station") return "station.waits"
  if (who === "bench") return "bench.waits"
  if (who === "shelf")
    return THINGS.some((each) => refuge.bag[each] > 0)
      ? "shelf.has"
      : "shelf.empty"
  if (refuge.ate) return "fire.warm"
  return refuge.bag.food > 0 ? "fire.eats" : "fire.empty"
}

const answers = (refuge: Refuge, talk: Talk): readonly string[] => {
  const { phase, bag, ate, people } = refuge
  const who = talk.with
  const isBack = phase === "evening"
  if (who === "door") return isBack ? [] : ["go"]
  if (who === "bed") return isBack ? ["sleep"] : []
  if (who === "station") return isBack ? [] : ["fly"]
  if (who === "shelf") return []
  if (who === "bench") return makesLeft(refuge).map((each) => `make:${each}`)
  if (who === "fire") return !ate && bag.food > 0 ? ["eat:food"] : []
  const wish = refuge.wishes[who]
  return TOPICS[who]
    .filter((topic) => !people[who].asked.includes(topic))
    .filter((topic) =>
      topic === "way"
        ? !wish.met && WAYS[who].includes(wish.wants)
        : refuge.day <= CHATS,
    )
    .map((topic) => `ask:${topic}`)
}

const WORDS: readonly string[] = ["go", "fly", "sleep", "wake", "bye"]
const isIn = (all: readonly string[], what: string | undefined) =>
  what !== undefined && all.includes(what)
/** Whether it is something that can ever be answered in here, wherever it comes from. */
export const isAnswer = (choice: string): boolean => {
  const [does, what, ...more] = choice.split(":")
  if (more.length > 0) return false
  if (what === undefined) return isIn(WORDS, does)
  if (does === "give") return isIn(THINGS, what)
  if (does === "eat") return what === "food"
  if (does === "make") return isMakeId(what)
  return does === "ask" && isIn(TOPICS.mother, what)
}

/** What can be given to who one talks to. */
const gives = ({ phase, ...refuge }: Refuge, { with: who }: Talk) =>
  isPerson(who) && phase === "evening"
    ? takes({ ...refuge, phase }, who).map((each) => `give:${each}`)
    : []

/** Whether an answer is something given, and not said. */
export const isGiving = (choice: string) => choice.startsWith("give:")

/** Why somebody wouldn't take this of one, or null if they would. */
export const whyNot = (
  refuge: Refuge,
  who: PersonId,
  what: Thing,
): "few" | "useless" | null => {
  if (takes(refuge, who).includes(what)) return null
  const some = { ...refuge, bag: { ...refuge.bag, [what]: 9 } }
  return takes(some, who).includes(what) ? "few" : "useless"
}

/**
 * What is said now, and all that can be answered, or null while nobody talks. What can be given
 * comes last, for nobody to give anything by mistake.
 */
export const talkOf = (refuge: Refuge): Said | null => {
  const { talk, shot } = refuge
  if (!talk || shot) return null
  return {
    ...talk,
    choices: [...answers(refuge, talk), "bye", ...gives(refuge, talk)],
  }
}

/** So far before them somebody looks for whom they mean. */
const AHEAD = 0.6 * 3200

/** Whom or what one is near enough to, and of two rather whom one looks at. */
export const nearOf = ({ yard, refuge, players }: RefugeState): With | null => {
  if (refuge.phase !== "leaving" && refuge.phase !== "evening") return null
  const own = yard.fighters[players[0].id]
  const places: readonly (readonly [
    With,
    Readonly<{ x: number; y: number }>,
  ])[] = [
    ...PEOPLE.filter((who) => refuge.people[who].alive).map(
      (who) => [who, fromPlan(yard.map, refuge.people[who])] as const,
    ),
    ...(
      [
        ["bed", REFUGE.bed],
        ["fire", REFUGE.fire],
        ["door", REFUGE.door],
        ["shelf", REFUGE.shelf],
        ["bench", REFUGE.bench],
        ["station", STATION],
      ] as const
    ).map(([what, at]) => [what, inTown(yard.map, at)] as const),
  ]
  const by = along(own.way, AHEAD)
  const before = { x: own.x + by.x, y: own.y + by.y }
  const [near] = places
    .map(([what, at]) => ({
      ...{ what, far: farBetween(own, at), off: farBetween(before, at) },
    }))
    .filter(({ far }) => far <= REACH)
    .toSorted((one, other) => one.off - other.off)
  return near?.what ?? null
}

export const startTalk = (refuge: Refuge, who: With): Refuge => ({
  ...refuge,
  talk: { with: who, line: openingOf(refuge, who) },
})

const withPerson = (
  refuge: Refuge,
  who: PersonId,
  change: Partial<Person>,
): Refuge => ({
  ...refuge,
  people: {
    ...refuge.people,
    [who]: { ...refuge.people[who], ...change },
  },
})
const without = (refuge: Refuge, what: Thing, many = 1): Refuge => ({
  ...refuge,
  bag: { ...refuge.bag, [what]: refuge.bag[what] - many },
})

const says = (refuge: Refuge, line: string): Refuge => ({
  ...refuge,
  talk: { ...refuge.talk!, line },
})

/** It is theirs now, as many as they took. */
const withGot = (refuge: Refuge, who: PersonId, what: Thing): Refuge => {
  const many = what === "metal" ? SCRAP : 1
  const got = [...refuge.people[who].got, ...Array<Thing>(many).fill(what)]
  return withPerson(refuge, who, { got })
}

const giving = (refuge: Refuge, who: PersonId, what: Thing): Refuge => {
  if (what === "food") return says(without(refuge, what), `${who}.eats`)
  if (what === "wood") return says(without(refuge, what), `${who}.stove`)
  if (what === "treat") return says(without(refuge, what), `${who}.treat`)
  if (what === "medicine" && who === "mechanic")
    return says({ ...without(refuge, what), hand: "well" }, "mechanic.hand")
  if (what === "medicine")
    return { ...refuge, shot: { held: 0, misses: 0, waits: true } }
  if (who === "mother") return says(without(refuge, what), "mother.heater")
  if (what === "metal")
    return says(
      { ...without(refuge, what, SCRAP), machine: "mended" },
      "mechanic.mends",
    )
  return says(
    { ...without(refuge, what), machine: "tonight" },
    "mechanic.starts",
  )
}

/** What comes of an answer, for all that is decided in the room itself. */
export const answered = (refuge: Refuge, choice: string): Refuge => {
  const { talk } = refuge
  if (!talk || !talkOf(refuge)?.choices.includes(choice)) return refuge
  const who = talk.with
  const [does, what] = choice.split(":")
  if (does === "eat")
    return says({ ...without(refuge, "food"), ate: true }, "fire.ate")
  // They stay there, for more of it.
  if (does === "make" && isMakeId(what)) return withMade(refuge, what)
  if (!isPerson(who) || does === "bye") {
    const { talk: _, ...rest } = refuge
    void _
    if (!isPerson(who)) return rest
    // They go back to what they were at, as they have been talked to.
    const { met: __, ...person } = refuge.people[who]
    void __
    return { ...rest, people: { ...refuge.people, [who]: person } }
  }
  if (does === "give") {
    const given = giving(refuge, who, what as Thing)
    // The medicine is only his once it is in him.
    if (given.shot) return given
    return withGiven(withGot(given, who, what as Thing), who, what as Thing)
  }
  const asked = [...refuge.people[who].asked, what as Topic]
  const next = withPerson(refuge, who, { asked })
  // Without the boy they speak of other things.
  const isAfter = what === "others" && !refuge.people.son.alive
  // Where to look is the same on each day.
  const told = what === "way" ? 1 : refuge.day
  const line = `${who}.${what}${isAfter ? "After" : told}`
  return says(next, line)
}

/** The needle a step on: it goes in while E is held, and where it stops counts. */
export const stepShot = (
  refuge: Refuge,
  isHeld: boolean,
  { from, to, lasts }: Readonly<{ from: number; to: number; lasts: number }>,
): Refuge => {
  const { held, misses, waits } = refuge.shot!
  if (waits) return isHeld ? refuge : { ...refuge, shot: { held, misses } }
  // Whoever still holds it after it went too deep has to let go first.
  if (isHeld)
    return { ...refuge, shot: { held: Math.min(held + 1, lasts + 1), misses } }
  if (held === 0) return refuge
  if (held < from || held > to)
    return { ...refuge, shot: { held: 0, misses: misses + 1 } }
  const { shot: _, ...rest } = refuge
  void _
  const given = withGot(without(rest, "medicine"), "son", "medicine")
  const used = withGiven(given, "mother", "medicine")
  return says({ ...used, dosed: true }, `${refuge.talk!.with}.dosed`)
}
