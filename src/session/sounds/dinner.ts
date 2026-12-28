import { timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isAtDinner, isDinnerOn } from "@/src/sim/dinner"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/*
 * What is heard of a hot dinner in the lobby: the bell that has all come, their cups, and
 * their talk. See dinner.ts in src/sim.
 */

/** They are heard all over the lobby, and a little through its walls. */
const HEARS: Heard = { loud: 9, silent: 30, throughWalls: 0.3 }
/** The bell rings again so many minutes later for the first dinner of all, a second or so apart. */
const RINGS = [2, 4]
/** One guest is this loud, and so many are as loud as it gets. */
const TALK = { one: 0.3, most: 6 }

export const createDinnerEars = ({
  world,
  listener: { placeIn, loudnessAt },
  play,
  config,
}: Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>) => {
  /** How loud their talk is. */
  const talkHeard = (state: GameState) => {
    if (!isDinnerOn(state, config) || !placeIn(state)) return 0
    const there = state.guests.filter((guest) =>
      isAtDinner(world, state, guest, config),
    )
    if (there.length === 0) return 0
    const share = Math.min(1, there.length / TALK.most)
    const near = loudnessAt(state, world.desk, HEARS)
    return near * (TALK.one + (1 - TALK.one) * share)
  }
  const hearDinner = (last: GameState, state: GameState) => {
    if (!isDinnerOn(state, config)) return
    const { from, isFirst } = state.dinner!
    const [before, now] = [last, state].map((each) => timeOf(each, config))
    const isNew = last.dinner?.from !== from
    const again = isFirst ? RINGS.map((after) => from + after) : []
    if (isNew || again.some((at) => before < at && now >= at)) play("bell")
    if (state.guests === last.guests) return
    const sitsDown = state.guests.some(
      ({ id, dined }) =>
        dined !== undefined &&
        dined !== last.guests.find((each) => each.id === id)?.dined,
    )
    const loudness = sitsDown ? loudnessAt(state, world.desk, HEARS) : 0
    if (loudness > 0) play("clink", { loudness })
  }
  return { talkHeard, hearDinner }
}
