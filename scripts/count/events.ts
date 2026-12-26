import { paidOn } from "@/src/sim/ceremony"
import { timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { gameFrom, laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { reasonsOf, starsOf } from "@/src/sim/stays"
import {
  botsFor,
  playDay,
  PLAYERS,
  seatsFor,
  type Crew,
  type Day,
  type PlayerKind,
} from "./games"

/*
 * What an event costs whoever plays: the rest of its day is played twice from shortly before
 * it, once with it and once without, and nothing else comes up on it.
 */

export type EventSpec = Readonly<{
  event: string
  player: PlayerKind
  players: 1 | 2
  seed: number
}>

type Outcome = Readonly<{
  /** The stars of all who paid that day, or stay on, as they are by then. */
  stars: number
  reasons: readonly string[]
  taken: number
  gaveUp: number
  /** The seconds spent on it, or on whatever is like it, by all of them. */
  work: number
  /** For how many seconds three things or more couldn't wait. */
  pressing: number
}>
export type EventOutcome = Readonly<
  { with: Outcome; without: Outcome } | { failed: string }
>

const outcomeOf = ({ state, bots, tally }: Day): Outcome => {
  const today = todayOf(state, CONFIG)
  const paid = paidOn(state, today, CONFIG)
  const staying = state.guests.filter(
    ({ room, plan }) => room !== null && plan !== "leave",
  )
  const stars = [
    ...paid.map(({ stars }) => stars),
    ...staying.map((guest) => starsOf(guest, CONFIG)),
  ]
  const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
  return {
    stars: sum(stars) / Math.max(1, stars.length),
    reasons: [
      ...paid.flatMap(({ reasons }) => reasons),
      ...staying.flatMap((guest) => reasonsOf(guest, CONFIG)),
    ],
    taken: sum(paid.map(({ amount }) => amount)),
    gaveUp: tally.gaveUp,
    work:
      sum(bots.flatMap(({ spent }) => [spent.event ?? 0, spent.trouble ?? 0])) /
      CONFIG.stepsPerSecond,
    pressing: sum(tally.pressing.slice(3)),
  }
}

export const playEvent = (spec: EventSpec): EventOutcome => {
  const { event, player, players, seed } = spec
  const crew: Crew = { habits: PLAYERS[player], players }
  const played = (state: GameState) =>
    outcomeOf(playDay(state, botsFor(crew, seed, CONFIG), seed, CONFIG))
  try {
    const state = laterDay(innWorld, {
      ...{ event, seed },
      players: seatsFor(players),
    })
    const now = timeOf(state, CONFIG)
    const troubles = { ...state.troubles, due: [] }
    const hasBegun = state.troubles.due.some(({ at }) => at <= now)
    const without = hasBegun
      ? gameFrom(
          ...([innWorld, { seed, players: seatsFor(players) }, now] as const),
          ...([
            (morning: GameState) => ({ ...morning, troubles }),
            CONFIG,
          ] as const),
        )
      : { ...state, troubles }
    return { with: played(state), without: played(without) }
  } catch (error) {
    return { failed: error instanceof Error ? error.message : String(error) }
  }
}

const tallied = (all: readonly string[]) =>
  all.reduce(
    (counts, each) => counts.set(each, (counts.get(each) ?? 0) + 1),
    new Map<string, number>(),
  )

export const printEvents = (
  names: readonly string[],
  outcomes: readonly EventOutcome[],
  each: number,
) => {
  const pad = (text: unknown, width = 8) => String(text).padStart(width)
  console.log(
    "\nEvent, and what is more or less with it, by game".padEnd(24) +
      ["stars", "taken", "gave up", "work", "three+"]
        .map((head) => pad(head))
        .join(""),
  )
  names.forEach((name, i) => {
    const those = outcomes.slice(i * each, (i + 1) * each)
    const pairs = those.flatMap((one) => ("failed" in one ? [] : [one]))
    const differs = (of: "stars" | "taken" | "gaveUp" | "work" | "pressing") =>
      pairs.reduce((all, one) => all + one.with[of] - one.without[of], 0) /
      Math.max(1, pairs.length)
    const [has, hasNot] = (["with", "without"] as const).map((of) =>
      tallied(pairs.flatMap((one) => one[of].reasons)),
    )
    const reasons = [...new Set([...has.keys(), ...hasNot.keys()])]
      .map((id) => [id, (has.get(id) ?? 0) - (hasNot.get(id) ?? 0)] as const)
      .filter(([, more]) => Math.abs(more) >= pairs.length / 2)
      .toSorted(([, one], [, other]) => Math.abs(other) - Math.abs(one))
      .map(([id, more]) => `${id} ${more > 0 ? "+" : ""}${more}`)
    const failed = those.flatMap((one) => ("failed" in one ? one.failed : []))
    console.log(
      name.padEnd(24) +
        [
          differs("stars").toFixed(2),
          differs("taken").toFixed(0),
          differs("gaveUp").toFixed(1),
          differs("work").toFixed(0),
          differs("pressing").toFixed(0),
        ]
          .map((text) => pad(text))
          .join("") +
        `  ${reasons.slice(0, 4).join(", ")}${failed.length > 0 ? ` FAILED ${failed.length}: ${failed[0].slice(0, 160)}` : ""}`,
    )
  })
}
