import { minutesIntoDay, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isWithinTiles } from "./hearing"
import { deal } from "@/src/shared/sim/random"
import { nearestInReach } from "./reach"
import { shared } from "./shared"
import { isSaidBy, withoutSaid } from "./speech"
import { bodyOf, isTalkedTo } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { roomAt, type Place, type World } from "./world"

/*
 * On one morning now and then the clocks have gone back in the night, and half of the
 * guests don't know: they do everything an hour early, by watches that still say what they
 * said. The clock of the game itself goes on as ever. Only what guests go by is off.
 *
 * Once they are out of their room they wonder aloud, and a player beside them can tell
 * them the time. That is no talk, so both walk on. Who is on their way to a coffee that
 * there can't be yet goes back up. Whom nobody has told finds out by themselves later in the
 * morning, and minds it if they had been about.
 */

/** What they wonder, in turn, while nobody has told them. */
export const CLAIMS = [
  ...(["whereIsEverybody", "wallClockIsSlow", "watchIsNeverWrong"] as const),
] as const satisfies readonly LineId[]

/** What they say once somebody has. */
export const WHEN_TOLD = [
  ...(["upSinceFiveTwice", "couldHaveSlept"] as const),
] as const satisfies readonly LineId[]

const LINES: readonly LineId[] = [
  ...[...CLAIMS, ...WHEN_TOLD],
  "foundOutTheTime",
]

type Off = Pick<Guest, "hourOff">

/** Whether somebody goes by the wrong time now. */
const isAhead = ({ hourOff }: Off): boolean =>
  hourOff === "unseen" || hourOff === "about"

/** By how many minutes the watch of a guest is ahead of the clock. */
export const aheadBy = (guest: Off, { troubles }: Config): number =>
  isAhead(guest) ? troubles.clocks.minutes : 0

/** Whether they mind that nobody told them: also before they know, for who pays by then. */
export const mindsHour = ({ hourOff }: Off): boolean =>
  hourOff === "about" || hourOff === "foundOut"

/** The state as such a day begins: half of the guests don't know, drawn from those in their rooms. */
export const startClocks = (_: World, state: GameState): GameState => {
  const { guests } = state
  const ids = guests.filter(({ plan }) => plan === "stay").map(({ id }) => id)
  const { dealt, random } = deal(ids, Math.ceil(ids.length / 2), state.random)
  return {
    ...state,
    guests: guests.map((guest) =>
      dealt.includes(guest.id) ? { ...guest, hourOff: "unseen" } : guest,
    ),
    random,
  }
}

/** What a tap beside a guest who is an hour early does: it tells them the time. */
export type TellTimeTap = Readonly<{ kind: "tellTime"; guest: string }>

/** The guest whom a player would tell the time from here. */
export const tellTimeTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  from: Place,
  config: Config,
): TellTimeTap | null => {
  const room = roomAt(world, from)
  const early = guests
    .filter(({ hourOff, plan }) => hourOff === "about" && plan !== "leave")
    .filter(({ place }) => roomAt(world, place) === room)
    .map((guest) => ({ ...bodyOf(guest, config), id: guest.id }))
  const guest = nearestInReach(from, early, config)
  return guest ? { kind: "tellTime", guest: guest.id } : null
}

/** A player who tells it, from the step after this one on. */
export const saysTime = (player: Player, step: number): Player => ({
  ...player,
  said: { choice: "clocksWentBack", since: step + 1 },
})

/** Somebody who gives up on a coffee that there can't be yet, and goes back up. */
const turnBack = ({ seat: _, ...guest }: Guest): Guest => {
  void _
  return { ...guest, plan: "goUp", doing: "toBed" }
}

/** The guests once a player has told one of them the time, from the next step on. */
export const tellTime = (
  state: Pick<GameState, "step" | "playFrom">,
  guests: GameState["guests"],
  { guest: id }: TellTimeTap,
  config: Config,
): GameState["guests"] => {
  const minute = minutesIntoDay(timeAfter(state, config), config)
  return shared(
    guests,
    guests.map((guest) => {
      if (guest.id !== id || !isAhead(guest)) return guest
      const { says: _, ...silent } = guest
      void _
      const told: Guest = { ...silent, hourOff: { told: state.step + 1 } }
      return told.plan === "getCoffee" && minute < config.coffee.from
        ? turnBack(told)
        : told
    }),
  )
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "players" | "doors"
>

/** Somebody who is about and wonders where everybody is, if anybody is near to hear it. */
const wonder = (
  world: World,
  guest: Guest,
  { step, players, doors }: Around,
  config: Config,
): Guest => {
  const { says } = guest
  const { claimsEvery } = config.troubles.clocks
  const at = CLAIMS.findIndex((line) => line === says?.line)
  if (says && step < says.since + claimsEvery) return guest
  const isHeard = players.some(
    (player) =>
      !player.away &&
      isWithinTiles(world, doors, player, guest, config.callTiles, config),
  )
  if (!isHeard) return guest
  // As good as by chance at first, as nobody comes by at a set step
  const next = at >= 0 ? at + 1 : step
  return {
    ...guest,
    says: { line: CLAIMS[next % CLAIMS.length], since: step },
  }
}

/** The guests at the end of a step, some of whom have come to know what time it is. */
export const stepClocks = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests, players } = state
  const minute = minutesIntoDay(timeOf(state, config), config)
  const isOver = minute >= config.troubles.clocks.foundOutAt
  return shared(
    guests,
    guests.map((each): Guest => {
      // Only who goes on wondering remembers what they said last.
      const isWondering =
        each.hourOff === "about" && each.plan !== "stay" && each.plan !== "out"
      const guest = isWondering ? each : withoutSaid(each, LINES, step, config)
      if (guest.hourOff === undefined || guest.hourOff === "foundOut")
        return guest
      const { hourOff, ...knows } = guest
      const isGone = guest.plan === "out"
      const isSilent =
        isGone ||
        isTalkedTo(players, guest.id) ||
        (guest.says !== undefined && !isSaidBy(guest.says, step, config))
      if (typeof hourOff === "object") {
        if (step < hourOff.told + config.replySteps) return guest
        const line = WHEN_TOLD[hourOff.told % WHEN_TOLD.length]
        return isSilent ? knows : { ...knows, says: { line, since: step } }
      }
      if (isOver && hourOff === "unseen") return knows
      if (isOver)
        return {
          ...{ ...guest, hourOff: "foundOut" },
          ...(!isSilent && { says: { line: "foundOutTheTime", since: step } }),
        }
      if (hourOff === "unseen")
        return guest.plan === "stay" ? guest : { ...guest, hourOff: "about" }
      // Up in their room again they keep it to themselves.
      return isSilent || guest.plan === "stay"
        ? guest
        : wonder(world, guest, state, config)
    }),
  )
}
