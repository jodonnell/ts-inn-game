import {
  MINUTES_PER_DAY,
  dayOf,
  minutesIntoDay,
  stepsIn,
  timeOf,
} from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withLinenUsed } from "@/src/sim/linen"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { DAY } from "@/src/outside/town/sim/hours"
import type { LootId } from "@/src/outside/town/sim/place"
import { airHeld, airIs, withAir } from "./air"
import { doneHere, withEvents } from "./events/now"
import { seenOff } from "./events/visit"
import { inBed, lettingGo } from "./leaving"
import { beforeOf } from "./meanwhile"
import { isOut } from "./people"
import {
  headsOf,
  PORTIONS,
  portionsOf,
  withFewer,
  withoutAny,
  type Used,
} from "./portions"
import type { NightNews, Town, WholeState } from "./state"

/*
 * What becomes of the inn once there is no air left in it. Nobody dies of it. The guests drag
 * everybody out and leave, without paying and with some of the stores. Whoever was at the inn
 * wakes up in bed the next morning, or some hours later if a friend is out, and by then it has
 * cleared. There is always enough left to go on with: a can for the generator, and food and
 * water for that day.
 */

/** They take one in so many of each of these, */
const TAKES = 2
const TAKEN = [
  "water",
  "fuel",
  "littleFuel",
] as const satisfies readonly LootId[]

/** The stores once they have helped themselves, and a list of what is missing, where so many stay. */
const withLess = (
  town: Town,
  heads: number,
): Readonly<{ town: Town; lost: readonly LootId[] }> => {
  const { stock } = town
  const food = Math.floor(portionsOf(town) / PORTIONS.box / TAKES)
  const taken = TAKEN.map((what) => [what, Math.floor(stock[what] / TAKES)])
  const left = Object.fromEntries(
    TAKEN.map((what) => [what, stock[what] - Math.floor(stock[what] / TAKES)]),
  )
  const less = withFewer(
    { ...town, stock: { ...stock, ...left } },
    food * PORTIONS.box,
  )
  const all = [["food", food] as const, ...taken] as [LootId, number][]
  return {
    town: withEnough(less, { food: heads, water: heads }),
    lost: all.flatMap(([what, many]) => Array<LootId>(many).fill(what)),
  }
}

/**
 * With as much as it takes to go on, whatever there was: so many portions, in whole boxes, and one
 * at least, for who comes in.
 */
const withEnough = (
  town: Town,
  heads: Readonly<Record<Used, number>>,
): Town => {
  const { food, water, fuel, littleFuel } = town.stock
  const missing = (what: Used) =>
    Math.max(
      0,
      Math.ceil(
        (Math.max(1, heads[what]) - portionsOf(town, what)) / PORTIONS.box,
      ),
    )
  const isEmpty = town.tank === 0 && fuel + littleFuel === 0
  return {
    ...town,
    stock: {
      ...town.stock,
      ...{ food: food + missing("food"), water: water + missing("water") },
      littleFuel: isEmpty ? 1 : littleFuel,
    },
  }
}

/** Whether somebody goes now: not who can't get up, nor who is out or leaves already. */
const goesNow = ({ town }: WholeState, { id, plan }: Guest): boolean =>
  plan !== "out" && plan !== "leave" && town!.events?.fever?.who !== id

/** Somebody on their way out, who has nothing to do here any more. */
const leaving = (guest: Guest): Guest => ({
  ...doneHere(guest),
  plan: "leave",
})

/**
 * What goes on no more once these have gone. Who is out for a walk comes back from it as ever, and
 * the door shuts behind who is leaving already.
 */
const endingWith = (
  { town }: WholeState,
  isGone: (id: string) => boolean,
): Parameters<typeof withEvents>[1] => {
  const { wentOut, walkAlong, halloway, homeward } = town!.events ?? {}
  const left = homeward?.filter((id) => !isGone(id)) ?? []
  return {
    ...{ hose: undefined, noMask: undefined, twoGroups: undefined },
    ...{ onlyOne: undefined, ownAir: undefined, vote: undefined },
    ...{ count: undefined, homeward: left.length > 0 ? left : undefined },
    ...(halloway?.does !== "goes" && { halloway: undefined }),
    ...(wentOut && isGone(wentOut.who) && { wentOut: undefined }),
    ...(walkAlong && isGone(walkAlong.who) && { walkAlong: undefined }),
  }
}

