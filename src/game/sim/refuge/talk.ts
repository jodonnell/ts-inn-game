import { along, farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { isMakeId, makesAt, withMade } from "./making"
import { manyOf, withGiven, type Wish } from "./wishes"
import { POT, REACH, SCRAP } from "./numbers"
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

/** One chats only while there are fewer answers than so many to pick from. */
const FEW = 4

/** What of one's things somebody would take now. */
const takes = (refuge: Refuge, who: PersonId): readonly Thing[] => {
  const wish = refuge.wishes?.[who]
  if (wish) {
    const { wants, met } = wish
    return !met && refuge.bag[wants] >= manyOf(wants) ? [wants] : []
  }
  const { bag, people, dosed, warm, hand, machine } = refuge
  const has = (what: Thing, many = 1) => bag[what] >= many
  const eats =
    !people[who].fed && (["bowl", "food"] as const).filter((each) => has(each))
  const ill = people.son.alive && !dosed && has("medicine")
  const own: Readonly<Record<PersonId, readonly (Thing | false)[]>> = {
    mother: [
      ill && "medicine",
      people.son.alive && !warm && has("battery") && "battery",
    ],
    son: [ill && "medicine"],
    mechanic: [
      machine !== "mended" && has("metal", SCRAP) && "metal",
      machine === "dead" && has("fuel") && "fuel",
      machine === "dead" && has("battery") && "battery",
      hand === "bad" && has("medicine") && "medicine",
    ],
    cook: [],
  }
  return [
    ...own[who].filter((each) => each !== false),
    ...(eats || []),
    ...(has("treat") ? (["treat"] as const) : []),
  ]
}

/** What they would say where that could be found, if that is what they ask for. */
const WAYS: Readonly<Record<PersonId, readonly Thing[]>> = {
  ...{ mother: ["medicine"], son: [], mechanic: ["battery", "fuel"] },
  cook: ["food"],
}
/** They have something to say of themselves for so many days. */
const CHATS = 2

/** How somebody begins who asks for one thing. */
const wishing = (
  { phase, bag, fell }: Refuge,
  who: PersonId,
  { wants, met }: Wish,
): string => {
  if (phase !== "evening") return `${who}.wants.${wants}`
  if (met) return `${who}.glad`
  if (bag[wants] >= manyOf(wants)) return `${who}.hopes`
  return fell && who === "cook" ? "cook.fell" : `${who}.without`
}

/** How somebody begins, by all that has happened. */
const opening = (refuge: Refuge, who: PersonId): string => {
  const { day, phase, people, bag, dosed, warm, fell, machine, hand } = refuge
  const wish = refuge.wishes?.[who]
  if (wish) return wishing(refuge, who, wish)
  const isBack = phase === "evening"
  const { trust } = people[who]
  switch (who) {
    case "mother":
      if (!people.son.alive) {
        if (refuge.lied && bag.medicine > 0) return "mother.knows"
        return refuge.promised ? "mother.promisedGone" : "mother.gone"
      }
      if (!isBack) return day === 1 ? "mother.first" : "mother.again"
      if (dosed) return "mother.thanks"
      if (refuge.lied) return "mother.lied"
      if (bag.medicine > 0) return "mother.asks"
      if (warm) return "mother.warm"
      return refuge.promised ? "mother.promisedNone" : "mother.none"
    case "son":
      if (!isBack) return day === 1 ? "son.first" : "son.again"
      return dosed ? "son.better" : "son.evening"
    case "mechanic":
      if (trust < -1) return "mechanic.cold"
      if (!isBack) {
        if (machine === "mended") return "mechanic.proud"
        return day === 1 ? "mechanic.first" : "mechanic.again"
      }
      if (machine !== "dead") return "mechanic.runs"
      if (hand === "bad" && bag.medicine > 0) return "mechanic.eyes"
      return "mechanic.waits"
    case "cook":
      if (fell && isBack) return "cook.fell"
      if (!isBack) return day === 1 ? "cook.first" : "cook.again"
      if (bag.bowl > 0) return "cook.served"
      return bag.food > 0 ? "cook.sees" : "cook.nothing"
  }
}

const openingOf = (refuge: Refuge, who: With): string => {
  if (isPerson(who)) return opening(refuge, who)
  if (who === "bed")
    return refuge.phase === "evening" ? "bed.lies" : "bed.early"
  if (who === "door")
    return refuge.phase === "evening" ? "door.late" : "door.out"
  if (who === "station") return "station.waits"
  if (who === "shelf")
    return THINGS.some((each) => refuge.bag[each] > 0)
      ? "shelf.has"
      : "shelf.empty"
  if (refuge.ate) return "fire.warm"
  return refuge.bag.food + refuge.bag.bowl > 0 ? "fire.eats" : "fire.empty"
}

const answers = (refuge: Refuge, talk: Talk): readonly string[] => {
  const { phase, bag, ate, promised, lied, people } = refuge
  const who = talk.with
  const isBack = phase === "evening"
  const makes = makesAt(refuge, who).map((each) => `make:${each}`)
  if (who === "door") return isBack ? [] : ["go", ...makes]
  if (who === "bed") return isBack ? ["sleep"] : []
  if (who === "station") return isBack ? [] : ["fly", ...makes]
  if (who === "shelf") return []
  if (who === "fire")
    return ate
      ? []
      : (["bowl", "food"] as const).flatMap((each) =>
          bag[each] > 0 ? [`eat:${each}`] : [],
        )
  const wish = refuge.wishes?.[who]
  if (wish)
    return TOPICS[who]
      .filter((topic) => !people[who].asked.includes(topic))
      .filter((topic) =>
        topic === "way"
          ? !wish.met && WAYS[who].includes(wish.wants)
          : refuge.day <= CHATS,
      )
      .map((topic) => `ask:${topic}`)
  const isPot =
    who === "cook" && isBack && bag.food >= POT.least && bag.wood > 0
  const isAsked =
    isBack &&
    who === "mother" &&
    people.son.alive &&
    !lied &&
    takes(refuge, who).includes("medicine")
  const isPromise = who === "mother" && people.son.alive && !isBack && !promised
  const acts = [...(isPot ? ["pot"] : []), ...(isPromise ? ["promise"] : [])]
  const last = isAsked ? ["lie"] : []
  const topics = (who === "mother" && !people.son.alive ? [] : TOPICS[who])
    .filter((topic) => !people[who].asked.includes(topic))
    .map((topic) => `ask:${topic}`)
  const free = Math.max(0, FEW - acts.length - last.length)
  return [...acts, ...topics.slice(0, free), ...last]
}

const WORDS: readonly string[] = ["go", "fly", "sleep", "wake", "bye"]
const DEEDS: readonly string[] = ["lie", "pot", "promise"]
const EATEN: readonly string[] = ["food", "bowl"]
const isIn = (all: readonly string[], what: string | undefined) =>
  what !== undefined && all.includes(what)
/** Whether it is something that can ever be answered in here, wherever it comes from. */
export const isAnswer = (choice: string): boolean => {
  const [does, what, ...more] = choice.split(":")
  if (more.length > 0) return false
  if (what === undefined) return isIn([...WORDS, ...DEEDS], does)
  if (does === "give") return isIn(THINGS, what)
  if (does === "eat") return isIn(EATEN, what)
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
): "few" | "fed" | "useless" | null => {
  if (takes(refuge, who).includes(what)) return null
  if (!refuge.wishes && (what === "food" || what === "bowl")) return "fed"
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
        // Only where there is a drone
        ...(yard.map === "refuge" ? [] : [["station", STATION] as const]),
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
/** Somebody thinks more of one, or less. */
export const liked = (refuge: Refuge, who: PersonId, by: number): Refuge =>
  withPerson(refuge, who, { trust: refuge.people[who].trust + by })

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
  if (what === "food" || what === "bowl") {
    const fed = withPerson(without(refuge, what), who, { fed: true })
    return says(liked(fed, who, 1), `${who}.eats`)
  }
  if (what === "wood")
    return says(liked(without(refuge, what), who, 1), `${who}.stove`)
  if (what === "treat")
    return says(liked(without(refuge, what), who, 1), `${who}.treat`)
  if (what === "medicine" && who === "mechanic") {
    const well = liked({ ...without(refuge, what), hand: "well" }, who, 2)
    // Nobody in one room gets anything unseen.
    const seen = refuge.people.son.alive ? liked(well, "mother", -3) : well
    return says(seen, "mechanic.hand")
  }
  if (what === "medicine")
    return { ...refuge, shot: { held: 0, misses: 0, waits: true } }
  if (who === "mother")
    return says(
      liked(
        liked({ ...without(refuge, what), warm: true }, who, 1),
        "mechanic",
        -1,
      ),
      "mother.heater",
    )
  if (what === "metal")
    return says(
      liked({ ...without(refuge, what, SCRAP), machine: "mended" }, who, 2),
      "mechanic.mends",
    )
  return says(
    liked({ ...without(refuge, what), machine: "tonight" }, who, 1),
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
    return says({ ...without(refuge, what as Thing), ate: true }, "fire.ate")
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
  if (does === "ask") {
    const asked = [...refuge.people[who].asked, what as Topic]
    const next = withPerson(refuge, who, { asked })
    // Without the boy they speak of other things.
    const isAfter = what === "others" && !refuge.people.son.alive
    // Where to look is the same on each day, if somebody asks for one thing.
    const told = refuge.wishes && what === "way" ? 1 : refuge.day
    const line = `${who}.${what}${isAfter ? "After" : told}`
    const isWay = who === "mother" && what === "way"
    return says(isWay ? { ...next, knowsWay: true } : next, line)
  }
  if (does === "promise")
    return says(liked({ ...refuge, promised: true }, who, 1), "mother.promise")
  if (does === "lie") return says({ ...refuge, lied: true }, "mother.believes")
  // The pot
  const { food } = refuge.bag
  const bowls = Math.floor((food * POT.gives) / POT.of)
  const cooked = without(without(refuge, "food", food), "wood")
  return says(
    liked(
      { ...cooked, bag: { ...cooked.bag, bowl: cooked.bag.bowl + bowls } },
      ...(["cook", 1] as const),
    ),
    "cook.cooks",
  )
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
    return liked(
      { ...refuge, shot: { held: 0, misses: misses + 1 } },
      ...(["mother", -1] as const),
    )
  const { shot: _, lied: __, ...rest } = refuge
  void [_, __]
  const given = withGot(without(rest, "medicine"), "son", "medicine")
  const used = withGiven(given, "mother", "medicine")
  const dosed: Refuge = { ...used, dosed: true }
  const seen = refuge.hand === "bad" ? liked(dosed, "mechanic", -1) : dosed
  return says(liked(seen, "mother", 3), `${refuge.talk!.with}.dosed`)
}
