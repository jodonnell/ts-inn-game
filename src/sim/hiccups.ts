import { isAsleep } from "./beds"
import { stepsIn, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { hearsAtNight } from "./earplugs"
import type { LineId } from "./dialogue"
import type { Hiccups } from "./guestState"
import { isSomebodyIn } from "./intruding"
import { randomBelow } from "./random"
import { distanceSquared, nearestInReach } from "./reach"
import { isFree } from "./routine"
import { hasRun } from "./running"
import { seatWith, type Seat } from "./seats"
import { shared, withChanged } from "./shared"
import { wokenBy } from "./singing"
import { isSaidBy, withoutSaid } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { roomAt, type Place, type World } from "./world"

/*
 * On some later evenings a guest who is still up gets the hiccups, and comes down to a
 * seat in the lobby with them. Each hiccup can wake whoever is asleep, wherever that is.
 *
 * What helps is a good scare: a player who comes up to them unseen says boo, and the
 * hiccups are gone. They see who is in front of them, as they sit, and hear who runs
 * nearby, and know of them for a while after that. Who tries it then only makes them
 * wary: for a while they look all around, and nobody can scare them. They take a glass
 * of water meanwhile, which keeps them quiet for a bit. By themselves the hiccups go
 * away in the end.
 */

/** What they say as they hiccup, by turns. */
export const HICS = [
  ...([
    "hiccupsAskForScare",
    "hiccups",
    "hiccupsWatchDoor",
    "hiccups",
  ] as const),
] as const satisfies readonly LineId[]

/** Whether a guest has the hiccups. */
export const isHiccuping = (
  guest: Guest,
): guest is Guest & Readonly<{ hiccups: Hiccups }> =>
  guest.hiccups !== undefined

/** From now on somebody may get them. */
export const awaitHiccups = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  troubles: {
    ...state.troubles,
    hiccupsAt: Math.floor(timeOf(state, config)),
  },
})

/** The seats that nobody has. */
const freeSeats = ({ seats }: World, guests: readonly Guest[]) =>
  seats.filter(({ id }) => !guests.some(({ seat }) => seat === id))

/**
 * The state as somebody gets the hiccups, once it is time for it: who is up in their room
 * with nothing to do, or else sits in the lobby already. If there is nobody for too long,
 * nobody does that day. Edgar doesn't, who would leave his seat for the phone: see porter.ts.
 */
export const beginHiccups = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "guests" | "troubles"> => {
  const { guests, troubles } = state
  const { hiccupsAt, ...none } = troubles
  if (hiccupsAt === undefined) return { guests, troubles }
  const now = timeAfter(state, config)
  const { waits, lasts } = config.troubles.hiccups
  if (now >= hiccupsAt + waits) return { guests, troubles: none }
  const hiccups: Hiccups = { until: Math.floor(now) + lasts, seen: [] }
  const [seat] = freeSeats(world, guests)
  const able = guests.filter(({ named }) => named !== "edgar")
  const upstairs = able.find(
    (guest) =>
      seat !== undefined &&
      guest.plan === "stay" &&
      (guest.doing === "reading" || guest.doing === "working") &&
      !guest.hungover &&
      isFree(state, guest, now, config),
  )
  const downstairs = able.find(({ plan }) => plan === "sit")
  const who = upstairs ?? downstairs
  if (!who) return { guests, troubles }
  return {
    guests: withChanged(guests, who.id, (guest) => ({
      ...(upstairs ? { ...headOut(guest, "goSit"), seat: seat.id } : guest),
      hiccups,
    })),
    troubles: none,
  }
}

/** How far a place is ahead of who sits in a seat, and how far to their side. */
const fromSeat = ({ down, facing }: Seat, { x, y }: Place) => {
  const [dx, dy] = [x - down.x, y - down.y]
  if (facing === "east") return { ahead: dx, aside: Math.abs(dy) }
  return { ahead: facing === "south" ? dy : -dy, aside: Math.abs(dx) }
}

/** Whether they see a player from their seat, or have heard them run. */
const isNoticed = (
  world: World,
  guest: Guest,
  player: Player,
  was: Player | undefined,
  { unitsPerTile, troubles }: Config,
): boolean => {
  const seat = seatWith(world, guest.seat)
  if (!seat || player.away || player.inBed !== undefined) return false
  if (roomAt(world, player.place) !== roomAt(world, guest.place)) return false
  const { seesTiles, hearsTiles } = troubles.hiccups
  const isWithin = (tiles: number) =>
    distanceSquared(player.place, guest.place) <= (tiles * unitsPerTile) ** 2
  if (was && hasRun(was, player) && isWithin(hearsTiles)) return true
  const { ahead, aside } = fromSeat(seat, player.place)
  // A bit more than a right angle to both sides together
  return ahead > 0 && aside <= 2 * ahead && isWithin(seesTiles)
}

type Around = Pick<GameState, "step" | "playFrom" | "players" | "guests">

