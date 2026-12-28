import { chance } from "@/src/outside/combat/sim/yard/chance"
import { outdoorsFor } from "@/src/outside/town/sim/gives"
import { smallThingsWithin } from "@/src/outside/town/sim/nearHome"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { isAsleep } from "@/src/sim/beds"
import {
  dayOf,
  MINUTES_PER_DAY,
  minutesIntoDay,
  stepsIn,
  timeOf,
} from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Guest, Player } from "@/src/sim/state"
import { distance, findRoom, type World } from "@/src/sim/world"
import { heldIn } from "./held"
import type { Town, WholeState } from "./state"
import { innHas, packAtHome, takenOut } from "./storeroom"

/*
 * A guest who stays for a while asks for a small thing, such as a comb, as somebody comes near.
 * Then there is a day to find one. It is given to them out of the storeroom or a backpack. They
 * are happier for it and pay more as they leave. Who never gets it gets over it. One asks at a
 * time, one on a day at most, and nobody twice.
 */

export const FAVORS = {
  /** How near one is for them to speak up, and for E to hand it over, in tiles. */
  near: 1.9,
  /** Between these they ask, in minutes after midnight. */
  asks: { from: 7 * 60, to: 21 * 60 },
  /** They are there for so many minutes more at least. */
  staysFor: 20 * 60,
  /** How long there is for it, in minutes. */
  lasts: MINUTES_PER_DAY,
  /** What they add to their bill for it. */
  pays: { comb: 15, soap: 15, book: 25, blanket: 35, wine: 40 },
} as const

export type SmallThing = keyof typeof FAVORS.pays
const isSmall = (what: LootId): what is SmallThing =>
  Object.hasOwn(FAVORS.pays, what)

/** Nobody leaves before this on their last morning, in minutes after midnight. */
export const LEAVES = 8 * 60

export type Favor = Readonly<{
  guest: string
  what: SmallThing
  /** Since which step somebody knows of it. */
  since: number
  /** How it went, once it is over, */
  over?: "got" | "never"
  /** and since which step they have said something about that. */
  said?: number
}>

/** Until when there is time for it: a day, or until they may leave if that is sooner. */
export const timeFor = (
  { since }: Favor,
  { checksOut }: Guest,
  config: Config,
): number =>
  Math.min(
    timeOf({ step: since }, config) + FAVORS.lasts,
    checksOut * MINUTES_PER_DAY + LEAVES,
  )

const isNear = (
  world: World,
  { place }: Pick<Player, "place">,
  guest: Guest,
  config: Config,
): boolean =>
  distance(place, guest.place) <= FAVORS.near * config.unitsPerTile &&
  findRoom(world, place) === findRoom(world, guest.place)

const isThere = ({ plan, room }: Guest) =>
  room !== null && plan !== "leave" && plan !== "out"

const guestIn = ({ guests }: Pick<WholeState, "guests">, id: string) =>
  guests.find((each) => each.id === id)

/** What E gives to the guest who has asked for it, or null. */
export const favorActOf = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): SmallThing | null => {
  const { favor } = state.town!
  if (!favor || favor.over) return null
  const { what } = favor
  const guest = guestIn(state, favor.guest)
  if (!guest || !isThere(guest) || !isNear(world, player, guest, config))
    return null
  return innHas(state.town!, what) > 0 ||
    packAtHome(state.town!, player.id).some((each) => each.what === what)
    ? what
    : null
}

/** The town without one of these: the inn's, or else that in the backpack of this player. */
const without = (town: Town, what: LootId, id: string): Town => {
  const taken = takenOut(town, what)
  if (taken) return taken
  const pack = packAtHome(town, id)
  const at = pack.findIndex((each) => each.what === what)
  return { ...town, packs: { ...town.packs, [id]: pack.toSpliced(at, 1) } }
}

/** The state once a player has handed it over. */
export const giveFavor = (state: WholeState, id: string): WholeState => {
  const town = state.town!
  const { favor } = town
  if (!favor) return state
  const { what, guest: whose } = favor
  return {
    ...state,
    guests: state.guests.map((each) =>
      each.id === whose
        ? { ...each, favor: true, adds: (each.adds ?? 0) + FAVORS.pays[what] }
        : each,
    ),
    town: {
      ...without(town, what, id),
      favor: { ...favor, over: "got", said: state.step },
    },
  }
}

/** One that is asked for, a step later. */
const goingOn = (
  world: World,
  state: WholeState,
  favor: Favor,
  config: Config,
): Favor => {
  const guest = guestIn(state, favor.guest)
  if (!favor.over) {
    const isLate =
      state.step - favor.since >= Math.round(stepsIn(FAVORS.lasts, config))
    const hasLeft = !guest || guest.plan === "leave"
    return isLate || hasLeft ? { ...favor, over: "never" } : favor
  }
  const isToSay =
    favor.said === undefined &&
    guest !== undefined &&
    !isAsleep(guest) &&
    state.players.some(
      (each) => !each.away && isNear(world, each, guest, config),
    )
  return isToSay ? { ...favor, said: state.step } : favor
}

/** Who asks for something now, if anybody. */
const askingIn = (
  world: World,
  state: WholeState,
  now: number,
  config: Config,
): string | undefined => {
  const { asked = [] } = state.town!
  const others = [...heldIn(state.town!), ...asked]
  const canAsk = (guest: Guest) =>
    isThere(guest) &&
    guest.plan !== "checkOut" &&
    !isAsleep(guest) &&
    guest.id !== state.town!.patient?.id &&
    !others.includes(guest.id) &&
    guest.checksOut * MINUTES_PER_DAY + LEAVES - now >= FAVORS.staysFor
  const able = state.guests.filter(canAsk)
  return state.players
    .filter(({ talk, away }) => !talk && !away)
    .flatMap((player) =>
      able.filter((each) => isNear(world, player, each, config)),
    )
    .at(0)?.id
}

/** The town after a step of what a guest would like to have. */
export const stepFavors = (
  world: World,
  state: WholeState,
  config: Config,
): Town => {
  const town = state.town!
  const { favor, asked = [], nights, seed, owns, map } = town
  if (favor) {
    const next = goingOn(world, state, favor, config)
    if (next !== favor) return { ...town, favor: next }
    if (!favor.over) return town
  }
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const dayAt = (step: number) => dayOf(timeOf({ step }, config), config)
  if (
    nights === 0 ||
    (favor && dayAt(favor.since) === dayOf(now, config)) ||
    minute < FAVORS.asks.from ||
    minute >= FAVORS.asks.to
  )
    return town
  const guest = askingIn(world, state, now, config)
  if (guest === undefined) return town
  const all = smallThingsWithin(mapOf(map), outdoorsFor(owns)).filter(isSmall)
  if (all.length === 0) return town
  // Not the same as the last one
  const others = all.filter((each) => each !== favor?.what)
  const from = others.length > 0 ? others : all
  const what = from[chance(seed, `favor ${guest}`, 0, from.length)]
  // Of those who have left nobody needs to know.
  const stay = asked.filter((id) => guestIn(state, id))
  return {
    ...town,
    favor: { guest, what, since: state.step },
    asked: [...stay, guest],
  }
}
