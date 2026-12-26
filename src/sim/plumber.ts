import { newcomer } from "./arrivals"
import { isAsleep, isUpset } from "./beds"
import { timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { isToiletBlocked, toiletIdOf, workAfter, type Work } from "./jobs"
import { isInScene } from "./mice"
import { isClosed, roomsToGiveIn } from "./openRooms"
import { besideToilet, nextToilet } from "./plumbing"
import { QUESTIONS, type Plumber } from "./plumberTalk"
import { randomBelow } from "@/src/shared/sim/random"
import { shared, withChanged } from "./shared"
import { withoutSaid } from "./speech"
import { isInTalk, isTalkedTo } from "./standing"
import type { GameState, Guest, Troubles } from "./state"
import { isDownstairs, isStayingOn } from "./stays"
import { withWishGranted } from "./wishes"
import type { World } from "./world"

/*
 * On some later day a plumber comes to the desk whom nobody has called. He is among the
 * guests, and comes in, waits and leaves as they do, but is after no room. Players can ask
 * him about his story, and send him off, also later on. Let to work, or if nobody sees to him, he
 * goes to a few toilets, one after another. A fake leaves each blocked, and whoever has
 * the room wants it to work, as if they had called. A real one mends those that are, and then none is blocked by itself for some days.
 */

/** The state with him at the end of the street, who is a fake or a real one by chance. */
export const bringPlumber = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!world.wayOut) return state
  const { step, arrivals } = state
  // As if he came during the step that is over. He is no reviewer, nor one with a name:
  // those are still to come.
  const { reviewer: _, ...others } = arrivals
  const { named: __, ...troubles } = state.troubles
  void [_, __]
  const around = { ...state, step: step - 1, arrivals: others, troubles }
  const { guest, random } = newcomer(world.wayOut, around, config)
  const real = randomBelow(random, 100)
  const known = randomBelow(real.random, QUESTIONS.length)
  const plumber = {
    isReal: real.value < config.plumber.realPercent,
    knows: QUESTIONS[known.value],
  }
  return {
    ...{ ...state, random: known.random },
    guests: [...state.guests, { ...guest, plumber }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
  }
}

/** The state with a plumber who has only just come in as a real one, or a fake, to try it out. */
export const withPlumberReal =
  (isReal: boolean) =>
  (state: GameState): GameState => ({
    ...state,
    guests: state.guests.map((guest) =>
      guest.plumber
        ? { ...guest, plumber: { ...guest.plumber, isReal } }
        : guest,
    ),
  })

/** Whether a guest could find their toilet blocked now, with nothing else that they want. */
const canMind = ({ phone, players }: GameState, guest: Guest): boolean =>
  isStayingOn(guest) &&
  !isDownstairs(guest) &&
  // Who sleeps somewhere silly doesn't: see vanished.ts.
  !guest.hides &&
  guest.seat === undefined &&
  !guest.wants &&
  !phone.calls.some(({ by }) => by === guest.id) &&
  !isInTalk(players, guest.id)

type Changed = Pick<GameState, "guests" | "troubles">

/**
 * The rooms to whose toilets he goes: first where one is blocked, and then where somebody
 * would mind. It is the same for a fake and a real one, so that it doesn't tell on him.
 */
const roomsFor = (
  world: World,
  state: GameState,
  config: Config,
): readonly string[] => {
  const { guests, troubles } = state
  const rankOf = (room: string) => {
    if (isToiletBlocked(guests, room)) return 0
    if (Object.hasOwn(troubles.clogged ?? {}, room)) return 0
    const isMinded = guests.some(
      (guest) => guest.room === room && canMind(state, guest),
    )
    return isMinded ? 1 : 2
  }
  return roomsToGiveIn(world, state, config)
    .filter((room) => besideToilet(world, room, config))
    .toSorted((one, other) => rankOf(one) - rankOf(other))
    .slice(0, config.plumber.toilets)
}

/**
 * The state with each toilet that is left blocked wanted to work by somebody who has the
 * room, if they can mind. Who is up there `shouts` about it as he has only just done it.
 */