/** Who has hiccups at the end of a step: whom they know of, and what they say. */
const hiccupOn = (
  world: World,
  before: GameState["players"],
  { step, playFrom, players }: Around,
  guest: Guest & Readonly<{ hiccups: Hiccups }>,
  config: Config,
): Guest => {
  const { hiccups, ...rest } = guest
  const { remembers, sitsOn } = config.troubles.hiccups
  const now = timeOf({ step, playFrom }, config)
  if (now >= hiccups.until) {
    const { says: _, ...quiet } = rest
    void _
    return guest.plan === "sit"
      ? { ...quiet, busyUntil: Math.floor(now) + sitsOn }
      : quiet
  }
  if (guest.plan !== "sit") return guest
  const at = Math.floor(now)
  const noticed = players.filter((player) => {
    const was = before.find(({ id }) => id === player.id)
    return isNoticed(world, guest, player, was, config)
  })
  const seen = [
    ...hiccups.seen.filter(
      ({ player, at: then }) =>
        now < then + remembers && !noticed.some(({ id }) => id === player),
    ),
    ...noticed.map(({ id }) => ({ player: id, at })),
  ]
  return {
    ...{ ...guest, hiccups: { ...hiccups, seen } },
    ...(isHicAt(guest, step, config) &&
      now >= (hiccups.water ?? 0) && {
        says: { line: hicAt(step, config), since: step },
      }),
  }
}

const hicEvery = (config: Config) =>
  stepsIn(config.troubles.hiccups.every, config)
const hicAt = (step: number, config: Config): LineId =>
  HICS[Math.floor(step / hicEvery(config)) % HICS.length]
/** Whether they hiccup in this step, unless they have had water: not while they answer. */
const isHicAt = ({ says }: Guest, step: number, config: Config) =>
  step % hicEvery(config) === 0 &&
  (!says ||
    HICS.some((line) => line === says.line) ||
    isSaidBy(says, step, config))

/**
 * The guests at the end of a step in which somebody may have hiccuped. Who sleeps draws a
 * random number for it, of those for what goes wrong, and is woken by it once.
 */
export const stepHiccups = (
  world: World,
  before: GameState["players"],
  state: GameState,
  config: Config,
): Pick<GameState, "guests" | "troubles"> => {
  const { step, guests, players, troubles } = state
  const next = guests.map((guest) =>
    isHiccuping(guest)
      ? hiccupOn(world, before, state, guest, config)
      : withoutSaid(guest, ["scaredOutOfThem"], step, config),
  )
  const isHeard = next.some(
    (guest) =>
      isHiccuping(guest) &&
      guest.says?.since === step &&
      HICS.some((line) => line === guest.says?.line),
  )
  if (!isHeard) return { guests: shared(guests, next), troubles }
  const { wakes } = config.troubles.hiccups
  const percent = hearsAtNight(state, wakes, timeOf(state, config), config)
  let { random } = troubles
  const all = next.map((guest) => {
    const { room, heardHiccups } = guest
    if (!isAsleep(guest) || room === null || heardHiccups) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent
      ? wokenBy("heardHiccups", guest, isSomebodyIn(world, players, room), step)
      : guest
  })
  return { guests: shared(guests, all), troubles: { ...troubles, random } }
}

/**
 * What a tap beside a guest with the hiccups does: it scares them, or gives them water
 * while they are too wary for that.
 */
export type ScareTap = Readonly<{ kind: "scare" | "water"; guest: string }>

/** The guest with the hiccups in their seat whom a player could help from here. */
export const scareTapOf = (
  world: World,
  state: Pick<GameState, "step" | "playFrom" | "guests">,
  from: Place,
  config: Config,
): ScareTap | null => {
  const now = timeOf(state, config)
  const room = roomAt(world, from)
  const near = state.guests.filter(isHiccuping).flatMap((guest) => {
    if (guest.plan !== "sit" || roomAt(world, guest.place) !== room) return []
    const { wary = 0, water = 0 } = guest.hiccups
    const kind = now >= wary ? "scare" : now >= water ? "water" : null
    if (!kind) return []
    const tap: ScareTap = { kind, guest: guest.id }
    return [{ ...bodyOf(guest, config), tap }]
  })
  return nearestInReach(from, near, config)?.tap ?? null
}

/** A player who says boo, or brings them water, from the step after this one on. */
export const saysBoo = (
  player: Player,
  { kind }: ScareTap,
  step: number,
): Player => ({
  ...player,
  said: { choice: kind === "scare" ? "boo" : "haveSomeWater", since: step + 1 },
})

/**
 * The guests once a player has done that to one of them, in the step after this state. Of
 * two in the same step the first counts, and the second finds them cured, or wary.
 */
export const helpHiccups = (
  guests: GameState["guests"],
  { kind, guest: id }: ScareTap,
  playerId: string,
  state: Pick<GameState, "step" | "playFrom">,
  config: Config,
): GameState["guests"] => {
  const rules = config.troubles.hiccups
  const now = Math.floor(timeAfter(state, config))
  const since = state.step + 1
  return shared(
    guests,
    withChanged(guests, id, (guest): Guest => {
      const { hiccups, ...rest } = guest
      if (!hiccups) return guest
      if (kind === "water")
        return {
          ...{ ...guest, hiccups: { ...hiccups, water: now + rules.water } },
          says: { line: "drinksWater", since },
        }
      if (now < (hiccups.wary ?? 0)) return guest
      if (hiccups.seen.some(({ player }) => player === playerId))
        return {
          ...{ ...guest, hiccups: { ...hiccups, wary: now + rules.wary } },
          says: { line: "sawYouCreep", since },
        }
      return {
        ...{ ...rest, hiccupsCured: true, busyUntil: now + rules.sitsOn },
        says: { line: "scaredOutOfThem", since },
      }
    }),
  )
}
