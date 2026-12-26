import { givenAway } from "./keepsakes"
import { isRingingIn } from "./alarmClocks"
import { isSleepwalking, isUpset } from "./beds"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { plungingIn } from "./erupting"
import type { LineId } from "./dialogue"
import { isInScene, isLoose, isUpForMouse } from "./mice"
import { roomWithRing } from "./ring"
import { shared } from "./shared"
import type { Doing, GameState, Guest, Player, Upset } from "./state"
import { roomAt, type Place, type World } from "./world"
import { isSaidBy } from "./speech"
import { hasCompany } from "./stories/company"
import { isTalkedTo } from "./standing"

/*
 * A guest who is awake in their room as a player walks in on them gets a start,
 * and shouts at them. They drop what they do for as long as somebody is there,
 * and go on with it a little later: waking.ts has that, along with those who
 * were woken. What it costs their stay is up to `disturbGuests` in guests.ts.
 */

/** What they shout as somebody comes in, */
export const OUTBURSTS = [
  ...(["whatAreYouDoing", "comeBackLater"] as const),
  ...(["dontYouKnock", "doYouMind"] as const),
] as const satisfies readonly LineId[]
export type Outburst = (typeof OUTBURSTS)[number]

/** and now and then as they stay. */
const STILL_THERE = [
  ...(["getOutNow", "whyStillHere", "leaveMeAlone"] as const),
] as const satisfies readonly LineId[]

const isAmong = <T extends LineId>(
  lines: readonly T[],
  line: LineId | undefined,
): line is T => lines.some((each) => each === line)

/** Whether a line is shouted at somebody who has just come in. */
export const isOutburst = (line: LineId): line is Outburst =>
  isAmong(OUTBURSTS, line)

/** What they shout next at somebody who is still there. */
export const stillThereAfter = (line: LineId | undefined): LineId => {
  const last = isAmong(STILL_THERE, line) ? STILL_THERE.indexOf(line) : -1
  return STILL_THERE[(last + 1) % STILL_THERE.length]
}

/** Whether a place is in a guest room, or in the bathroom of it. */
export const isInSuite = (world: World, room: string, place: Place) => {
  const here = roomAt(world, place)
  return here === room || here === world.guestRooms[room].bathroom
}

/** Whether any player is in a guest room or its bathroom, and not away. */
export const isSomebodyIn = (
  world: World,
  players: GameState["players"],
  room: string,
): boolean =>
  players.some(({ away, place }) => !away && isInSuite(world, room, place))

/** What a guest who was asleep says to who has woken them over what they asked for. */
export const thanksFromBed = ({
  expects,
  wants,
}: Pick<Guest, "expects" | "wants">): LineId => {
  if (expects !== "now") return "wakesOnceDone"
  return wants?.what === "towel" ? "wakesForTowel" : "wakesForHelp"
}

/**
 * What a guest who was asleep shouts first at whoever is there, or says if they have asked
 * for somebody to come.
 */
export const toldToGetOut = (
  guest: Pick<Guest, "woken" | "expects" | "wants">,
): LineId => {
  if (guest.expects !== undefined) return thanksFromBed(guest)
  return (guest.woken ?? 0) === 0 ? "getOut" : "getOutAgain"
}

/**
 * Whether a guest expects somebody to come in: they have called for something, or only just
 * got it, see awaited.ts, or wait for their luggage, or are up and wait for their breakfast
 * or to hear that somebody is sorry, or who shares their room does, or a ring is down its
 * drain, or their bed is broken.
 * They don't mind who comes without it either.
 */
export const isExpecting = (
  {
    guests,
    ring,
    brokenBed,
  }: Pick<GameState, "guests" | "ring"> & Partial<Pick<GameState, "brokenBed">>,
  { room, expects }: Guest,
): boolean =>
  room !== null &&
  (expects !== undefined ||
    roomWithRing({ guests, ring }) === room ||
    brokenBed?.room === room ||
    guests.some(
      (guest) =>
        guest.room === room &&
        (guest.wants !== undefined ||
          guest.awaitsLuggage !== undefined ||
          guest.asksDown !== undefined ||
          (guest.breakfast !== undefined && !guest.abed) ||
          // Who has eaten at night has seen it coming: see cheese.ts.
          guest.cheese?.does === "ate" ||
          guest.strangerCameIn === true),
    ))

/** What an angry guest goes back to. Who settles in is on their way to bed. */
export const goesBackTo = (doing: Doing | undefined): Upset["then"] | null => {
  if (doing === undefined) return "toBed"
  if (isUpset(doing)) return doing.then ?? null
  if (isUpForMouse(doing) || isSleepwalking(doing) || doing === "sleeping")
    return null
  return doing as Upset["then"]
}

/**
 * Whether a player has just come into a guest room, from anywhere but its
 * bathroom. `before` are the players as the step began.
 */
export const isComingIn = (
  world: World,
  before: GameState["players"],
  { id, place, away }: Player,
  room: string,
): boolean =>
  !away &&
  roomAt(world, place) === room &&
  !before.some((was) => was.id === id && isInSuite(world, room, was.place))