/** The inn with all of those on their way out, and their keys on the hooks. */
const deserted = (world: World, state: WholeState): WholeState => {
  const goers = state.guests.filter((guest) => goesNow(state, guest))
  const rooms = goers.flatMap(({ room }) => (room === null ? [] : [room]))
  const { teller, ...town } = state.town!
  const isGone = (id: string) => goers.some((guest) => guest.id === id)
  const left = rooms.reduce(
    (now, room) => withLinenUsed(world, now, room),
    state,
  )
  const next = withEvents(
    {
      ...left,
      guests: state.guests.map((guest) =>
        goers.includes(guest) ? leaving(guest) : guest,
      ),
      keys: {
        ...state.keys,
        ...Object.fromEntries(rooms.map((room) => [room, "rack" as const])),
      },
      // Nobody comes to such a place today.
      arrivals: { ...state.arrivals, due: [] },
      town: {
        ...town,
        ...(teller !== undefined && !isGone(teller) && { teller }),
      },
    },
    endingWith(state, isGone),
  )
  return town.events?.visit ? seenOff(next) : next
}

/** What was before whoever is out left, with what has gone missing since. */
const withLost = (
  before: Town["before"],
  lost: readonly LootId[],
): Town["before"] =>
  before &&
  Object.fromEntries(
    Object.entries(before).map(([id, each]) => [
      id,
      { ...each, lost: [...(each.lost ?? []), ...lost] },
    ]),
  )

/**
 * The state with whoever is at the inn in bed: until the next morning, or for some hours only
 * if somebody is out, as after a fall by day. They are told of it there, and who is out once
 * they are home.
 */
const outCold = (
  world: World,
  state: WholeState,
  was: WholeState,
  lost: readonly LootId[],
  config: Config,
): WholeState => {
  const ids = state.players
    .map(({ id }) => id)
    .filter((id) => !isOut(state, id))
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  // The clock goes no faster while somebody is out, so who is in doesn't lie there for long.
  // Later at night they would only wake up to fall asleep again.
  const isShort =
    ids.length > 0 &&
    ids.length < state.players.length &&
    minutesIntoDay(now, config) + DAY.sleeps < config.bedtime.falls.at
  const morning = (day + 1) * MINUTES_PER_DAY + config.bedtime.wakeAt
  const slept = isShort ? DAY.sleeps : morning - now
  const sleepsUntil = state.step + Math.ceil(stepsIn(slept, config))
  const { before: missed, ...rest } = state.town!
  const outside = withLost(missed, lost)
  const airing = {
    ...{ ...rest, airing: sleepsUntil },
    ...(outside && { before: outside }),
  }
  if (ids.length === 0) return { ...state, town: airing }
  const { state: left, town } = lettingGo(state, airing, ids)
  const players = [...left.players]
  players.forEach((each, i) => {
    if (!ids.includes(each.id)) return
    const others = players.toSpliced(i, 1)
    players[i] = { ...inBed(world, each, others, day), sleepsUntil }
  })
  const news: NightNews = {
    ...{ kind: "noAir", at: state.step, brought: [], lost },
  }
  const before = beforeOf(was, config)
  const forEach = <T>(what: T) =>
    Object.fromEntries(ids.map((id) => [id, what]))
  return {
    ...{ ...left, players },
    town: {
      ...town,
      news: { ...town.news, ...forEach(news) },
      before: { ...town.before, ...forEach(before) },
    },
  }
}

/** The state after a step at an inn that may have no air left. */
export const stepNoAir = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState => {
  if (!state.town) return state
  const { airing, ...town } = state.town
  if (airing !== undefined) {
    if (state.step < airing) return state
    // Some of it may have been used up meanwhile. The air is good, however short the night was.
    const [food, water] = (["food", "water"] as const).map(
      (what) => withoutAny(state, what, config).length,
    )
    const has = withEnough(town, { food, water })
    return withAir({ ...state, town: has }, airHeld(state))
  }
  if (airIs(state) !== "none") return state
  const stay = state.guests.filter((guest) => !goesNow(state, guest))
  const heads = headsOf({ ...state, guests: stay }).length
  const { town: less, lost } = withLess(state.town, heads)
  const gone = deserted(world, { ...state, town: less })
  return outCold(world, gone, state, lost, config)
}
