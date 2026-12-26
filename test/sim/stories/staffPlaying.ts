import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { BeatId } from "@/src/sim/stories/memory"
import { beginBeat, dueOf } from "@/src/sim/stories/today"
import type { StoryStep } from "@/src/sim/stories/story"
import { startStaffTalk } from "@/src/sim/stories/staff"
import type { Place } from "@/src/sim/world"
import { at, DAY, HOUR } from "../saturday"
import { innAt, playedFor, standingAt } from "./playing"

/*
 * Days of the story of Sally and Lyle, with both at the inn from the start.
 */

export const TODAY = 9
const HALL = Object.values(world.guestRooms)[0].hallwayEntrance

type Staff = Readonly<{
  past?: readonly StoryStep[]
  sally?: Place | null
  lyle?: Place | null
}>

/** An inn with both of them there on a day, where they are said to be, or not. */
export const withStaff = (
  minutes: number,
  { past, sally = world.desk, lyle = HALL }: Staff = {},
): GameState => {
  const inn = innAt(minutes, { past, day: TODAY })
  const shift = {
    from: TODAY * DAY + 8 * HOUR,
    until: TODAY * DAY + 17 * HOUR,
  }
  return {
    ...{ ...inn, webs: {} },
    maid: {
      ...{ ...inn.maid, day: TODAY, shift },
      ...(sally && { here: { place: sally } }),
    },
    handyman: {
      ...{ hired: [3], random: 1, day: TODAY, shift },
      ...(lyle && { here: { place: lyle } }),
    },
    // They have had their words today, so that they get on with it.
    stories: {
      ...(inn.stories ?? { beats: [] }),
      quarrels: { told: [], on: TODAY },
    },
  }
}

export const staffBegun = (beat: BeatId, so: Staff = {}): GameState => {
  const from = dueOf(beat, TODAY).at - TODAY * DAY
  return beginBeat(world, withStaff(from, so), beat, CONFIG)
}

/** The first player beside one of them, who tells them what there is to tell. */
export const staffTalkedTo = (
  state: GameState,
  who: "sally" | "lyle",
): GameState => {
  const here = who === "sally" ? state.maid.here! : state.handyman!.here!
  const near = standingAt(state, here.place)
  return startStaffTalk(near, near.players[0].id, who, state.step)
}

/** The day after, at so many minutes. */
export const nextDay = (state: GameState, minutes: number): GameState =>
  playedFor(at(state, (TODAY + 1) * DAY + minutes), 1)
