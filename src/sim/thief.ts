import { isUpset } from "./beds"
import {
  dayOf,
  MINUTES_PER_DAY,
  minutesIntoDay,
  timeAfter,
  timeOf,
} from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { hasLoot, LOOTS, lootOf, NO_LOOT, returned, spotFor } from "./loot"
import { moneyOf } from "./money"
import { comesBack, isHereToParty } from "./purposes"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { isFree } from "./routine"
import { shared, withChanged } from "./shared"
import type { GameState, Guest, Laundry, Loot } from "./state"
import type { World } from "./world"

/*
 * A guest who takes things of the inn to their room, one at a time: towels and sheets from
 * the supply closet, and mugs from the coffee machine. They do it by day, and all can see
 * what they carry. The last of a shelf they leave, so that a room can still be made up. Who
 * it is, is drawn on some later days: see laterEvents.ts. Players can get it all back, see
 * confronting.ts, until the thief leaves for good with it.
 */

/** Which shelf has how many of what they take, if it is counted. */
const STOCKS = {
  ...{ towel: "towels", sheets: "sheets" },
} as const satisfies Partial<Record<Loot, keyof Laundry>>

const isToBeHad = (
  world: World,
  { laundry }: Pick<GameState, "laundry">,
  loot: Loot,
  config: Config,
) =>
  spotFor(world, loot, config) !== undefined &&
  (loot === "mug" || laundry[STOCKS[loot]] > 1)

/** What they take next: of what there is, that of which they have the least. */
const nextLoot = (
  world: World,
  state: Pick<GameState, "laundry">,
  guest: Guest,
  config: Config,
): Loot | undefined => {
  const has = lootOf(guest)
  const { most } = config.thief
  return LOOTS.filter(
    (loot) => has[loot] < most[loot] && isToBeHad(world, state, loot, config),
  ).toSorted((one, other) => has[one] - has[other])[0]
}

/** The laundry with so many more of what a shelf there has, or fewer. */
const stocked = (laundry: Laundry, loot: Loot, more: number): Laundry =>
  loot === "mug"
    ? laundry
    : { ...laundry, [STOCKS[loot]]: laundry[STOCKS[loot]] + more }

type Around = Parameters<typeof isFree>[0] & Pick<GameState, "laundry" | "step">

/** Whether they may set off now, or go on getting up for it. */
const isToGo = (
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { thief, plan, doing, outing } = guest
  const { hours, lasts } = config.thief
  const minute = minutesIntoDay(now, config)
  return (
    thief !== undefined &&
    !thief.caught &&
    plan === "stay" &&
    now >= thief.nextAt &&
    minute >= hours.from &&
    minute < hours.to &&
    doing !== undefined &&
    doing !== "sleeping" &&
    !isUpset(doing) &&
    !guest.shift &&
    (outing === undefined || now + lasts < outing.at) &&
    isFree(around, guest, now, config)
  )
}

const stepOne = <T extends Around>(
  world: World,
  state: T,
  guest: Guest,
  now: number,
  config: Config,
): T => {
  const { thief, plan, place } = guest
  if (!thief) return state
  const { goes, carries, ...idle } = thief
  const withGuest = (changed: Guest): T => ({
    ...state,
    guests: state.guests.map((each) => (each === guest ? changed : each)),
  })
  if (plan === "goSteal" && goes) {
    const spot = spotFor(world, goes, config)
    if (spot && (place.x !== spot.x || place.y !== spot.y)) return state
    const takes = isToBeHad(world, state, goes, config)
    const back = { ...guest, plan: "goUp", doing: "toBed" } as const
    return {
      ...withGuest({
        ...back,
        thief: { ...idle, ...(takes && { carries: goes }) },
      }),
      ...(takes && { laundry: stocked(state.laundry, goes, -1) }),
    }
  }
  // They have it in their room, or were kept from getting there.
  if (plan !== "goUp" && (carries || goes)) {
    const { every } = config.thief
    const nextAt = Math.floor(now) + numberIn(every, state.step).value
    return withGuest({
      ...guest,
      thief: { ...idle, took: lootOf(guest), nextAt },
    })
  }
  if (carries || !isToGo(state, guest, now, config)) return state
  const loot = nextLoot(world, state, guest, config)
  if (!loot) return state
  const going = headOut(guest, "goSteal")
  return withGuest(
    going.plan === "goSteal"
      ? { ...going, thief: { ...idle, goes: loot } }
      : going,
  )
}

/** Whether somebody may turn out to be a thief: they are up in their room, and stay on. */
const couldBeOne = (
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean =>
  guest.plan === "stay" &&
  (guest.doing === "reading" || guest.doing === "working") &&
  // They are down in the lobby for most of the day, or sleep through it.
  !guest.worksHere &&
  !isHereToParty(guest) &&
  !comesBack(guest, config) &&
  isFree(around, guest, now, config)

/** The state with one of the guests a thief from now on, or the same if none can be. */
const withThief = (state: GameState, config: Config): GameState => {
  const now = timeOf(state, config)
  const able = state.guests.filter((guest) =>
    couldBeOne(state, guest, now, config),
  )
  if (able.length === 0) return state
  // As good as by chance, as nobody knows the step
  const { id } = able[randomBelow(state.step, able.length).value]
  const thief = { took: NO_LOOT, nextAt: Math.floor(now) }
  return {
    ...state,
    guests: withChanged(state.guests, id, (guest) => ({ ...guest, thief })),
  }
}

/** The state in which a guest is a thief, or is to be as soon as one can be, on that day. */
export const startThief = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const begun = withThief(state, config)
  if (begun !== state) return begun
  const today = dayOf(timeOf(state, config), config)
  const thiefWaits = (today + 1) * MINUTES_PER_DAY + config.newDay
  return { ...state, thiefWaits }
}

/** The state after a step in which one who was to be a thief may be, or won't any more. */
export const stepThiefWaits = (state: GameState, config: Config): GameState => {
  if (state.thiefWaits === undefined) return state
  const { thiefWaits, ...others } = state
  if (timeOf(state, config) >= thiefWaits) return others
  const begun = withThief(others, config)
  return begun === others ? state : begun
}

/**
 * The state at the end of a step, in which a thief may have left the inn for good with all
 * that they had. The inn buys as much anew, as far as it has the money, so that nobody is
 * ever short of sheets or towels for it.
 */
export const buyAnew = <
  T extends Pick<GameState, "guests" | "laundry"> &
    Parameters<typeof moneyOf>[0],
>(
  before: readonly Guest[],
  state: T,
  config: Config,
): T => {
  const gone = before.filter(
    (guest) =>
      hasLoot(guest) && !state.guests.some(({ id }) => id === guest.id),
  )
  if (gone.length === 0) return state
  const { price } = config.thief
  const costs = gone
    .flatMap((guest) => LOOTS.map((loot) => lootOf(guest)[loot] * price[loot]))
    .reduce((sum, each) => sum + each, 0)
  const pays = Math.min(costs, moneyOf(state))
  const { stolen = 0 } = state.spent
  return {
    ...state,
    laundry: gone.reduce(returned, state.laundry),
    ...(pays > 0 && { spent: { ...state.spent, stolen: stolen + pays } }),
  }
}

/** The guests after a step in which a thief among them may go on with it, and the shelves. */
export const stepThief = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "laundry"> => {
  const now = timeAfter(state, config)
  const { guests, laundry } = state.guests.reduce<Around>(
    (current, guest) => stepOne(world, current, guest, now, config),
    state,
  )
  return { guests: shared(state.guests, guests), laundry }
}
