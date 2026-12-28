import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { RegularLineId } from "@/src/outside/town/sim/regularLines"
import { welcomeFromTown } from "@/src/sim/arrivals"
import { isAsleep } from "@/src/sim/beds"
import {
  dayOf,
  MINUTES_PER_DAY,
  minutesIntoDay,
  timeOf,
  todayOf,
} from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { headOut } from "@/src/sim/days"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { stayingIn } from "@/src/sim/outings"
import { isPowerOut } from "@/src/sim/power"
import { freeSeats } from "@/src/sim/routine"
import { isInTalkingReach } from "@/src/sim/standing"
import type { Guest, Player } from "@/src/sim/state"
import { saysVacancy } from "@/src/sim/vacancy"
import { findRoom, roomAt, type World } from "@/src/sim/world"
import { HELP_THEMSELVES } from "../breakfast"
import { gained, withGuest } from "../events/now"
import { FAVORS } from "../favors"
import { isOut } from "../people"
import { hadOf } from "../portions"
import { keptSeatsOf } from "../residents"
import type { Town, WholeState } from "../state"
import {
  isEvening,
  REGULAR,
  REGULAR_IDS,
  regularIn,
  REGULARS,
} from "./regulars"
import type { Regular, RegularId } from "./state"

/*
 * The visits of those who come back: how they come in, what they have to say and when, whether they
 * got what they wanted, and what they remember of it. All else they do as any guest does.
 */

const guestOf = (
  { guests }: Pick<WholeState, "guests">,
  { guest }: Regular,
): Guest | undefined =>
  guest === undefined ? undefined : guests.find(({ id }) => id === guest)

/** The town with this changed of one of them. */
export const withRegular = (
  town: Town,
  id: RegularId,
  more: Partial<Regular>,
): Town => {
  const stories = town.stories ?? { residents: {}, made: [] }
  const next = { ...regularIn({ town }, id), ...more }
  return {
    ...town,
    stories: { ...stories, regulars: { ...stories.regulars, [id]: next } },
  }
}

/* ---- Coming ---- */

/** From which day on one of them may come again, or null if they never do. */
export const comesFrom = (state: WholeState, id: RegularId): number | null => {
  const { visits, does, day } = regularIn(state, id)
  return does === "here" || visits >= REGULAR.visits
    ? null
    : day + REGULAR.apart
}

/** Whether one of them could come in now and be given a room. */
export const canCome = (
  world: World,
  state: WholeState,
  config: Config,
): boolean => {
  const minute = minutesIntoDay(timeOf(state, config), config)
  const { from, to } = REGULAR.comes
  if (!world.wayOut || minute < from || minute >= to) return false
  // Nobody comes in who can't see that there are rooms.
  if (state.town!.airing !== undefined || !saysVacancy(state)) return false
  if (!state.players.some(({ id, away }) => !away && !isOut(state, id)))
    return false
  const ready = Object.keys(world.guestRooms).filter((room) => {
    const key = state.keys[room]
    const isAtHand =
      key === "rack" || (typeof key === "object" && key.kind === "player")
    return isAtHand && isReadyToGive(world, state, room)
  })
  const others = state.guests.filter(({ room }) => room === null)
  return ready.length > others.length
}

/** The state with one of them on the way in, for a night, in place of the next who would have come. */
export const comingBack = (
  world: World,
  state: WholeState,
  id: RegularId,
  config: Config,
): WholeState => {
  const today = todayOf(state, config)
  const { look, offers } = REGULARS[id]
  const { due } = state.arrivals
  const isNextToday = due.length > 0 && dayOf(due[0], config) === today
  const arrivals = isNextToday
    ? { ...state.arrivals, due: due.slice(1) }
    : state.arrivals
  const came = {
    ...state,
    ...welcomeFromTown(world, { ...state, arrivals }, look, config),
  }
  const guest = came.guests.at(-1)!
  const checksOut = guest.cameOn + 1
  const { alarm } = guest
  const stays: Guest = {
    ...stayingIn(guest, today),
    checksOut,
    offers: regularIn(state, id).visits === 0 ? offers : "money",
    ...(alarm !== undefined && {
      alarm: alarm + (checksOut - guest.checksOut) * MINUTES_PER_DAY,
    }),
  }
  const { asked = [] } = came.town!
  const town = withRegular(came.town!, id, {
    ...{ does: "here", day: today, guest: guest.id },
  })
  // They have a wish of their own, and ask for nothing else.
  return {
    ...withGuest(came, stays),
    town: { ...town, asked: [...asked, guest.id] },
  }
}

/* ---- What they say ---- */

