import { GUN_STEPS } from "@/src/outside/combat/sim/raid/betters"
import {
  gunOf,
  gunWith,
  TAKES,
  type FoundId,
  type Held,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  blueWith,
  KNIFE_WARES,
  MADE_ROUNDS,
  PISTOL_STEPS,
  STEP_COSTS,
  stepsBy,
  WARES,
  type Costs,
  type WareId,
} from "@/src/outside/town/sim/gives"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId, RescuedId } from "@/src/outside/town/sim/place"
import { dayOf, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { moneyOf, withCost } from "@/src/sim/money"
import type { World } from "@/src/sim/world"
import { thereOn } from "./barter"
import { armsIn, isOut } from "./people"
import { isAtWork, RESIDENTS, servesNow } from "./residents"
import type { Town, WholeState } from "./state"
import { handedOver, innHas, packAtHome, takenOut } from "./storeroom"
import { mendsFor } from "./stories/keepsakes"

/*
 * What somebody who lives at the inn makes for players at their work, all on one panel: a broken
 * blue heart is mended there, scrap metal becomes rounds, and guns are bettered step by step. A
 * step belongs to the gun, whoever carries that: see GunId in raid/kit.ts. What everybody has of
 * their own, the pistol and the knife, is the inn's, and as good for all of them.
 */

/** What can be made. Of a step it says which one, so that two at once don't have the next made too. */
type Make =
  | Readonly<{ kind: "mend" }>
  | Readonly<{ kind: "ware"; ware: WareId }>
  | Readonly<{ kind: "rounds"; rounds: keyof Rounds }>
  | Readonly<{ kind: "step"; gun: Held; step: number }>

export type Offer = Make &
  Readonly<{
    /** What one says to have it made. */
    choice: string
    price: number
    metal: number
    /** How much one has of it already: rounds, steps, or whole hearts. */
    has: number
    /** What it can't be made for: `need` if they have enough, and `nothing` if it is as good as it gets. */
    lacks: "money" | "metal" | "need" | "nothing" | null
    /** It was made before, for one that is gone for good. */
    isAgain?: true
  }>

const CHOICE =
  /^make (?:mend|plate|cartridges|shells|nails|pistol [1-3]|(?:shotgun|nailer) [1-3](?: again)?|knife 1)$/
export const isBenchChoice = (choice: string): boolean => CHOICE.test(choice)

/** How much metal a player could hand over: their own, and the inn's. */
export const metalFor = (town: Town, id: string): number =>
  whatIn(packAtHome(town, id)).filter((each) => each === "metal").length +
  innHas(town, "metal")

/** The rounds that somebody goes out with next. Anybody has some for the pistol. */
const roundsFor = ({ people }: Town, id: string): Rounds => {
  const { rounds } = people[id]
  const cartridges = Math.max(RAID.pistol.starts, rounds.cartridges)
  return { ...rounds, cartridges }
}

/** All that there still is, wherever it lies: what somebody could have again. */
const allThere = (state: WholeState, config: Config): readonly LootId[] => {
  const { people, chest, bags, night, today } = state.town!
  // Who is out has with them what is counted out there.
  const at = Object.keys(people)
    .filter((id) => !isOut(state, id))
    .flatMap((id) => whatIn(packAtHome(state.town!, id)))
  const there = night ? thereOn(night) : state.town!.outThere
  const isToday = today?.day === dayOf(timeOf(state, config), config)
  const lies = (isToday && !there && today.left?.lies) || {}
  return [
    ...[...at, ...whatIn(chest), ...(there ?? [])],
    ...bags.flatMap(({ what }) => what),
    ...Object.values(lies).flatMap((all) =>
      all.filter((each) => each !== null),
    ),
  ]
}

/** Whether this step was made for a gun of that kind that is gone for good. */
const isGone = (
  state: WholeState,
  kind: FoundId,
  step: number,
  config: Config,
): boolean => {
  const made = state.town!.made?.[kind]?.[step - 1] ?? 0
  if (made === 0) return false
  const there = allThere(state, config).filter((each) => {
    const gun = gunOf(each)
    return gun?.kind === kind && gun.steps >= step
  })
  return there.length < made
}

/** Never more than half: a single piece of metal isn't needed again. */
const halfOf = (many: number) => Math.floor(many / 2)

const stepOf = (
  gun: Held,
  has: number,
  costs: Costs | undefined,
  isAgain: boolean,
) => {
  const step = has + 1
  const by = isAgain ? halfOf : (many: number) => many
  return {
    ...({
      kind: "step",
      gun,
      step,
      // It says so too, as a friend may just have had it for that, or have found the lost one.
      choice: `make ${gun} ${step}${isAgain ? " again" : ""}`,
      has,
    } as const),
    ...{ price: by(costs?.price ?? 0), metal: by(costs?.needs.metal ?? 0) },
    ...(isAgain && { isAgain }),
    isDone: costs === undefined,
  }
}

/** All that somebody can have made where they stand now, in the order of the panel. */
export const offersOf = (
  world: World,
  state: WholeState,
  id: string,
  config: Config,
  who: RescuedId = "armorer",
): readonly Offer[] => {
  const serves = servesNow(state, who, config)
  const town = state.town
  if (!serves || !town) return []
  const { owns, people } = town
  const { blue } = people[id]
  const free = { price: 0, metal: 0 }
  type Open = Omit<Offer, "lacks" | "kind"> &
    Make &
    Readonly<{ isDone?: boolean; isEnough?: boolean }>
  const all: Open[] = []
  if (blue !== undefined && blue < blueWith(owns))
    all.push({
      ...{ ...free, kind: "mend", choice: "make mend" },
      ...{ price: mendsFor(town), has: blue },
    })
  if (isAtWork(world, state, who, config)) {
    // The last one stays there once it is made, so that all below keep their places.
    const ware =
      serves.makes.find((each) => !owns.includes(each)) ?? serves.makes.at(-1)
    if (ware) {
      const { price, needs } = WARES[ware]
      all.push({
        ...{ kind: "ware", ware, choice: `make ${ware}`, price },
        ...{ metal: needs.metal, has: 0 },
        isDone: owns.includes(ware),
      })
    }
    const guns = armsIn(packAtHome(town, id)).map((each) => gunOf(each)!)
    const has = roundsFor(town, id)
    const kinds = guns.map(({ kind }) => TAKES[kind])
    for (const rounds of ["cartridges", ...kinds] as const) {
      const { gives, most } = MADE_ROUNDS[rounds]
      all.push({
        ...{ ...free, kind: "rounds", rounds, choice: `make ${rounds}` },
        ...{ metal: 1, has: has[rounds] },
        isEnough: has[rounds] + gives > most,
      })
    }
    for (const [gun, steps] of [
      ["pistol", PISTOL_STEPS],
      ["knife", KNIFE_WARES],
    ] as const) {
      const made = stepsBy(steps, owns)
      const next: WareId | undefined = steps[made]
      all.push(stepOf(gun, made, next && WARES[next], false))
    }
    for (const { kind, steps } of guns) {
      const again = steps < GUN_STEPS && isGone(state, kind, steps + 1, config)
      all.push(stepOf(kind, steps, STEP_COSTS[steps], again))
    }
  }
  const [money, metal] = [moneyOf(state), metalFor(town, id)]
  return all.map(({ isDone, isEnough, ...offer }) => ({
    ...offer,
    lacks: isDone
      ? "nothing"
      : isEnough
        ? "need"
        : money < offer.price
          ? "money"
          : metal < offer.metal
            ? "metal"
            : null,
  }))
}

/** The town with one more thing that all have of. Another blue heart comes whole for who is in. */
export const withWare = (town: Town, ware: WareId): Town => {
  const owns = [...town.owns, ware]
  // Who is out gets theirs as they come home: see leaving.ts.
  const more = blueWith(owns) - blueWith(town.owns)
  if (more === 0) return { ...town, owns }
  const people = Object.fromEntries(
    Object.entries(town.people).map(([id, each]) => [
      id,
      each.blue !== undefined && each.at === "inn"
        ? { ...each, blue: each.blue + more }
        : each,
    ]),
  )
  return { ...town, owns, people }
}

/** The state with this bought by who is at home: for money, and wood and metal of the inn's. */
export const withBought = (state: WholeState, ware: WareId): WholeState => {
  const { price, needs } = WARES[ware]
  let town = state.town!
  for (const each of ["wood", "metal"] as const)
    for (let i = 0; i < needs[each]; i += 1) town = takenOut(town, each) ?? town
  return { ...withCost(state, price), town: withWare(town, ware) }
}

/** The town with the gun of this kind that they have bettered by one more step. */
const withStep = (
  town: Town,
  id: string,
  kind: FoundId,
  step: number,
  isAgain: boolean,
): Town => {
  const pack = packAtHome(town, id)
  const next = pack.map((each) =>
    gunOf(each.what)?.kind === kind
      ? { ...each, what: gunWith(kind, step) }
      : each,
  )
  const before = town.made?.[kind] ?? []
  // What is made again was counted as it was made first.
  const more = (i: number) => (i === step - 1 && !isAgain ? 1 : 0)
  const made = Array.from(
    { length: Math.max(step, before.length) },
    (_, i) => (before[i] ?? 0) + more(i),
  )
  return {
    ...{ ...town, made: { ...town.made, [kind]: made } },
    packs: { ...town.packs, [id]: next },
    people: {
      ...town.people,
      [id]: { ...town.people[id], arms: armsIn(next) },
    },
  }
}

/** The state once somebody has had this made, or the very same if they can't. */
export const madeFor = (
  world: World,
  state: WholeState,
  id: string,
  who: RescuedId,
  choice: string,
  config: Config,
): WholeState => {
  const offer = offersOf(world, state, id, config, who).find(
    (each) => each.choice === choice,
  )
  if (!offer || offer.lacks) return state
  let town = state.town!
  for (let i = 0; i < offer.metal; i += 1)
    town = handedOver(town, id, "metal") ?? town
  const paid = (next: Town): WholeState => ({
    ...(offer.price > 0 ? withCost(state, offer.price) : state),
    town: next,
  })
  const person = town.people[id]
  const withPerson = (more: Partial<typeof person>): Town => ({
    ...town,
    people: { ...town.people, [id]: { ...person, ...more } },
  })
  switch (offer.kind) {
    case "mend": {
      const line = RESIDENTS[who].serves!.mends
      const talks = { ...town.talks, [id]: { who, line, page: 0 } }
      return paid({ ...withPerson({ blue: person.blue! + 1 }), talks })
    }
    case "ware":
      return paid(withWare(town, offer.ware))
    case "rounds": {
      const { rounds } = offer
      const has = roundsFor(town, id)
      const many = has[rounds] + MADE_ROUNDS[rounds].gives
      return paid(withPerson({ rounds: { ...has, [rounds]: many } }))
    }
    case "step": {
      const { gun, step, isAgain = false } = offer
      if (gun === "pistol") return paid(withWare(town, PISTOL_STEPS[step - 1]))
      if (gun === "knife") return paid(withWare(town, KNIFE_WARES[step - 1]))
      return paid(withStep(town, id, gun, step, isAgain))
    }
  }
}
