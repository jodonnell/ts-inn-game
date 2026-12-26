import { isUpset } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { LOOSE_FUSES, workAfter, type Work } from "./jobs"
import { isSleptIn } from "./morningAfter"
import { nearestSays } from "./mouseOut"
import { cutPower, isPowerOut } from "./power"
import { numberIn, randomBelow } from "./random"
import { isFree } from "./routine"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import type { GameState, Guest, Seance } from "./state"
import { isStuck } from "./walking"
import {
  distance,
  isInStreet,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * On some later evenings, see laterEvents.ts, a few guests come down and hold a séance in the lobby. Meanwhile
 * the fuses work loose again and again, and the lights flicker. Players push them back in,
 * or the power fails, which frightens all who are there: they dare not go up for a while,
 * and it costs a star. If the power holds until it is over they are pleased, and so they
 * are if a player shows them what makes the noises: see teeth.ts. It is never a ghost.
 */

/** What they say in turns, */
const LINES = [
  ...(["isAnybodyThere", "somethingChatters", "thatWasMyKnee"] as const),
  ...(["askWhereTheSpoonsAre", "holdsMyHand"] as const),
] as const satisfies readonly LineId[]
/** and all that is said about it. */
export const SEANCE_LINES: readonly LineId[] = [
  ...LINES,
  ...(["itHearsUs", "itIsInTheRoom", "wontGoUpYet"] as const),
  ...(["areThoseMine", "sheSaidGoodnight"] as const),
]

/** Where the teeth may chatter: on the broken boards of rooms that are nobody's. */
const spotsForTeeth = (world: World, config: Config): readonly Place[] => {
  const { rooms, guestRooms } = world
  const theirs = new Set([
    ...Object.keys(guestRooms),
    ...Object.values(guestRooms).map(({ bathroom }) => bathroom),
    roomAt(world, world.desk),
  ])
  return Object.entries(rooms)
    .filter(([name]) => !theirs.has(name))
    .flatMap(([, room]) =>
      (room.boards ?? [])
        .map((board) => middleOf(board))
        .map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))
        .filter((at) => !isStuck(at, room, config) && !isInStreet(world, at)),
    )
}

/** Whether a guest may come down for it, or stay down, with nothing to do until it is over. */
const canJoin = (
  state: GameState,
  guest: Guest,
  now: number,
  until: number,
  config: Config,
): boolean => {
  const { plan, doing, outing, hungover, shift, seat, cup } = guest
  const isUp =
    plan === "stay" &&
    ["reading", "working", "toBed", "toDesk"].some((each) => each === doing)
  const isDown = plan === "sit" && seat !== undefined && cup === undefined
  return (
    (isUp || isDown) &&
    !hungover &&
    (shift === undefined || shift.until <= now) &&
    (outing === undefined || outing.at > until) &&
    isFree(state, guest, now, config)
  )
}

/** The state with a séance from now on, or as it was if there are too few for one. */
const beginSeance = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const rules = config.troubles.seance
  const { step, guests } = state
  const now = Math.floor(timeOf(state, config))
  const until = now + rules.lasts
  const spots = spotsForTeeth(world, config)
  if (!world.fuseBox || spots.length === 0) return state
  if (state.seance || isPowerOut(state)) return state
  const joining = guests
    .filter((guest) => canJoin(state, guest, now, until, config))
    // Those who sit there already first
    .toSorted((one, other) => Number(!one.seat) - Number(!other.seat))
    .slice(0, rules.most)
  const [first] = world.seats
  const free = world.seats
    .filter(
      ({ id, down }) =>
        !guests.some(({ seat }) => seat === id) &&
        !isSleptIn(world, state, down, config),
    )
    // Close together
    .toSorted(
      (one, other) =>
        distance(one.down, first.down) - distance(other.down, first.down),
    )
  const circle = joining.flatMap(({ id, seat }) => {
    const at = seat ?? free.shift()?.id
    return at === undefined ? [] : [{ guest: id, seat: at }]
  })
  if (circle.length < rules.least) return state
  const where = randomBelow(state.random, spots.length)
  return {
    ...state,
    random: where.random,
    seance: {
      ...{ random: where.random, since: step, until, circle },
      ...{ next: step + rules.fuses.first, teeth: { at: spots[where.value] } },
    },
  }
}

