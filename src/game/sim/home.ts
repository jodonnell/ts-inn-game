import { isOfAir } from "@/src/sim/badAir"
import { isAsleep } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { seatWith, takenSeats, type Seat, type Seated } from "@/src/sim/seats"
import type { Guest } from "@/src/sim/state"
import type { WholeState } from "./state"
import { walkToGoal } from "@/src/sim/strolling"
import { AS_GUEST } from "@/src/sim/townSeen"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { BAKER, hearing } from "./acts"
import { lineOf } from "@/src/outside/town/sim/lines"
import { BREAD } from "@/src/outside/town/sim/gives"
import { bakesAt, lobbySeats } from "./places"
import { innHas, takenOut } from "./storeroom"
import { heldIn } from "./held"
import { withEvents } from "./events/now"
import { FEVER } from "./events/numbers"
import { walkersOf } from "./events/people"
import type { Housemate, Town } from "./state"

/*
 * What has come of the nights at the inn by day: the guest who gets well, the baker with
 * a day of their own, and the bread.
 */

/** Look of the baker, counted from 1 as all are: see lodgers.ts in src/render. */
export const BAKER_LOOK = 17

/* ---- Who is hurt, and who can't sleep ---- */

/** So far off that nothing else comes of it. */
const LONG = 1200

/**
 * What the guest of the first morning tells whoever has just checked them out. To nobody else,
 * nor once they are gone.
 */
