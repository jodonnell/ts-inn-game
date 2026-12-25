import lengths from "@/assets/music/records.json" with { type: "json" }
import { isNight } from "@/src/sim/bedtime"
import { blackoutOf } from "@/src/sim/blackout"
import {
  dayOf,
  MINUTES_PER_DAY,
  minutesAt,
  playStepAt,
  stepsIn,
} from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"

/*
 * What music is played on every day but the first, which has its own, and when. It
 * follows from the clock alone, so friends hear the same, and a loaded game goes on in the
 * middle of a piece. scripts/make-riffs.mjs makes the pieces.
 */

export type RecordName = keyof typeof lengths

/** How many seconds each takes, until it has rung out. */
export const RECORDS: Readonly<Record<RecordName, number>> = lengths

/** Those for the day come in turns, three on each, with the bright ones spread out. */
const BY_DAY: readonly RecordName[] = [
  "longwinter",
  "nocturne",
  "caprice",
  "rainrecord",
  "dustsheets",
  "lake",
  "cellar",
  "latecheckout",
  "funeral",
  "stairs",
  "serenade",
  "laundry",
  "remember",
  "folly",
  "bucket",
  "everybody",
]
/** Those for the night are quieter, and there is one on each. */
const BY_NIGHT: readonly RecordName[] = [
  "corridor",
  "wayhome",
  "lullaby",
  "disturb",
]
/** The first day with music of these */
const FIRST_DAY = 1
/** When they begin, in minutes after midnight: with a while of quiet after each. */
const BEGIN = {
  day: [6 * 60 + 45, 12 * 60 + 50, 18 * 60],
  night: 23 * 60,
}
/** So long before it begins a piece is told of, for it to be loaded by then. */
const AHEAD_SECONDS = 15

/** A piece, and for how many seconds it has played. Below 0 it is about to begin. */
export type Playing = Readonly<{
  name: RecordName
  since: number
  /** For a moment nothing is to be heard of it: as all is black, see blackout.ts. */
  isHushed?: true
}>

/** The pieces of a day, in order. */
const recordsOn = (day: number) => {
  if (day < FIRST_DAY) return []
  const count = day - FIRST_DAY
  const all = [
    ...BEGIN.day.map((minute, i) => ({
      name: BY_DAY[(count * BEGIN.day.length + i) % BY_DAY.length],
      minute,
    })),
    { name: BY_NIGHT[count % BY_NIGHT.length], minute: BEGIN.night },
  ]
  // The first morning after belongs to the children, and to the silence after them.
  return day === FIRST_DAY ? all.slice(1) : all
}

/** What is played, or null for silence: while players sleep, too. */
export const recordAt = (
  state: Pick<GameState, "step" | "playFrom" | "players" | "guests" | "power">,
  config: Config = CONFIG,
): Playing | null => {
  if (state.playFrom === null || isNight(state)) return null
  const step = playStepAt(state)
  const day = dayOf(minutesAt(step, config), config)
  const isBlack = blackoutOf(state, config) === "black"
  for (const { name, minute } of recordsOn(day)) {
    const from = day * MINUTES_PER_DAY + minute - config.startMinute
    const since = (step - stepsIn(from, config)) / config.stepsPerSecond
    if (since < -AHEAD_SECONDS || since >= RECORDS[name]) continue
    return { name, since, ...(isBlack && { isHushed: true }) }
  }
  return null
}