/** The same, but if there are too few they go on trying for a while. */
export const startSeance = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const begun = beginSeance(world, state, config)
  if (begun !== state || !world.fuseBox) return begun
  const now = Math.floor(timeOf(state, config))
  return { ...state, seanceBy: now + config.troubles.seance.tries }
}

/** The state after another try, if they still do. */
const tryAgain = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.seanceBy === undefined) return state
  const { seanceBy, ...others } = state
  if (timeOf(state, config) >= seanceBy) return others
  const begun = beginSeance(world, others, config)
  return begun === others ? state : begun
}

/**
 * Who is still in it: there, or on the way, and with nothing else to see to. Who had
 * chosen another seat as it began has that.
 */
const stillIn = (
  { guests }: GameState,
  { circle }: Seance,
): Seance["circle"] => {
  const seated = circle.map(({ guest: id, seat }) => ({
    ...{ guest: id, seat: guests.find((each) => each.id === id)?.seat ?? seat },
  }))
  return seated.filter(({ guest: id, seat }) => {
    const guest = guests.find((each) => each.id === id)
    if (!guest || guest.wants || guest.abed) return false
    if (guests.some((each) => each.id !== id && each.seat === seat))
      return false
    return ["stay", "goSit", "sit"].includes(guest.plan)
  })
}

/** The guests, of whom those in the circle go to their seat and stay in it. */
const steered = (
  { guests, players }: GameState,
  { circle, until }: Seance,
): GameState["guests"] =>
  guests.map((guest) => {
    const place = circle.find((each) => each.guest === guest.id)
    if (!place) return guest
    // Not before it is over, or they would be up already by then
    const busyUntil = until + 1
    if (guest.plan === "sit")
      return guest.busyUntil === busyUntil ? guest : { ...guest, busyUntil }
    // They calm down first, or have their say.
    if (guest.plan !== "stay") return guest
    if (isUpset(guest.doing) || isInTalk(players, guest.id)) return guest
    const going = headOut(guest, "goSit")
    return going === guest ? guest : { ...going, seat: place.seat }
  })

/** How it ends for those who sit in the circle, and what the first two of them say. */
const ended = (
  state: GameState,
  { circle }: Seance,
  how: Readonly<{
    change: Partial<Guest>
    lines: readonly LineId[]
    /** For how many minutes they still sit there. */
    stays: number
    /** Who speaks first, if it matters. */
    first?: string
  }>,
  config: Config,
): GameState => {
  const { seance: _, ...over } = state
  void _
  const { step } = state
  const busyUntil = Math.floor(timeOf(state, config)) + how.stays
  const there = circle
    .map(({ guest }) => guest)
    .filter((id) => state.guests.find((each) => each.id === id)?.plan === "sit")
    .toSorted(
      (one, other) => Number(other === how.first) - Number(one === how.first),
    )
  const guests = state.guests.map((guest): Guest => {
    const turn = there.indexOf(guest.id)
    if (turn === -1) return guest
    const line = how.lines[turn] as LineId | undefined
    return {
      ...{ ...guest, ...how.change, busyUntil },
      ...(line && { says: { line, since: step } }),
    }
  })
  return { ...over, guests }
}

/** The power fails, and all who are there are frightened. */
const frightened = (
  state: GameState,
  seance: Seance,
  config: Config,
): GameState => {
  const { darkFor, staysAfter } = config.troubles.seance
  const lightsBackAt = Math.floor(timeOf(state, config)) + darkFor
  const dark = cutPower({ ...state, lightsBackAt })
  return ended(
    dark,
    seance,
    {
      change: { sawGhost: true },
      lines: ["itIsInTheRoom", "wontGoUpYet"],
      stays: staysAfter.fright,
    },
    config,
  )
}

