import { dayOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { isNear } from "./reach"
import { lineSteps } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { isInStreet, roomAt, type World } from "./world"

/*
 * Two who come home from the same party, one a bit behind the other. They share the
 * lines of the song and sing them in turns: see singing.ts. If only one of them is
 * asked to keep it down, the other takes over, and the first soon begins again. Only once
 * both are quiet at the same time do they stay so. Nor does one begin again who has a
 * player walking beside them.
 */

/** Whether a guest is out with another at this time, until they come home together. */
export const isOutWithOther = ({ duet }: Guest, now: number): boolean =>
  duet !== undefined && now < duet.back

/** Whether they are, or are only just back from it on the day after. */
export const isOutAllNight = (
  guest: Guest,
  now: number,
  config: Config,
): boolean =>
  isOutWithOther(guest, now) ||
  (guest.duet !== undefined && guest.decided !== dayOf(now, config))

/** The other of two, for as long as they are drunk and on their way home too. */
export const otherOf = (
  guests: GameState["guests"],
  { tipsy, duet }: Guest,
): Guest | undefined =>
  tipsy && duet && guests.find((each) => each.id === duet.with && each.tipsy)

/** Whether somebody sings in the inn. */
const isHeard = (world: World, { tipsy, place }: Guest) =>
  tipsy?.voice !== undefined && !isInStreet(world, place)

/** The last line of the song that a guest sang, if it is still theirs. */
const lastSung = ({ says }: Guest) =>
  says && DIALOGUE[says.line].sung ? says : undefined

/**
 * The last line that either of two sang, and whether the next is for this guest. It is
 * once that is over, and a breath, unless they sang it and the other one goes on.
 */
export const turnOf = (
  world: World,
  guest: Guest,
  other: Guest,
  step: number,
  config: Config,
): Readonly<{ last: Guest["says"]; isTheirs: boolean }> => {
  const [own, others] = [lastSung(guest), lastSung(other)]
  const isOwn = own !== undefined && own.since >= (others?.since ?? -1)
  const last = isOwn ? own : others
  const sings = isHeard(world, other)
  // The first of them in the list begins, if both could.
  if (!last) return { last, isTheirs: !sings || guest.id < other.id }
  const { breathSteps } = config.singing
  const isOver = step >= last.since + lineSteps(last.line, config) + breathSteps
  return { last, isTheirs: isOver && !(isOwn && sings) }
}

/** Whether a guest who was asked to be quiet begins again, as the other still sings. */
export const joinsIn = (
  world: World,
  { players }: Readonly<{ players: readonly Player[] }>,
  guest: Guest,
  other: Guest,
  step: number,
  config: Config,
): boolean => {
  const { beginsAgain, besideTiles } = config.singing.duet
  const { hushed = step } = guest.tipsy ?? {}
  if (!other.tipsy?.voice || step < hushed + beginsAgain) return false
  const room = roomAt(world, guest.place)
  const far = besideTiles * config.unitsPerTile
  return !players.some(
    ({ away, inBed, place }) =>
      !away &&
      inBed === undefined &&
      roomAt(world, place) === room &&
      isNear(place, bodyOf(guest, config), far),
  )
}