const mindClogged = (
  state: GameState,
  shouts: string | null,
  config: Config,
): Changed => {
  const { step, guests, troubles } = state
  const { clogged = {} } = troubles
  return Object.entries(clogged).reduce<Changed>(
    (current, [room, work]) => {
      const victim = current.guests.find(
        (guest) => guest.room === room && canMind(state, guest),
      )
      if (!victim) return current
      const { plan, doing } = victim
      const isUp =
        plan === "stay" &&
        doing !== undefined &&
        !isAsleep(victim) &&
        !isUpset(doing) &&
        !isInScene(doing)
      return {
        troubles: withClogged(current.troubles, room, null),
        guests: withChanged(current.guests, victim.id, (guest) => ({
          ...guest,
          wants: { what: "toilet", since: step, ...(work > 0 && { work }) },
          calledAt: Math.floor(timeOf(state, config)),
          ...(isUp &&
            shouts === room && { says: { line: "madeItWorse", since: step } }),
        })),
      }
    },
    { guests, troubles },
  )
}

/** The toilets left blocked, with another one of a room, or without it. */
const withClogged = (
  { clogged = {}, ...troubles }: Troubles,
  room: string,
  work: number | null,
): Troubles => {
  const others = Object.entries(clogged).filter(([each]) => each !== room)
  const all = work === null ? others : [...others, [room, work] as const]
  return all.length > 0
    ? { ...troubles, clogged: Object.fromEntries(all) }
    : troubles
}

/** The toilets left blocked after a step in which these jobs were worked on. */
const stepClogged = (
  troubles: Troubles,
  worked: readonly Work[],
  config: Config,
): Troubles =>
  Object.entries(troubles.clogged ?? {}).reduce((current, [room, before]) => {
    const work = workAfter(worked, toiletIdOf(room), before)
    if (work === before) return current
    const isDone = work >= config.toilet.workSteps
    return withClogged(current, room, isDone ? null : work)
  }, troubles)

/** The guests once a real one has. */
const mendIn = (
  world: World,
  { step, guests }: GameState,
  room: string,
  config: Config,
): GameState["guests"] =>
  guests.map((guest) =>
    guest.room === room && guest.wants?.what === "toilet"
      ? // It adds a step itself.
        withWishGranted(world, guest, step - 1, config)
      : guest,
  )

/** What he does in a step, once he has walked. */
const work = (
  world: World,
  state: GameState,
  guest: Guest & Readonly<{ plumber: Plumber }>,
  config: Config,
): Changed => {
  const { step, players, guests, troubles } = state
  const { plumber } = guest
  const { jobs: before, ...him } = plumber
  const jobs = before ?? { rooms: roomsFor(world, state, config), steps: 0 }
  const change = (now: Partial<Guest>): Changed => ({
    guests: withChanged(guests, guest.id, (each) => ({ ...each, ...now })),
    troubles,
  })
  const goOn = (rooms: readonly string[], steps: number) =>
    change({ plumber: { ...him, jobs: { rooms, steps } } })

  const [room, ...others] = jobs.rooms
  if (room === undefined) {
    const line = him.isReal ? "plumberDoneWell" : "plumberDone"
    const soundUntil = todayOf(state, config) + config.plumber.soundFor
    return {
      ...change({ plan: "leave", plumber: him, says: { line, since: step } }),
      troubles: him.isReal ? { ...troubles, soundUntil } : troubles,
    }
  }
  if (isClosed(world, state, room)) return goOn(others, 0)
  const at = nextToilet(world, { ...him, jobs }, config)
  const isThere =
    !guest.through && at?.x === guest.place.x && at.y === guest.place.y
  if (!isThere || isTalkedTo(players, guest.id))
    return before ? { guests, troubles } : goOn(jobs.rooms, 0)
  const steps = jobs.steps + 1
  if (steps < config.plumber.workSteps) return goOn(jobs.rooms, steps)
  const next = goOn(others, 0)
  if (him.isReal)
    return {
      guests: mendIn(world, { ...state, ...next }, room, config),
      troubles: withClogged(troubles, room, null),
    }
  if (isToiletBlocked(guests, room)) return next
  const blocked = {
    ...{ ...state, ...next },
    troubles: withClogged(troubles, room, 0),
  }
  return mindClogged(blocked, room, config)
}

/** The guests after a step of his, and what they shout about it said to its end. */
export const stepPlumber = (
  world: World,
  state: GameState,
  worked: readonly Work[],
  config: Config,
): Changed => {
  const { step } = state
  const said = shared(
    state.guests,
    state.guests.map((guest) =>
      withoutSaid(guest, ["madeItWorse"], step, config),
    ),
  )
  const troubles = stepClogged(state.troubles, worked, config)
  const minded = mindClogged({ ...state, guests: said, troubles }, null, config)
  const { guests } = minded
  const guest = guests.find(({ plan }) => plan === "plumb")
  if (!guest?.plumber) return minded
  const him = { ...guest, plumber: guest.plumber }
  return work(world, { ...state, ...minded }, him, config)
}