/** The fuses after a step, which work loose, and are pushed back in by who works on them. */
const stepFuses = (
  seance: Seance,
  step: number,
  worked: readonly Work[],
  isHeld: boolean,
  { troubles }: Config,
): Seance => {
  const { fuses } = troubles.seance
  const { loose, ...tight } = seance
  if (!loose)
    return isHeld && step >= seance.next
      ? { ...seance, loose: { since: step, work: 0 } }
      : seance
  const work = workAfter(worked, LOOSE_FUSES, loose.work)
  if (work < fuses.workSteps) return { ...seance, loose: { ...loose, work } }
  const { value, random } = numberIn(fuses.every, seance.random)
  return { ...tight, random, next: step + value }
}

/** The guests, one of whom may say something, if nobody in the circle does. */
const withLine = (
  { step, guests, players }: GameState,
  { circle, since, loose }: Seance,
  { troubles: { seance } }: Config,
): GameState["guests"] => {
  const isFlicker = loose?.since === step
  const turn = (step - since) / seance.talks
  if (!isFlicker && !Number.isInteger(turn)) return guests
  const there = guests.filter(
    ({ id, plan }) =>
      plan === "sit" &&
      !isInTalk(players, id) &&
      circle.some(({ guest }) => guest === id),
  )
  if (there.length === 0) return guests
  if (!isFlicker && there.some(({ says }) => says)) return guests
  const says = {
    line: isFlicker ? "itHearsUs" : LINES[turn % LINES.length],
    since: step,
  } as const
  const speaker = there[Math.floor(turn) % there.length]
  return guests.map((guest) => (guest === speaker ? { ...guest, says } : guest))
}

/** The state at the end of a step, given what was worked on in it. */
export const stepSeance = (
  world: World,
  after: GameState,
  worked: readonly Work[],
  config: Config,
): GameState => {
  const { step } = after
  const quiet = shared(
    after.guests,
    after.guests.map((guest) => withoutSaid(guest, SEANCE_LINES, step, config)),
  )
  const state = quiet === after.guests ? after : { ...after, guests: quiet }
  if (!state.seance) return tryAgain(world, state, config)
  if (state.seance.since === step) return state
  const { fuses, staysAfter } = config.troubles.seance
  const { shownTo, ...held } = state.seance
  const circle = stillIn(state, held)
  const now: Seance = { ...held, circle }
  if (circle.length === 0) {
    const { seance: _, ...over } = state
    void _
    return over
  }
  const change = { goodSeance: true } as const
  const stays = staysAfter.well
  if (shownTo !== undefined) {
    const lines = ["areThoseMine"] as const
    return ended(state, now, { change, stays, lines, first: shownTo }, config)
  }
  if (isPowerOut(state)) return frightened(state, now, config)
  if (timeOf(state, config) >= now.until)
    return ended(
      state,
      now,
      { change, stays, lines: ["sheSaidGoodnight"] },
      config,
    )

  const isHeld = state.guests.some(
    ({ id, plan }) =>
      plan === "sit" && circle.some(({ guest }) => guest === id),
  )
  const next = stepFuses(now, step, worked, isHeld, config)
  if (next.loose && step - next.loose.since >= fuses.within)
    return frightened(state, now, config)
  const { by, at } = now.teeth
  const holder = state.players.find(({ id }) => id === by)
  const hasThem =
    holder && !holder.away && !holder.bitten && holder.inBed === undefined
  const teeth = by === undefined || hasThem ? now.teeth : { at }
  const seance = { ...next, teeth }
  const guests = shared(state.guests, steered(state, seance))
  const isFirst =
    next.loose?.since === step && next.next === now.since + fuses.first
  return {
    ...{ ...state, seance },
    guests: withLine({ ...state, guests }, seance, config),
    ...(isFirst &&
      world.fuseBox && {
        players: nearestSays(
          ...([
            state.players,
            middleOf(world.fuseBox),
            "theFuses",
            step,
          ] as const),
        ),
      }),
  }
}
