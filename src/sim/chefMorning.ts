import type { Config } from "./config"
import { CONFIG } from "./config"
import { MINUTES_PER_DAY } from "./clock"
import { gameFrom, playedUntil } from "./laterDay"
import type { Dish, GameState } from "./state"
import { withKitchen } from "./tryingOut"
import type { World } from "./world"

/*
 * A game that begins on a morning as the chef comes in, with breakfast ordered by all who are
 * there: to try him out, as laterDay.ts does it for the events that are drawn.
 */

/** How many minutes after he has come it begins. */
const AFTER = 2

/** What they want, by turns, and by how many minutes after the first breakfast can be due. */
const WISHES: readonly Dish[] = ["both", "eggs", "toast"]
const APART = 20

/** Nothing else goes wrong on that day. Players are right in front of the kitchen. */
export const chefMorning = (
  world: World,
  {
    from,
    ...options
  }: Readonly<{ seed: number; players: readonly string[]; from?: number }>,
  config: Config = CONFIG,
): GameState => {
  const day = Math.max(from ?? 0, config.maid.firstDay + 2)
  const midnight = day * MINUTES_PER_DAY
  const door = Object.values(world.rooms)
    .flatMap(({ doors }) => doors)
    .find(({ to }) => to.room === world.kitchen)!
  const place = {
    x: door.x + Math.round(door.width / 2),
    y: door.y - 2 * config.playerHalfSize,
  }
  const comes = midnight + config.chef.comes
  const morning = gameFrom(
    ...([world, options, comes] as const),
    (morning) => {
      const state = withKitchen(world, morning)
      return {
        ...{ ...state, troubles: { ...state.troubles, day } },
        chef: { hired: [day] },
        players: state.players.map((each) => ({ ...each, place })),
        guests: state.guests.map((guest, i) => ({
          ...guest,
          breakfast: {
            what: WISHES[i % WISHES.length],
            by: midnight + config.breakfast.by.from + APART * i,
          },
        })),
      }
    },
    config,
  )
  return playedUntil(world, morning, comes + AFTER, config)
}
