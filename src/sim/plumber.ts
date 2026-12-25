import { newcomer } from "./arrivals"
import { isAsleep, isUpset } from "./beds"
import { timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { isToiletBlocked } from "./jobs"
import { isInScene } from "./mice"
import { isClosed, roomsToGiveIn } from "./openRooms"
import { besideToilet, nextToilet } from "./plumbing"
import { QUESTIONS, type Plumber } from "./plumberTalk"
import { randomBelow } from "./random"
import { shared, withChanged } from "./shared"
import { withoutSaid } from "./speech"
import { isInTalk, isTalkedTo } from "./standing"
import type { GameState, Guest } from "./state"
import { isDownstairs, isStayingOn } from "./stays"
import { withWishGranted } from "./wishes"
import type { World } from "./world"

/*
 * On some later day a plumber comes to the desk whom nobody has called. He is among the
 * guests, and comes in, waits and leaves as they do, but is after no room. Players can ask
 * him about his story, and send him off, also later on. Let to work, or if nobody sees to him, he
 * goes to a few toilets, one after another. A fake leaves each blocked, as if its guest had
 * called about it. A real one mends those that are, and then none is blocked by itself for some days.
 */

/** The state with him at the end of the street, who is a fake or a real one by chance. */
export const bringPlumber = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!world.wayOut) return state
  const { step, arrivals } = state
  // As if he came during the step that is over
  const around = { ...state, step: step - 1 }
  const { guest, random } = newcomer(world.wayOut, around, config)
  const real = randomBelow(random, 100)
  const known = randomBelow(real.random, QUESTIONS.length)
  const plumber = {
    isReal: real.value < config.troubles.plumber.realPercent,
    knows: QUESTIONS[known.value],
  }
  return {
    ...{ ...state, random: known.random },
    guests: [...state.guests, { ...guest, plumber }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
  }
}

/** Whether a guest could find their toilet blocked now, with nothing else that they want. */
const canMind = ({ phone, players }: GameState, guest: Guest): boolean =>
  isStayingOn(guest) &&
  !isDownstairs(guest) &&
  guest.seat === undefined &&
  !guest.wants &&
  !phone.calls.some(({ by }) => by === guest.id) &&
  !isInTalk(players, guest.id)

/**
 * The rooms to whose toilets he goes: first where one is blocked, and then where somebody
 * would mind. It is the same for a fake and a real one, so that it doesn't tell on him.
 */
const roomsFor = (
  world: World,
  state: GameState,
  config: Config,
): readonly string[] => {
  const { guests } = state
  const rankOf = (room: string) => {
    if (isToiletBlocked(guests, room)) return 0
    const isMinded = guests.some(
      (guest) => guest.room === room && canMind(state, guest),
    )
    return isMinded ? 1 : 2
  }
  return roomsToGiveIn(world, state, config)
    .filter((room) => besideToilet(world, room, config))
    .toSorted((one, other) => rankOf(one) - rankOf(other))
    .slice(0, config.troubles.plumber.toilets)
}

/** The guests once a fake has seen to the toilet of a room: one of them wants it to work. */
const blockIn = (
  state: GameState,
  room: string,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = state
  if (isToiletBlocked(guests, room)) return guests
  const victim = guests.find(
    (guest) => guest.room === room && canMind(state, guest),
  )
  if (!victim) return guests
  const { plan, doing } = victim
  const isUp =
    plan === "stay" &&
    doing !== undefined &&
    !isAsleep(victim) &&
    !isUpset(doing) &&
    !isInScene(doing)
  return withChanged(guests, victim.id, (guest) => ({
    ...guest,
    wants: { what: "toilet", since: step },
    calledAt: Math.floor(timeOf(state, config)),
    ...(isUp && { says: { line: "madeItWorse", since: step } }),
  }))
}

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

type Changed = Pick<GameState, "guests" | "troubles">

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
  const change = (now: Partial<Guest>, all = guests): Changed => ({
    guests: withChanged(all, guest.id, (each) => ({ ...each, ...now })),
    troubles,
  })
  const goOn = (rooms: readonly string[], steps: number, all = guests) =>
    change({ plumber: { ...him, jobs: { rooms, steps } } }, all)

  const [room, ...others] = jobs.rooms
  if (room === undefined) {
    const line = him.isReal ? "plumberDoneWell" : "plumberDone"
    const soundUntil = todayOf(state, config) + config.troubles.plumber.soundFor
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
  if (steps < config.troubles.plumber.workSteps) return goOn(jobs.rooms, steps)
  const seenTo = him.isReal
    ? mendIn(world, state, room, config)
    : blockIn(state, room, config)
  return goOn(others, 0, seenTo)
}

/** The guests after a step of his, and what they shout about it said to its end. */
export const stepPlumber = (
  world: World,
  state: GameState,
  config: Config,
): Changed => {
  const { step, troubles } = state
  const guests = shared(
    state.guests,
    state.guests.map((guest) =>
      withoutSaid(guest, ["madeItWorse"], step, config),
    ),
  )
  const guest = guests.find(({ plan }) => plan === "plumb")
  if (!guest?.plumber) return { guests, troubles }
  const him = { ...guest, plumber: guest.plumber }
  return work(world, { ...state, guests }, him, config)
}