/** Which visit it is, as it is in the names of the lines. */
const visitOf = ({ visits }: Regular) => (visits + 1) as 1 | 2 | 3

const helloOf = (id: RegularId, regular: Regular): RegularLineId => {
  if (regular.wasFull) return `${id}Full`
  const visit = visitOf(regular)
  if (visit === 1) return `${id}1Hello`
  return `${id}${visit}${regular.last === "well" ? "Well" : "Badly"}`
}

/** What one of them has to say now, and hasn't yet, and as what they remember that. */
const newsOf = (
  id: RegularId,
  state: WholeState,
  regular: Regular,
  guest: Guest,
  config: Config,
): Readonly<{
  line: RegularLineId
  as: NonNullable<Regular["heard"]>[number]
}> | null => {
  const { plan, room } = guest
  const visit = visitOf(regular)
  if (plan === "wait" && room === null)
    return { line: helloOf(id, regular), as: "Hello" }
  if (plan === "checkOut" && visit === REGULAR.visits)
    return {
      line: `${id}${regular.got === "yes" ? "ByeWell" : "ByeBadly"}`,
      as: "Bye",
    }
  const isAbout = plan === "stay" || plan === "sit" || plan === "stand"
  return room !== null &&
    isAbout &&
    !isAsleep(guest) &&
    isEvening(state, config)
    ? { line: `${id}${visit}Chat`, as: "Chat" }
    : null
}

/* ---- While they are here ---- */

/** Whether one of them got what they wanted, as far as that is sure by now. */
const gotNow = (
  state: WholeState,
  id: RegularId,
  regular: Regular,
  { id: who, room }: Guest,
  config: Config,
): Regular["got"] => {
  const { got, hasRoom, waits } = regular
  const { wants } = REGULARS[id]
  if (wants === "light")
    return room !== null && isPowerOut(state) ? "no" : (got ?? "yes")
  if (got !== undefined) return got
  if (wants === "noWaiting" && room !== null && !hasRoom) {
    const minutes =
      ((state.step - (waits ?? state.step)) * MINUTES_PER_DAY) /
      config.stepsPerDay
    return minutes <= REGULAR.waits ? "yes" : "no"
  }
  const { breakfast } = state.town!
  const isServed =
    wants === "breakfast" &&
    breakfast?.set?.how === "proper" &&
    breakfast.day === todayOf(state, config) &&
    hadOf(state.town!, "food", breakfast.day).includes(who)
  return isServed ? "yes" : undefined
}

/**
 * One of them who came for breakfast, and doesn't leave before guests could have helped themselves:
 * as late as it takes for one that is still on its way, and apart from who else goes then.
 */
const forBreakfast = (
  { guests }: WholeState,
  guest: Guest,
  { checkOut }: Config,
): Guest => {
  const { id, checkOutAt } = guest
  if (checkOutAt === undefined) return guest
  const midnight = checkOutAt - (checkOutAt % MINUTES_PER_DAY)
  const from = midnight + HELP_THEMSELVES + REGULAR.lingers
  if (checkOutAt >= from) return guest
  const others = guests.flatMap((each) =>
    each.id === id || each.checkOutAt === undefined ? [] : [each.checkOutAt],
  )
  const times = Array.from(
    { length: midnight + checkOut.to - from },
    (_, minute) => from + minute,
  )
  const isApart = (at: number) =>
    others.every((other) => Math.abs(at - other) >= checkOut.apart)
  return { ...guest, checkOutAt: times.find(isApart) ?? from }
}

/** One of them on the way down to the lobby in the evening, and there until it is late. */
const inLobby = (
  world: World,
  state: WholeState,
  guest: Guest,
  config: Config,
): Guest => {
  const now = timeOf(state, config)
  const until = dayOf(now, config) * MINUTES_PER_DAY + REGULAR.evening.to
  if (!isEvening(state, config) || now >= until || guest.room === null)
    return guest
  const { plan, busyUntil = 0 } = guest
  const lobby = roomAt(world, world.desk)
  if (plan === "sit")
    return busyUntil >= until || findRoom(world, guest.place) !== lobby
      ? guest
      : { ...guest, busyUntil: until }
  if (plan !== "stay" || isAsleep(guest) || guest.hungover) return guest
  const seat = freeSeats(world, {
    ...state,
    ...keptSeatsOf(state.town, state.guests),
  }).find(({ beside }) => findRoom(world, beside) === lobby)
  if (!seat) return guest
  const going = headOut(guest, "goSit")
  return going.plan === "goSit" ? { ...going, seat: seat.id } : going
}

