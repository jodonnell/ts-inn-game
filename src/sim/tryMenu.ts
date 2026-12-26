import { stepBreakfast } from "./breakfast"
import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { gameFrom, type LaterDayOptions } from "./laterDay"
import { MENU } from "./menu"
import type { GameState } from "./state"
import { withKitchen } from "./tryingOut"
import { placeOf, type World } from "./world"

/*
 * Games that begin with a kitchen, to try out what can be bought for it, as laterDay.ts has
 * them for events. No game of players begins so.
 */

/** With all of it, at breakfast or before supper, or in an evening with the money for it. */
export const MENU_TRIALS = ["menu", "menu-supper", "menu-shop"] as const
export type MenuTrial = (typeof MENU_TRIALS)[number]

/** The day, and when on it they begin, in minutes. */
const DAY = 2
const BEGINS: Readonly<Record<MenuTrial, number>> = {
  menu: 6 * 60 + 20,
  "menu-supper": 17 * 60 + 45,
  "menu-shop": 20 * 60,
}

/** Everybody asleep there has ordered, if they did, as they went to bed the evening before. */
const withOrders = (state: GameState, config: Config): GameState => {
  const evening = (DAY - 1) * MINUTES_PER_DAY + 22 * 60
  const step = stepsIn(evening - config.startMinute, config)
  const before = state.guests.map((guest) => ({ ...guest, abed: undefined }))
  return {
    ...state,
    guests: stepBreakfast(before, { ...state, step }, config),
  }
}

export const tryMenu = (
  world: World,
  options: Pick<LaterDayOptions, "seed" | "players">,
  trial: MenuTrial,
  config: Config = CONFIG,
): GameState => {
  const prepare = (morning: GameState): GameState => {
    const state = withKitchen(world, morning)
    if (trial === "menu-shop") {
      const prices = MENU.map((id) => config.menu[id].price)
      const all = prices.reduce((sum, price) => sum + price)
      return { ...state, takenBefore: state.takenBefore + all }
    }
    const menu = Object.fromEntries(MENU.map((id) => [id, 1]))
    const kitchen = { opensOn: 1, menu }
    return withOrders({ ...state, kitchen }, config)
  }
  const begins = DAY * MINUTES_PER_DAY + BEGINS[trial]
  const state = gameFrom(world, options, begins, prepare, config)
  if (trial === "menu-shop") return state
  const place = placeOf(world.rooms, {
    room: world.kitchen!,
    marker: "entrance",
  })
  return {
    ...state,
    players: state.players.map((each) => ({ ...each, place })),
  }
}
