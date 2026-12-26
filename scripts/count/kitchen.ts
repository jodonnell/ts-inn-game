import { bedOf } from "@/src/sim/beds"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { MenuId } from "@/src/sim/state"
import { gameFrom } from "@/src/sim/laterDay"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { innWorld as inn } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { Habits } from "./bot"
import { ME, morningAfter, playDay, type Meals } from "./games"
import { Bot } from "./bot"
import { paidOn } from "@/src/sim/ceremony"
import { starsOf } from "@/src/sim/stays"
import { sumOf } from "@/src/sim/money"

/*
 * What a kitchen comes to with so much on its menu, in an inn with so many rooms open: a
 * game begins on a later morning with all that, and the bot plays some days of it. The first
 * isn't counted, as nobody has ordered for it.
 */

/** The first morning. No storm takes a room any more, and nothing is left to pay. */
const FROM = 6
const DAYS = 4

/** What a day came to. */
export type KitchenDay = Readonly<{
  meals: Meals
  /** What food guests ate that day, by its price. */
  food: number
  /** What all who left paid. */
  taken: number
  /** The stars of all who are there in the evening. */
  stars: number
  sleeping: number
  gaveUp: number
  /** How many seconds went on food, and on nothing at all. */
  cooks: number
  idle: number
}>

/** The menu of so many things, or none. */
export const menuOf = (names: string): readonly MenuId[] =>
  names === "none" ? [] : (names.split("+") as MenuId[])

const inKitchen = (
  morning: GameState,
  rooms: number,
  menu: readonly MenuId[],
): GameState => {
  const all = Object.keys(inn.guestRooms)
  const open = all.filter((room) => bedOf(inn, room)).slice(0, rooms)
  const taken = morning.guests.flatMap(({ room }) => room ?? [])
  const closed = all.filter(
    (room) => !open.includes(room) && !taken.includes(room),
  )
  const wings = Object.fromEntries(
    Object.keys(inn.wings ?? {}).map((name) => [
      name,
      { opensOn: 1, isOpen: true as const },
    ]),
  )
  const isGrown = Object.values(inn.wings ?? {}).some(({ hallway }) =>
    Object.hasOwn(inn.rooms, hallway),
  )
  return {
    ...morning,
    ...(isGrown && { wings }),
    closedRooms: closed.slice(0, all.length - rooms),
    innOwns: [...morning.innOwns, "kitchen"],
    kitchen: {
      opensOn: 1,
      ...(menu.length > 0 && {
        menu: Object.fromEntries(menu.map((id) => [id, 1])),
      }),
    },
    takenBefore: morning.takenBefore + 100_000,
  }
}

export const playKitchen = (
  habits: Habits,
  {
    seed,
    rooms,
    menu,
  }: Readonly<{ seed: number; rooms: number; menu: string }>,
): readonly KitchenDay[] => {
  let state = gameFrom(
    ...([inn, { seed, players: [ME] }] as const),
    FROM * MINUTES_PER_DAY + 6 * 60,
    (morning) => inKitchen(morning, rooms, menuOf(menu)),
    CONFIG,
  )
  if (roomsToGiveIn(inn, state).length !== rooms)
    throw new Error(
      `There are ${roomsToGiveIn(inn, state).length} rooms, not ${rooms}`,
    )
  const days: KitchenDay[] = []
  for (let i = 0; i < DAYS; i += 1) {
    const bot = new Bot(habits, seed * 31 + i, CONFIG)
    const day = playDay(state, bot, seed, CONFIG)
    const today = FROM + i
    const { guests } = day.state
    if (i > 0)
      days.push({
        ...{ meals: day.meals, food: day.food, gaveUp: day.gaveUp },
        taken: sumOf(paidOn(day.state, today, CONFIG)),
        stars:
          guests.reduce((sum, each) => sum + starsOf(each, CONFIG), 0) /
          Math.max(1, guests.length),
        sleeping: guests.filter(({ room }) => room !== null).length,
        cooks: (bot.spent.breakfast ?? 0) / CONFIG.stepsPerSecond,
        idle:
          ((bot.spent.idle ?? 0) +
            (bot.spent.web ?? 0) +
            (bot.spent.board ?? 0) +
            (bot.spent.fire ?? 0)) /
          CONFIG.stepsPerSecond,
      })
    state = morningAfter(day, seed)
  }
  return days
}