/** The town once one of them has gone, and what they remember of it. */
const afterVisit = (
  town: Town,
  id: RegularId,
  { visits, last, hasRoom, got }: Regular,
  day: number,
): Town => {
  const stories = town.stories!
  const next: Regular = hasRoom
    ? {
        ...{ visits: visits + 1, does: "away", day },
        last: got === "yes" ? "well" : "badly",
      }
    : { visits, does: "away", day, ...(last && { last }), wasFull: true }
  const isLast = next.visits === REGULAR.visits
  return {
    ...town,
    stories: {
      ...stories,
      regulars: { ...stories.regulars, [id]: next },
      made: isLast ? [...stories.made, REGULARS[id].leaves] : stories.made,
    },
  }
}

/**
 * The state with one of them who has just spoken up at the desk saying first what is theirs to
 * say. What anybody wants there they ask right after it.
 */
const speakingUp = (
  state: WholeState,
  id: RegularId,
  regular: Regular,
  guest: Guest,
  config: Config,
): WholeState => {
  const news = newsOf(id, state, regular, guest, config)
  if (!news || news.as === "Chat" || regular.heard?.includes(news.as))
    return state
  const hears = state.players.find(({ talk }) => talk?.guest === guest.id)
  if (!hears) return state
  const { talk: _, ...player } = hears
  void _
  const talk = { who: guest.id, line: news.line, page: 0 }
  const town = state.town!
  return {
    ...state,
    players: state.players.map((each) => (each === hears ? player : each)),
    town: { ...town, talks: { ...town.talks, [player.id]: talk } },
  }
}

/** The state after a step of all of them who are here. */
export const stepVisits = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState => {
  let next = state
  for (const id of REGULAR_IDS) {
    const regular = next.town!.stories?.regulars?.[id]
    if (regular?.does !== "here") continue
    const guest = guestOf(next, regular)
    if (!guest) {
      const day = todayOf(next, config)
      next = { ...next, town: afterVisit(next.town!, id, regular, day) }
      continue
    }
    const { waits, hasRoom, last } = regular
    const got = gotNow(next, id, regular, guest, config)
    const isWaiting = waits === undefined && guest.plan === "wait"
    const isNew = guest.room !== null && !hasRoom
    if (got !== regular.got || isWaiting || isNew) {
      const town = withRegular(next.town!, id, {
        ...(got !== undefined && { got }),
        ...(isWaiting && { waits: next.step }),
        ...(isNew && { hasRoom: true }),
      })
      const { brings } = REGULARS[id]
      const isGiving = isNew && last === "well"
      next = { ...next, town: isGiving ? gained(town, brings) : town }
    }
    const isPleased = guest.plan === "checkOut" && got === "yes" && !guest.favor
    const stays =
      REGULARS[id].wants === "breakfast"
        ? forBreakfast(next, guest, config)
        : guest
    const now: Guest = isPleased
      ? { ...guest, favor: true, adds: (guest.adds ?? 0) + REGULAR.adds }
      : inLobby(world, next, stays, config)
    if (now !== guest) next = withGuest(next, now)
    next = speakingUp(next, id, regular, now, config)
  }
  return next
}

/** What one of them says as a player beside them, or across the desk, presses E: only what is new. */
export const regularTalkOf = (
  world: World,
  state: WholeState,
  { place }: Player,
  config: Config,
): Readonly<{ who: string; line: RegularLineId }> | null => {
  for (const id of REGULAR_IDS) {
    const regular = state.town!.stories?.regulars?.[id]
    const guest = regular && guestOf(state, regular)
    if (!guest) continue
    const news = newsOf(id, state, regular, guest, config)
    if (!news || regular.heard?.includes(news.as)) continue
    const isNear =
      news.as === "Chat"
        ? farBetween(guest.place, place) <= FAVORS.near * config.unitsPerTile &&
          findRoom(world, guest.place) === findRoom(world, place)
        : isInTalkingReach(world, place, guest, config)
    if (isNear) return { who: guest.id, line: news.line }
  }
  return null
}

/** The town once a player has heard this to its end. */
export const regularHeard = (town: Town, line: string): Town => {
  const id = REGULAR_IDS.find(
    (each) =>
      line.startsWith(each) && town.stories?.regulars?.[each]?.does === "here",
  )
  if (!id) return town
  const { heard = [] } = town.stories!.regulars![id]!
  const as = line.endsWith("Chat")
    ? "Chat"
    : line.includes("Bye")
      ? "Bye"
      : line === "judithGets"
        ? undefined
        : "Hello"
  if (as === undefined || heard.includes(as)) return town
  const isTalkedTo = as === "Chat" && REGULARS[id].wants === "talk"
  return withRegular(town, id, {
    heard: [...heard, as],
    ...(isTalkedTo && { got: "yes" }),
  })
}