export type Around = Pick<
  GameState,
  | (
      | "step"
      | "playFrom"
      | "players"
      | "guests"
      | "mice"
      | "clocks"
      | "bat"
      | "dog"
      | "geyser"
      | "ring"
    )
  | ("keepsakes" | "priscilla")
> &
  Partial<Pick<GameState, "brokenBed" | "stories">>

/**
 * Whether a room has a mouse or a bat in it, or its guest is out of there for that, or somebody
 * chased it out a little while ago, or the bathroom door has just been opened for them, or has just brought them another bed. Or its toilet
 * erupts, or gurgles: see geyser.ts.
 */
const isHelped = (
  world: World,
  { step, guests, mice, bat, geyser }: Around,
  room: string,
  config: Config,
) => {
  const lasts = stepsIn(config.panic.thankfulMinutes, config)
  const mouse = mice[room]
  return (
    plungingIn({ geyser }, room, config) !== undefined ||
    (isLoose(mouse) && isInSuite(world, room, mouse.place)) ||
    (bat !== null && isInSuite(world, room, bat.flies.place)) ||
    guests.some(
      ({ room: theirs, doing, helpedAt, freedAt, bat, newBed }) =>
        theirs === room &&
        (isInScene(doing) ||
          [helpedAt, freedAt, bat?.outAt, newBed?.at].some(
            (at) => at !== undefined && step < at + lasts,
          )),
    )
  )
}

/**
 * Whether somebody's belongings lie in a room who wants them back now: whoever took them
 * knows that they are to be fetched.
 */
const isToBeFetched = (
  world: World,
  { keepsakes, priscilla }: Around,
  room: string,
) =>
  priscilla?.wants === true &&
  Object.values(givenAway(keepsakes)).some(
    (thing) => thing.kind === "floor" && isInSuite(world, room, thing),
  )

/**
 * Whether a guest minds nobody who comes into their room now: a player talks to
 * them there, so they aren't alone, or they were helped, or are about to be, or an alarm
 * clock rings there, or have
 * something that is wanted back. Or they have a
 * dog with them, and their door open for him.
 */
export const isAtEase = (
  world: World,
  after: Around,
  { id, room }: Guest,
  config: Config,
): boolean =>
  isTalkedTo(after.players, id) ||
  after.dog?.owner === id ||
  (room !== null &&
    (isHelped(world, after, room, config) ||
      isRingingIn(world, after, room, config) ||
      isToBeFetched(world, after, room)))

/** Whether it is time for a guest to go out or down, so that they are off. */
const isOff = (
  { outing, checkOutAt }: Guest,
  { step, playFrom }: Around,
  config: Config,
) => {
  const now = timeOf({ step, playFrom }, config)
  return [outing?.at, checkOutAt].some((at) => at !== undefined && now >= at)
}

/**
 * The guests at the end of a step, some of them startled by a player who has
 * come into their room in it, from anywhere but its bathroom. Those who come in
 * while one is still being shouted at hear the same.
 */
export const startleGuests = (
  world: World,
  before: GameState["players"],
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { step, players, guests } = after
  return shared(
    guests,
    guests.map((guest, index): Guest => {
      const { plan, room, doing, says, lastOutburst } = guest
      if (plan !== "stay" || room === null) return guest
      const isWalkedInOn = players.some((player) =>
        isComingIn(world, before, player, room),
      )
      if (!isWalkedInOn || isExpecting(after, guest)) return guest
      const then = goesBackTo(doing)
      if (!then || isAtEase(world, after, guest, config)) return guest
      if (isOff(guest, after, config)) return guest
      if (says && isOutburst(says.line) && !isSaidBy(says, step, config))
        return guest
      // As good as by chance the first time, and then by turns. Two of a room
      // begin with another each.
      const next = lastOutburst
        ? OUTBURSTS.indexOf(lastOutburst) + 1
        : step + index
      if (hasCompany(after, guest))
        return {
          ...{ ...guest, doing: { upset: 0, then } },
          says: { line: "itsABrochure", since: step },
        }
      const line = OUTBURSTS[next % OUTBURSTS.length]
      return {
        ...guest,
        doing: { upset: 0, then },
        says: { line, since: step },
        lastOutburst: line,
      }
    }),
  )
}

/**
 * The guests after players have moved, each disturbed if someone came into
 * their room once they had settled in. Who was already there, such as from
 * making the bed while they looked, or in its bathroom, doesn't disturb them,
 * nor does anyone while they are up for a mouse, at ease with visitors, or expect
 * somebody, as they have called for something.
 */
export const disturbGuests = (
  world: World,
  before: GameState["players"],
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { players, guests } = after
  return shared(
    guests,
    guests.map((guest) => {
      const { plan, room, disturbed, doing, hungover, wantedQuiet } = guest
      const knowsAll = disturbed && (!hungover || wantedQuiet)
      if (plan !== "stay" || knowsAll || room === null) return guest
      if (isUpForMouse(doing) || isSleepwalking(doing)) return guest
      const isWalkedInOn = players.some((player) =>
        isComingIn(world, before, player, room),
      )
      return isWalkedInOn &&
        !isExpecting(after, guest) &&
        !isAtEase(world, after, guest, config)
        ? {
            ...{ ...guest, disturbed: true },
            ...(hungover && { wantedQuiet: true }),
          }
        : guest
    }),
  )
}
