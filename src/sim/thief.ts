import { isUpset } from "./beds"
import { minutesIntoDay, timeAfter } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { LOOTS, lootOf, spotFor } from "./loot"
import { numberIn } from "./random"
import { isFree } from "./routine"
import { shared } from "./shared"
import type { GameState, Guest, Laundry, Loot } from "./state"
import type { World } from "./world"

/*
 * A guest who takes things of the inn to their room, one at a time: towels and sheets from
 * the supply closet, and mugs from the coffee machine. They do it by day, and all can see
 * what they carry. The last of a shelf they leave, so that a room can still be made up.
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
  const { most } = config.troubles.thief
  return LOOTS.filter(
    (loot) => has[loot] < most[loot] && isToBeHad(world, state, loot, config),
  ).toSorted((one, other) => has[one] - has[other])[0]
}

/** The laundry with so many more of what a shelf there has, or fewer. */
const stocked = (laundry: Laundry, loot: Loot, more: number): Laundry =>
  loot === "mug"
    ? laundry
    : { ...laundry, [STOCKS[loot]]: laundry[STOCKS[loot]] + more }

type Around = Parameters<typeof isFree>[0] &
  Pick<GameState, "laundry" | "troubles">

/** Whether they may set off now, or go on getting up for it. */
const isToGo = (
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { thief, plan, doing, outing } = guest
  const { hours, lasts } = config.troubles.thief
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
    const { every } = config.troubles.thief
    const drawn = numberIn(every, state.troubles.random)
    const nextAt = Math.floor(now) + drawn.value
    return {
      ...withGuest({
        ...guest,
        thief: { ...idle, took: lootOf(guest), nextAt },
      }),
      troubles: { ...state.troubles, random: drawn.random },
    }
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

/** The guests after a step in which a thief among them may go on with it, and the shelves. */
export const stepThief = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "laundry" | "troubles"> => {
  const now = timeAfter(state, config)
  const { guests, laundry, troubles } = state.guests.reduce<Around>(
    (current, guest) => stepOne(world, current, guest, now, config),
    state,
  )
  return { guests: shared(state.guests, guests), laundry, troubles }
}
