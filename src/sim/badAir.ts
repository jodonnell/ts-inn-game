import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { canShout } from "./outage"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { isInStreet, type World } from "./world"

/*
 * What guests make of bad air. At first they are only dizzy, and say so. In worse air they
 * suspect each other, and mind it for good. At the worst all of them want to leave. How bad it
 * is, the inn is told for each step, as it knows nothing of what the air goes by.
 */

/** How bad the air is. It is given for a step, and never kept. It is missing while it is good. */
export type BadAir = Readonly<{ badAir?: 1 | 2 | 3 }>

/** How somebody feels in it, */
export const FEELS = [
  "feelsFloorMove",
  "airIsLikeSoup",
  "betterSitDown",
] as const satisfies readonly LineId[]
/** what one shouts at another, and what is shouted back, */
export const ACCUSED = [
  ["usesUpTheAir", "breathesLouder"],
  ["whyDoYouStare", "youAreTheOne"],
  ["itWasYou", "whoSentYou"],
] as const satisfies readonly (readonly [LineId, LineId])[]
/** and what who has had enough says. */
export const WANTS_OUT = [
  "leavesTomorrow",
  "packsAlready",
] as const satisfies readonly LineId[]
const LINES: readonly LineId[] = [...FEELS, ...ACCUSED.flat(), ...WANTS_OUT]

/** Whether what somebody says is about the air. */
export const isOfAir = ({ says }: Pick<Guest, "says">): boolean =>
  says !== undefined && LINES.includes(says.line)

const isIn = (world: World, { plan, place }: Guest) =>
  plan !== "out" && !isInStreet(world, place)

const steady = ({ dizzy: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** Somebody in air as bad as this. */
const breathing = (
  world: World,
  guest: Guest,
  badAir: BadAir["badAir"],
  today: number,
): Guest => {
  if (!badAir || !isIn(world, guest)) return guest.dizzy ? steady(guest) : guest
  const minds = badAir > 1 && guest.room !== null && !guest.badAir
  const goes = badAir > 2 && isStayingOn(guest) && guest.checksOut > today + 1
  if (guest.dizzy && !minds && !goes) return guest
  return {
    ...{ ...guest, dizzy: true },
    ...(minds && { badAir: true }),
    ...(goes && { checksOut: today + 1 }),
  }
}

/** Who says what at a moment, if anybody does: by turns, of those who are awake. */
const saidNow = (
  awake: readonly Guest[],
  badAir: 1 | 2 | 3,
  step: number,
  { badAir: { speaksEvery, answersAfter } }: Config,
): Readonly<{ who: Guest; line: LineId }> | null => {
  const turn = Math.floor(step / speaksEvery)
  const since = step % speaksEvery
  if (awake.length === 0 || (since !== 0 && since !== answersAfter)) return null
  const isAnswer = since !== 0
  const who = awake[(turn + (isAnswer ? 1 : 0)) % awake.length]
  const said = (lines: readonly LineId[]) =>
    isAnswer ? null : { who, line: lines[turn % lines.length] }
  if (badAir === 1 || awake.length === 1) return said(FEELS)
  if (badAir === 3 && turn % 2 === 0)
    return said([WANTS_OUT[(turn / 2) % WANTS_OUT.length]])
  return { who, line: ACCUSED[turn % ACCUSED.length][isAnswer ? 1 : 0] }
}

/** The guests after a step in air as bad as this, or in good air. */
export const stepBadAir = (
  world: World,
  state: Pick<GameState, "step" | "players" | "guests"> & BadAir,
  config: Config,
): Partial<Pick<GameState, "guests">> => {
  const { badAir, step } = state
  // On nearly all days there is nothing to go through them for.
  if (!badAir && !state.guests.some((guest) => guest.dizzy || isOfAir(guest)))
    return {}
  const today = dayOf(timeOf(state, config), config)
  const guests = state.guests.map((guest) =>
    breathing(world, withoutSaid(guest, LINES, step, config), badAir, today),
  )
  const awake = badAir
    ? guests.filter((guest) => canShout(world, state, guest, config))
    : []
  const said = badAir && saidNow(awake, badAir, step, config)
  const next = said
    ? guests.map((guest) =>
        guest === said.who
          ? { ...guest, says: { line: said.line, since: step } }
          : guest,
      )
    : guests
  return { guests: shared(state.guests, next) }
}
