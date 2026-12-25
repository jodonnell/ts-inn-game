import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { given, PLAYER, playEvenings } from "./game"
import type { LevelId } from "./levels"
import type { Run } from "./summary"
import { VARIANTS, type Variant } from "./variants"

/*
 * What scripts/count-money.mjs runs: Friday and Saturday once for each player and seed,
 * and each variant from that Saturday evening on.
 */

export { LEVELS } from "./levels"
export { tablesOf } from "./summary"

const SATURDAY = 1
const WEDNESDAY = 5
const NOTHING = { buys: [], from: SATURDAY } as const

type Counted = Readonly<{
  level: LevelId
  seed: number
  variants: readonly Variant[]
  until: number
}>

/** Counts from a state on Friday, and tells of each game as it is done. */
export const countFrom = (
  start: GameState,
  { level, seed, variants, until }: Counted,
  tell: (run: Run) => void,
): void => {
  const game = { level, seed }
  const { evenings, shops } = playEvenings(start, {
    ...{ ...game, plan: NOTHING, until: SATURDAY },
  })
  tell({ ...game, variant: "start", evenings })
  const evening = shops.at(-1)!
  for (const { id, gift, buys } of variants) {
    const played = playEvenings(given(inn, evening, gift, SATURDAY), {
      ...{ ...game, plan: { buys, from: SATURDAY }, until },
    })
    tell({ ...game, variant: id, evenings: played.evenings })
  }
}

/** All variants of the game of one player with one seed, as it begins on Friday. */
export const count = (
  level: LevelId,
  seed: number,
  tell: (run: Run) => void,
): void =>
  countFrom(
    createGame(inn, { seed, players: [PLAYER] }),
    { level, seed, variants: VARIANTS, until: WEDNESDAY },
    tell,
  )

const BEGIN = "<!-- tables -->"
const END = "<!-- end of tables -->"

/** A report with these tables in place of those that it had. */
export const withTables = (report: string, tables: string): string => {
  const [from, to] = [report.indexOf(BEGIN), report.indexOf(END)]
  if (from < 0 || to < from)
    throw new Error(`The report has no place for tables: ${BEGIN} to ${END}`)
  return `${report.slice(0, from + BEGIN.length)}\n\n${tables}\n\n${report.slice(to)}`
}
