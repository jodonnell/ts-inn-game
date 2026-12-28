import { isOfAir } from "@/src/sim/badAir"
import { isAsleep } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Seat } from "@/src/sim/seats"
import { canBeOnPhone, isOnPhone } from "@/src/sim/phone"
import type { Guest, Player } from "@/src/sim/state"
import { withoutTalk } from "@/src/sim/talking"
import type { WholeState } from "./state"
import { findRoom, type World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { hearing } from "./acts"
import { lineOf, type LineId } from "@/src/outside/town/sim/lines"
import { RESCUED } from "@/src/outside/town/sim/place"
import { freeSeat, isAtIt } from "./residents"
import { innHas, takenOut } from "./storeroom"
import { loavesFor } from "./stories/keepsakes"
import { heldIn } from "./held"
import { withEvents } from "./events/now"
import { FEVER } from "./events/numbers"
import type { Town } from "./state"

/*
 * What has come of the nights at the inn by day: the guest who gets well, and
 * the bread. Those who were brought home are in residents.ts.
 */

/* ---- Who was ill, and who can't sleep ---- */

/** So far off that nothing else comes of it. */
const LONG = 1200

/** Whether nobody has told yet of the first who is shut in out there, who still is. */
const isUntold = ({ teller, heard, residents }: Town) => {
  const [first] = RESCUED
  return teller === undefined && !heard.includes(first) && !residents[first]
}

/**
 * What the guest of the first morning tells whoever has just checked them out. To nobody else,
 * nor once they are gone. The next one who is checked out tells of who is shut in out there.
 */
export const stepLeaver = (
  before: WholeState,
  after: WholeState,
  town: Town,
): Town => {
  const { leaver, ...rest } = town
  if (leaver === undefined)
    return isUntold(town) ? told(before, after, town) : town
  const planIn = ({ guests }: WholeState) =>
    guests.find(({ id }) => id === leaver)?.plan
  const plan = planIn(after)
  if (plan === undefined) return rest
  if (planIn(before) !== "checkOut" || plan !== "leave") return town
  const by = before.players.find(({ talk }) => talk?.guest === leaver)
  if (!by) return rest
  return telling(rest, by.id, leaver, "leaverTells")
}

const telling = (town: Town, to: string, who: string, line: LineId): Town => ({
  ...hearing(town, lineOf(line).hears),
  talks: { ...town.talks, [to]: { who, line, page: 0 } },
})

/** With who is shut in out there told of by whoever a player has just checked out. */
const told = (before: WholeState, after: WholeState, town: Town): Town => {
  const planIn = ({ guests }: WholeState, who: string) =>
    guests.find(({ id }) => id === who)?.plan
  for (const { id, talk } of before.players) {
    const who = talk?.guest
    if (!who || planIn(before, who) !== "checkOut") continue
    if (planIn(after, who) === "leave")
      return telling(town, id, who, "tellerTells")
  }
  return town
}

/** The room with what the inn has of food and water. */
const larderIn = ({ rooms }: World) =>
  Object.keys(rooms).find((room) =>
    rooms[room].furniture.some(({ kind }) => kind === "larder"),
  )

/** Once somebody has been where the food and the water are, they know. */
export const stepLook = (
  world: World,
  { players }: WholeState,
  town: Town,
): Town => {
  if (!town.unseen) return town
  const room = larderIn(world)
  if (!players.some(({ place }) => findRoom(world, place) === room)) return town
  const { unseen: _, ...rest } = town
  void _
  return rest
}

/** Somebody in a seat of the lobby, who stays there. */
export const seated = (guest: Guest, seat: Seat, now: number): Guest => ({
  ...{ ...guest, plan: "sit", doing: "sitting", seat: seat.id },
  ...{ place: seat.down, busyUntil: Math.floor(now) + LONG },
})

/**
 * Somebody as they were, but for a dinner or a feast that they have forgotten by now, their door once
 * it isn't left open any more, what is done about what they called for, and what the air does to
 * them, or has them say.
 */
const asTheyAre = (was: Guest, now: Guest): Guest => {
  const isFed = was.dined === undefined || now.dined !== undefined
  const isFull = was.feasted === undefined || now.feasted !== undefined
  const isLeft = was.doorLeft === undefined || now.doorLeft !== undefined
  const isWaiting = was.wants === undefined || was.wants === now.wants
  const isSaid = isOfAir(was) || isOfAir(now)
  const isSame = was.dizzy === now.dizzy && was.badAir === now.badAir
  if (isFed && isFull && isLeft && isWaiting && isSame && !isSaid) return was
  const {
    dined,
    hadSoup,
    feasted,
    doorLeft,
    wants,
    dizzy: _,
    badAir: __,
    says: before,
    ...rest
  } = was
  const still = isWaiting ? wants : now.wants
  void [_, __]
  const says = isSaid ? now.says : before
  return {
    ...rest,
    ...(says && { says }),
    ...(still && { wants: still }),
    ...(isFed && dined !== undefined && { dined }),
    ...(isFed && hadSoup && { hadSoup }),
    ...(isFull && feasted !== undefined && { feasted }),
    ...(isLeft && doorLeft !== undefined && { doorLeft }),
    ...(now.dizzy && { dizzy: true }),
    ...(now.badAir && { badAir: true }),
  }
}

/** The guests with those as they were who are held, whatever the rules had them do. */
export const withHeld = (
  before: WholeState["guests"],
  guests: WholeState["guests"],
  town: Town,
): WholeState["guests"] => {
  const held = heldIn(town)
  // Who makes up rooms does nothing else meanwhile: see barter.ts.
  const pinned = before.filter(({ id, works }) => works || held.includes(id))
  const isSame = pinned.every((each) => guests.includes(each))
  if (isSame) return guests
  const missing = pinned.filter(
    ({ id }) => !guests.some((guest) => guest.id === id),
  )
  return [
    ...guests.map((guest) => {
      const was = pinned.find(({ id }) => id === guest.id)
      return was ? asTheyAre(was, guest) : guest
    }),
    ...missing,
  ]
}

/** Without calls by who is held: they can't come to the phone. */
export const withoutTheirCalls = (
  state: WholeState,
  town: Town,
): WholeState => {
  const held = heldIn(town)
  const { calls, rings, ...phone } = state.phone
  const kept = calls.filter(({ by }) => !by || !held.includes(by))
  const isTheirs = rings !== undefined && held.includes(rings.by)
  if (kept.length === calls.length && !isTheirs) return state
  return {
    ...state,
    phone: {
      ...{ ...phone, calls: kept },
      ...(rings && !isTheirs && { rings }),
    },
  }
}

/** The state with the phone hung up for whoever the town has just had do something else. */
export const hungUp = (state: WholeState): WholeState => {
  const { phone, players, guests } = state
  const { rings, ...quiet } = phone
  const isCutOff = (id: string) =>
    guests.some((guest) => guest.id === id && !canBeOnPhone(guest))
  const isLeft = ({ talk }: Player) =>
    talk !== undefined && isOnPhone({ talk }) && isCutOff(talk.guest)
  const isRinging = rings !== undefined && isCutOff(rings.by)
  if (!isRinging && !players.some(isLeft)) return state
  return {
    ...{ ...state, phone: isRinging ? quiet : phone },
    players: players.map((each) => (isLeft(each) ? withoutTalk(each) : each)),
  }
}

/** The guest who was ill, a bit better each day, and up in the lobby in the end: see events/fever.ts. */
export const stepPatient = (
  world: World,
  state: WholeState,
  town: Town,
  config: Config,
): WholeState => {
  const { fever } = town.events ?? {}
  const now = timeOf(state, config)
  if (fever?.given === undefined || fever.isUp) return { ...state, town }
  const days = dayOf(now, config) - fever.given
  const isDay = minutesIntoDay(now, config) >= FEVER.betterAt
  if (days < 1 || !isDay) return { ...state, town }
  const guests = (change: (guest: Guest) => Guest) =>
    state.guests.map((each) => {
      if (each.id !== fever.who) return each
      const { ill: _, ...better } = change(each)
      void _
      return better
    })
  if (days >= FEVER.days) {
    const seat = freeSeat(world, state, "patient")
    if (!seat) return { ...state, town }
    const up = { ...state, guests: guests((each) => seated(each, seat, now)) }
    return withEvents({ ...up, town }, { fever: { ...fever, isUp: true } })
  }
  const { room, doing } = state.guests.find(({ id }) => id === fever.who) ?? {}
  const chair =
    room &&
    world.rooms[room].furniture.find(({ kind }) => kind === "desk-chair")
  if (!chair || doing === "working") return { ...state, town }
  const place = {
    x: Math.round(chair.x + chair.width / 2),
    y: Math.round(chair.y + chair.height / 2),
  }
  return {
    ...state,
    town,
    guests: guests((guest) => ({ ...guest, place, doing: "working" })),
  }
}

/** A guest who is as all others from now on, and leaves the next day. */
export const released = (
  // What they had set out to do on the day that was to be their last is off.
  { alarm: _, checkOutAt: __, ...guest }: Guest,
  now: number,
  config: Config,
): Guest => {
  void [_, __]
  return {
    ...{ ...guest, checksOut: dayOf(now, config) + 1 },
    busyUntil: Math.floor(now) + 30,
    tired: { ...guest.tired, at: Math.floor(now), level: 0, isFalling: false },
    restless: { ...guest.restless, at: Math.floor(now), level: 0 },
  }
}

/* ---- The bread ---- */

/** From when on there is some, and until when somebody would like any, in minutes after midnight. */
const BAKED = 6 * 60 + 15
const LATEST = 18 * 60
/** Every so many steps somebody may think of it, so many at once at most, */
// 20 seconds
const THINKS = 400
const AT_ONCE = 2
/** and each waits for so many. */
const WAITS = 2400

/** Whether somebody is where bread can be brought to them, and awake. */
const canHave = ({ plan, doing, room }: Guest): boolean =>
  !isAsleep({ doing }) &&
  room !== null &&
  (plan === "sit" || (plan === "stay" && doing !== undefined))

/** What there is of bread, and who would like some. */
export const stepBread = (
  state: WholeState,
  town: Town,
  config: Config,
): Town => {
  const { baker } = town.residents
  if (!baker || !isAtIt(state, "baker", config)) return town
  const now = timeOf(state, config)
  const [day, minute] = [dayOf(now, config), minutesIntoDay(now, config)]
  const { bread } = town
  // Flour may come in later on a day that began without any.
  const isIdle =
    bread?.day === day &&
    bread.loaves + town.carries.length + bread.had.length === 0 &&
    minute < LATEST &&
    innHas(town, "flour") > 0
  if (bread?.day !== day || isIdle) {
    if (day < baker.since || minute < BAKED || minute >= LATEST) return town
    // They have brought what they had with them.
    const isFirst = bread === undefined
    const canBake = isFirst || innHas(town, "flour") > 0
    const hasCoffee = canBake && innHas(town, "coffee") > 0
    const floured = (canBake && !isFirst && takenOut(town, "flour")) || town
    const used = (hasCoffee && takenOut(floured, "coffee")) || floured
    return {
      ...used,
      bread: {
        ...{ day, loaves: canBake ? loavesFor(town) : 0, wanted: [], had: [] },
        ...(hasCoffee && { coffee: true as const }),
      },
    }
  }
  const left = bread.loaves + town.carries.length
  // As coffee may, which goes with what is left of the bread.
  const brewed =
    left > 0 && !bread.coffee && minute < LATEST && takenOut(town, "coffee")
  if (brewed) return { ...brewed, bread: { ...bread, coffee: true } }
  const isThere = (id: string) => {
    const guest = state.guests.find((each) => each.id === id)
    return guest !== undefined && canHave(guest)
  }
  const waiting = bread.wanted.filter(
    ({ guest, since }) => isThere(guest) && state.step - since < WAITS,
  )
  const gone = bread.wanted.filter((each) => !waiting.includes(each))
  const next =
    gone.length === 0
      ? bread
      : {
          ...bread,
          wanted: waiting,
          had: [...new Set([...bread.had, ...gone.map(({ guest }) => guest)])],
        }
  const thinks = state.step % THINKS === 0 && minute < LATEST
  if (!thinks || waiting.length >= Math.min(AT_ONCE, left))
    return next === bread ? town : { ...town, bread: next }
  const hungry = state.guests.filter(
    (guest) =>
      canHave(guest) &&
      !heldIn(town).includes(guest.id) &&
      !next.had.includes(guest.id) &&
      !waiting.some((each) => each.guest === guest.id),
  )
  if (hungry.length === 0) return { ...town, bread: next }
  const { id } = hungry[chance(town.seed, "hungry", state.step, hungry.length)]
  return {
    ...town,
    bread: {
      ...next,
      wanted: [...waiting, { guest: id, since: state.step }],
    },
  }
}
