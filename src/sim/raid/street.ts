import type { TownMap } from "../town/place"
import { TOWN } from "../town/theMap"
import type { Arena } from "../yard/arena"

/** A map of the town as a place to go out into. */
export const arenaFrom = ({
  size,
  things,
  buildings,
  home,
}: TownMap): Arena => {
  const tall = things.filter(({ low }) => !low)
  return {
    ...{ size, things, stops: tall, sight: tall },
    houses: buildings.map(({ area }) => area),
    starts: home.starts,
    // Nobody comes in waves.
    waves: [{ foes: {}, atOnce: 0, every: 1 }],
  }
}

/** Where one goes out by `?event=raid`. */
export const STREET_ARENA = arenaFrom(TOWN)
