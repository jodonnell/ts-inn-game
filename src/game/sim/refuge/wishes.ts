import { chance } from "@/src/outside/combat/sim/yard/chance"
import { MADE_ROUNDS } from "@/src/outside/town/sim/gives"
import { MOST_SMOKES, type Made } from "./making"
import { SCRAP } from "./numbers"
import {
  PEOPLE,
  type Bag,
  type Person,
  type PersonId,
  type Refuge,
  type Thing,
} from "./state"

/*
 * What the four ask for, where one goes out more often: each one thing before each trip. Whoever
 * gets it likes the two better, by a heart, and whoever doesn't likes them less. With all hearts
 * they give something each morning, and with none left they go.
 */

export const HEARTS = { starts: 3, most: 5 } as const
/** So many days it goes on then. */
export const TRIPS = 5

export type Wish = Readonly<{
  hearts: number
  wants: Thing
  /** They have it. */
  met?: true
}>
export type Wishes = Readonly<Record<PersonId, Wish>>

const CAN_WANT: Readonly<Record<PersonId, readonly Thing[]>> = {
  mother: ["medicine", "battery", "food"],
  son: ["treat", "food"],
  mechanic: ["battery", "fuel", "metal", "medicine", "food"],
  cook: ["food", "wood"],
}
/** So much of it is one wish. */
export const manyOf = (what: Thing): number => (what === "metal" ? SCRAP : 1)

type Home = Pick<Refuge, "people" | "bag" | "machine" | "hand">

/** Whether it is of any use to them still. */
const isOfUse = ({ machine, hand }: Home, who: PersonId, what: Thing) =>
  who !== "mechanic" ||
  (what === "medicine"
    ? hand === "bad"
    : what === "food" || machine !== "mended")

/** What each asks for on this day: not what they asked for last, nor what lies there already, if there is anything else. */
export const wishesFor = (
  home: Home,
  seed: number,
  day: number,
  before?: Wishes,
): Wishes => {
  const wishes: Partial<Record<PersonId, Wish>> = {}
  const asked = new Set<Thing>()
  for (const who of PEOPLE) {
    const hearts = before?.[who].hearts ?? HEARTS.starts
    const all = CAN_WANT[who].filter((each) => isOfUse(home, who, each))
    const useful = all.filter((each) => each !== before?.[who].wants)
    const missing = useful.filter((each) => home.bag[each] < manyOf(each))
    // There is food enough for more than one of them out there, but not of all else.
    const own = missing.filter((each) => each === "food" || !asked.has(each))
    // The mechanic only eats once the machine and the hand are well.
    const [from] = [own, missing, useful, all].filter((each) => each.length > 0)
    // The boy is ill when it begins.
    const wants =
      who === "mother" && !before
        ? "medicine"
        : from[chance(seed, `wish ${who}`, day, from.length)]
    asked.add(wants)
    wishes[who] = { hearts, wants }
  }
  return wishes as Wishes
}

/** What is still asked for, and how much of it, by those who are there. */
export const wantedOf = ({
  wishes,
  people,
}: Pick<Refuge, "wishes" | "people">): Partial<Bag> => {
  const all: Partial<Record<Thing, number>> = {}
  for (const who of PEOPLE) {
    const wish = wishes?.[who]
    if (!wish || wish.met || !people[who].alive) continue
    all[wish.wants] = (all[wish.wants] ?? 0) + manyOf(wish.wants)
  }
  return all
}

/** With that given to them, which counts if it is what they asked for. */
export const withGiven = (
  refuge: Refuge,
  who: PersonId,
  what: Thing,
): Refuge => {
  const wish = refuge.wishes?.[who]
  if (!wish || wish.met || wish.wants !== what) return refuge
  const hearts = Math.min(HEARTS.most, wish.hearts + 1)
  const next: Wish = { ...wish, hearts, met: true }
  return { ...refuge, wishes: { ...refuge.wishes!, [who]: next } }
}

/** What each has to spare for who they like that much. */
const GIFTS: Readonly<
  Record<PersonId, Readonly<{ bag?: Partial<Bag>; made?: Partial<Made> }>>
> = {
  mother: { made: { smokes: 1 } },
  son: { bag: { metal: 1, wood: 1 } },
  mechanic: { made: { rounds: MADE_ROUNDS.cartridges.gives } },
  cook: { bag: { food: 2 } },
}
const withGift = (
  { bag, made }: Pick<Refuge, "bag" | "made">,
  who: PersonId,
): Pick<Refuge, "bag" | "made"> => {
  const gift = GIFTS[who]
  const more: Record<Thing, number> = { ...bag }
  for (const [what, many] of Object.entries(gift.bag ?? {}))
    more[what as Thing] += many
  return {
    bag: more,
    ...(made && {
      made: {
        ...made,
        rounds: Math.min(
          MADE_ROUNDS.cartridges.most,
          made.rounds + (gift.made?.rounds ?? 0),
        ),
        smokes: Math.min(MOST_SMOKES, made.smokes + (gift.made?.smokes ?? 0)),
      },
    }),
  }
}

/** These two go together, as he can't walk. */
const FAMILY: readonly PersonId[] = ["mother", "son"]

/** What a night makes of it, and what there is to tell of that. */
export const overnight = (
  refuge: Refuge,
  wishes: Wishes,
): Pick<Refuge, "bag" | "made" | "people" | "wishes" | "report"> => {
  const report: string[] = []
  const after: Record<PersonId, Wish> = { ...wishes }
  const people: Record<PersonId, Person> = { ...refuge.people }
  const here = PEOPLE.filter((who) => people[who].alive)
  for (const who of here)
    if (!wishes[who].met)
      after[who] = { ...wishes[who], hearts: wishes[who].hearts - 1 }
  const isDone = (who: PersonId) => here.includes(who) && after[who].hearts <= 0
  const goes = (who: PersonId) =>
    FAMILY.includes(who) ? FAMILY.some(isDone) : isDone(who)
  let has: Pick<Refuge, "bag" | "made"> = refuge
  for (const who of here) {
    if (goes(who)) {
      people[who] = { ...people[who], alive: false }
      if (who !== "son") report.push(`${who}.left`)
      continue
    }
    if (!wishes[who].met) report.push(`${who}.sad`)
    // After the last night there is nothing left to have it for.
    if (after[who].hearts < HEARTS.most || refuge.day >= TRIPS) continue
    has = withGift(has, who)
    report.push(`${who}.gives`)
  }
  return {
    ...{ bag: has.bag, people, wishes: after, report },
    ...(has.made && { made: has.made }),
  }
}
