import { BOX, spotOnDesk } from "@/src/sim/boxOnDesk"
import { dayOf, MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { lyingAt } from "@/src/sim/loose"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, MothersBox } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { beforeShoe } from "./shoeDay"

/*
 * A quiet later day, on which somebody who left has forgotten a box on the desk.
 */

/** In front of the desk, across from where the box stands. */
export const BY_BOX: Place = {
  x: spotOnDesk(world, CONFIG)!.x,
  y: middleOf(world.counter!.front).y,
}

/** The box on the desk, with these players, and what is known of it. */
export const withBox = (
  mother: Partial<MothersBox> = {},
  players: Readonly<Record<string, Place>> = { ann: BY_BOX },
): GameState => {
  const day = beforeShoe(players)
  return {
    ...day,
    troubles: { ...day.troubles, seen: ["box"], due: [] },
    keepsakes: {
      [BOX]: lyingAt(spotOnDesk(world, CONFIG)!, CONFIG.mother.size),
    },
    mother: {
      look: 1,
      // Not for hours, unless it says so
      ...(mother.told === undefined && {
        ringsAt: Math.floor(timeOf(day, CONFIG)) + 180,
      }),
      ...mother,
    },
  }
}

/** The same once somebody has been told what is in it. */
export const toldOfMother = (
  players?: Readonly<Record<string, Place>>,
): GameState => withBox({ told: beforeShoe().step }, players)

/** The time of day of a state, in minutes after midnight. */
export const minuteOf = (state: GameState) => {
  const now = timeOf(state, CONFIG)
  return now - dayOf(now, CONFIG) * MINUTES_PER_DAY
}