export const stepLeaver = (
  before: WholeState,
  after: WholeState,
  town: Town,
): Town => {
  const { leaver, ...rest } = town
  if (leaver === undefined) return town
  const planIn = ({ guests }: WholeState) =>
    guests.find(({ id }) => id === leaver)?.plan
  const plan = planIn(after)
  if (plan === undefined) return rest
  if (planIn(before) !== "checkOut" || plan !== "leave") return town
  const by = before.players.find(({ talk }) => talk?.guest === leaver)
  if (!by) return rest
  const line = "leaverTells"
  return {
    ...hearing(rest, lineOf(line).hears),
    talks: { ...rest.talks, [by.id]: { who: leaver, line, page: 0 } },
  }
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
 * Somebody as they were, but for a hot dinner that they have forgotten by now, and what the
 * air does to them, or has them say.
 */
const asTheyAre = (was: Guest, now: Guest): Guest => {
  const isFed = was.dined === undefined || now.dined !== undefined
  const isSaid = isOfAir(was) || isOfAir(now)
  const isSame = was.dizzy === now.dizzy && was.badAir === now.badAir
  if (isFed && isSame && !isSaid) return was
  const { dined, dizzy: _, badAir: __, says: before, ...rest } = was
  void [_, __]
  const says = isSaid ? now.says : before
  return {
    ...rest,
    ...(says && { says }),
    ...(isFed && dined !== undefined && { dined }),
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

/** The seat of the baker, as nobody else is to sit down there. */
export const keptSeatsOf = (
  town: Town | undefined,
  guests: WholeState["guests"] = [],
): Pick<Seated, "keptSeats"> => {
  if (!town) return {}
  const held = heldIn(town)
  const seats = [
    town.baker?.seat,
    ...guests.map(({ id, seat }) => (held.includes(id) ? seat : undefined)),
  ].filter((seat) => seat !== undefined)
  return seats.length === 0 ? {} : { keptSeats: seats }
}

/** A free seat in the lobby, by chance. */
const freeSeat = (
  world: World,
  state: WholeState,
  what: string,
): Seat | null => {
  const taken = takenSeats({ ...state, ...keptSeatsOf(state.town) })
  const free = lobbySeats(world).filter(({ id }) => !taken.has(id))
  const day = Math.floor(state.step / 18000)
  return free.length > 0
    ? free[chance(state.town?.seed ?? 0, what, day, free.length)]
    : null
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
export const released = (guest: Guest, now: number, config: Config): Guest => ({
  ...{ ...guest, checksOut: dayOf(now, config) + 1 },
  busyUntil: Math.floor(now) + 30,
  tired: { ...guest.tired, at: Math.floor(now), level: 0, isFalling: false },
  restless: { ...guest.restless, at: Math.floor(now), level: 0 },
})

/* ---- The baker ---- */

/** Where they are from when on, in minutes after midnight. Without a kitchen they only sit. */
const ROUTINE: readonly Readonly<{ from: number; at: "work" | "seat" }>[] = [
  { from: 0, at: "work" },
  { from: 10 * 60 + 30, at: "seat" },
  { from: 12 * 60, at: "work" },
  { from: 16 * 60, at: "seat" },
  { from: 17 * 60 + 45, at: "work" },
  { from: 19 * 60 + 15, at: "seat" },
  { from: 23 * 60, at: "work" },
]

const without = ({ seat: _, ...rest }: Housemate): Housemate => {
  void _
  return rest
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state with the baker a step further through their day. By night they are where they are to be at once. */
export const stepBakersDay = (
  world: World,
  state: WholeState,
  town: Town,
  isFast: boolean,
  config: Config,
): WholeState => {
  const { baker } = town
  if (!baker) return { ...state, town }
  const minute = minutesIntoDay(timeOf(state, config), config) % 1440
  const canWork = isKitchenOpen(state, config)
  const { at } = canWork
    ? (ROUTINE.findLast(({ from }) => minute >= from) ?? ROUTINE[0])
    : { at: "seat" as const }
  const work = bakesAt(world, config)
  if (!work) return { ...state, town }
  const seat = seatWith(world, baker.seat)
  const next = (more: Housemate, doors = state.doors): WholeState => ({
    ...state,
    doors,
    town: { ...town, baker: more },
  })
  if (isFast && canWork) return next({ since: baker.since, place: work })
  const isDown = seat && isAt(baker.place, seat.down)
  if (at === "seat" && isDown) return { ...state, town }
  if (at === "work" && seat)
    return next({
      ...without(baker),
      ...(isDown && { place: seat.beside }),
    })
  if (at === "seat" && !seat) {
    const free = freeSeat(world, state, `baker ${ROUTINE.length} ${minute}`)
    if (free) return next({ ...baker, seat: free.id })
  }
  const goal = at === "seat" && seat ? seat.beside : work
  if (isAt(baker.place, goal) && !baker.through)
    return at === "seat" && seat
      ? next({ ...baker, place: seat.down })
      : { ...state, town }
  const { through: _, ...standing } = baker
  void _
  const { place, through, doors } = walkToGoal(
    ...([world, state, baker, goal, config] as const),
  )
  return next({ ...standing, place, ...(through && { through }) }, doors)
}

/** The baker as a guest, as they are drawn. */
const asGuest = (world: World, { place, through, seat }: Housemate): Guest => {
  const has = seatWith(world, seat)
  const isDown = has !== undefined && isAt(place, has.down)
  return {
    ...{ ...AS_GUEST, id: BAKER, room: null, look: BAKER_LOOK, place },
    plan: "leave",
    tired: { ...AS_GUEST.tired, isFalling: false },
    ...(through && { through }),
    ...(isDown && { plan: "sit", doing: "sitting", seat: has.id }),
  }
}

const known = new WeakMap<Town, Readonly<{ of: WholeState; is: WholeState }>>()

/** A state with the baker among the guests, and whom the day brought, as they are drawn. */
export const withHousemates = (world: World, state: WholeState): WholeState => {
  const { town } = state
  if (!town?.baker && !town?.events) return state
  const more = [
    ...(town.baker ? [asGuest(world, town.baker)] : []),
    ...walkersOf(town.events),
  ].filter(({ id }) => state.guests.every((guest) => guest.id !== id))
  if (more.length === 0) return state
  const before = known.get(town)
  if (before?.of === state) return before.is
  const is = {
    ...state,
    guests: [...state.guests, ...more],
  }
  known.set(town, { of: state, is })
  return is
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
  if (!town.baker || !isKitchenOpen(state, config)) return town
  const now = timeOf(state, config)
  const [day, minute] = [dayOf(now, config), minutesIntoDay(now, config)]
  const { bread, baker } = town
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
        ...{ day, loaves: canBake ? BREAD.loaves : 0, wanted: [], had: [] },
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
