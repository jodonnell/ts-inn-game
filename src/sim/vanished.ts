import { offOf } from "./beds"
import { cartAtHome } from "./cart"
import { dayOf, timeAfter, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import type { LineId } from "./dialogue"
import { roomsInView } from "./doors"
import type { WhenBought } from "./kitchen"
import { withLinenUsed } from "./linen"
import { isBothered, isKeptByMouse } from "./mice"
import { isClosed } from "./openRooms"
import { randomBelow } from "@/src/shared/sim/random"
import { replaced, withChanged } from "./shared"
import { isInTalk } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { isStayingOn } from "./stays"
import { isStuckIn } from "./walking"
import { middleOf, roomAt, type Place, type Rect, type World } from "./world"

/*
 * On some later days a taxi comes for a guest who checks out, and nobody can find them:
 * they have fallen asleep somewhere silly. While they are there they count as out, so no
 * other rule sees them, but they mumble about where they are, which is heard through a
 * shut door. A player who looks there finds them, and they hurry to the desk. Once the
 * taxi has left they wake by themselves, mind, and stay in their room for another hour.
 */

/** Where somebody can hide, by the furniture, and what they mumble there. */
export const MUMBLES = {
  wardrobe: "snoresInWardrobe",
  bath: "snoresInBath",
  cart: "snoresInCart",
  settee: "snoresBehindSettee",
  coatstand: "snoresInCoats",
  daybed: "snoresInYourBed",
} as const satisfies Record<string, LineId>

type Hideout = keyof typeof MUMBLES

const isHideout = (kind: string): kind is Hideout =>
  Object.hasOwn(MUMBLES, kind)

export type HidingPlace = Rect &
  Readonly<{
    /** Its room, and what it is. */
    id: string
    room: string
    kind: Hideout
    /** Where one stands to look into it, and gets out of it. */
    beside: Place
  }>

/** Where somebody can stand right beside something, in the same room. */
const besideOf = (
  world: World,
  room: string,
  { x, y, width, height }: Rect,
  config: Config,
): Place | undefined => {
  const off = offOf(config)
  const [middleX, middleY] = [
    x + Math.round(width / 2),
    y + Math.round(height / 2),
  ]
  // Clear of a wall that comes right up to it, on either side
  const spots = [0, 1, -1].flatMap((aside) => [
    { x: middleX + aside, y: y + height + off },
    { x: x + width + off, y: middleY + aside },
    { x: x - off, y: middleY + aside },
    { x: middleX + aside, y: y - off },
  ])
  return spots.find(
    (place) =>
      world.rooms[room].floors.some(
        (floor) =>
          place.x > floor.x &&
          place.x < floor.x + floor.width &&
          place.y > floor.y &&
          place.y < floor.y + floor.height,
      ) && !isStuckIn(world, {}, place, config),
  )
}

/** The luggage cart, where it is at home, if that is this room: it can be pushed about. */
const cartIn = (world: World, room: string) =>
  world.cart && roomAt(world, middleOf(world.cart)) === room
    ? [{ ...world.cart, kind: "cart" as const }]
    : []

/** Every place of the inn that somebody can hide in, the cart as long as it is at home. */
export const hidingPlaces = (
  world: World,
  config: Config = CONFIG,
): readonly HidingPlace[] =>
  Object.entries(world.rooms).flatMap(([room, { furniture }]) =>
    [...furniture, ...cartIn(world, room)].flatMap((thing) => {
      const { kind, x, y, width, height } = thing
      if (!isHideout(kind)) return []
      const area = { x, y, width, height }
      const beside = besideOf(world, room, area, config)
      return beside
        ? [{ ...area, id: `${room}/${kind}`, room, kind, beside }]
        : []
    }),
  )

/** The guest room that a room belongs to: itself, or the one whose bathroom it is. */
const suiteOf = ({ guestRooms }: World, room: string): string | undefined =>
  Object.keys(guestRooms).find(
    (each) => each === room || `${each}-bathroom` === room,
  )

type Rooms = Pick<GameState, "guests" | "closedRooms" | "cart"> & WhenBought

/** Whether the cart stands where it is at home. */
const isCartAtHome = (world: World, { cart }: Pick<GameState, "cart">) => {
  const home = cartAtHome(world, CONFIG)
  return (
    cart?.kind === "floor" &&
    home?.kind === "floor" &&
    cart.x === home.x &&
    cart.y === home.y
  )
}

/**
 * Where one guest can be: not in a closed room, nor in one that others have, nor in the
 * cart while it is elsewhere.
 */
export const hidingPlacesFor = (
  world: World,
  state: Rooms,
  { id }: Pick<Guest, "id">,
): readonly HidingPlace[] =>
  hidingPlaces(world).filter(({ room, kind }) => {
    if (kind === "cart" && !isCartAtHome(world, state)) return false
    const suite = suiteOf(world, room)
    if (suite === undefined) return true
    const isTaken = state.guests.some(
      (guest) => guest.id !== id && guest.room === suite,
    )
    return !isTaken && !isClosed(world, state, suite, CONFIG)
  })

/** The guest whom everybody looks for, if there is one. */
export const missingIn = ({
  guests,
}: Pick<GameState, "guests">): Guest | undefined =>
  guests.find(({ hides }) => hides !== undefined)

export const isSearchedFor = (state: Pick<GameState, "guests">): boolean =>
  missingIn(state) !== undefined

/** What a tap beside a hiding place does while somebody is missing: it looks there. */
export type SearchTap = Readonly<{ kind: "search"; at: string }>

/** The places in a room that nobody has looked into yet, while a guest is missing. */
export const toSearchIn = (
  world: World,
  state: Rooms,
  here: string,
): (HidingPlace & Readonly<{ tap: SearchTap }>)[] => {
  const guest = missingIn(state)
  if (!guest) return []
  return hidingPlacesFor(world, state, guest)
    .filter(({ room, id }) => {
      const { at, searched = [] } = guest.hides!
      return room === here && (id === at || !searched.includes(id))
    })
    .map((each) => ({ ...each, tap: { kind: "search", at: each.id } }))
}

/** A player who looks there, from the step after this one on. */
export const saysWhoIsThere = (
  player: Player,
  state: Pick<GameState, "guests" | "step">,
  { at }: SearchTap,
): Player => ({
  ...player,
  said: {
    choice: missingIn(state)?.hides?.at === at ? "thereYouAre" : "nobodyHere",
    since: state.step + 1,
  },
})

type Searched = Pick<GameState, "guests" | "fixtures" | "litter" | "laundry">

/**
 * The state once a player has looked into a place: the guest gets up and goes to check
 * out, or it is known that they aren't there. It changes nothing if somebody else has
 * found them in the same step.
 */
export const search = <T extends Searched>(
  world: World,
  state: T,
  { at }: SearchTap,
  since: number,
): T => {
  const guest = missingIn(state)
  if (!guest?.hides) return state
  const { hides, ...found } = guest
  if (hides.at !== at) {
    const { searched = [] } = hides
    if (searched.includes(at)) return state
    return {
      ...state,
      guests: withChanged(state.guests, guest.id, (each) => ({
        ...each,
        hides: { ...hides, searched: [...searched, at] },
      })),
    }
  }
  const guests = replaced(state.guests, guest, {
    ...{ ...found, plan: "bringKey", unanswered: 0 },
    says: { line: "taxiNow", since },
  })
  // As with all others who go down to check out
  return withLinenUsed(world, { ...state, guests }, guest.room!)
}

/** Whether somebody can vanish now: alone in their room, and nothing else is up with them. */
const canVanish = (state: GameState, guest: Guest, today: number): boolean => {
  const { id, room, plan, checksOut, wants, bitten, wontLeave } = guest
  if (plan !== "stay" || room === null || checksOut !== today) return false
  if (wants || bitten || wontLeave || isBothered(guest.doing)) return false
  if (isKeptByMouse(state.mice, guest) || isInTalk(state.players, id))
    return false
  if (state.phone.rings?.by === id) return false
  return !state.guests.some(
    (each) => each.id !== id && each.room === room && isStayingOn(each),
  )
}

/** The rooms that players see into. */
const roomsSeen = (
  world: World,
  { players, doors }: Pick<GameState, "players" | "doors">,
): ReadonlySet<string> =>
  new Set(
    players
      .filter(({ away }) => !away)
      .flatMap(({ place }) => roomsInView(world, doors, roomAt(world, place))),
  )

/** The guest once they sleep in a hiding place, with nothing left of what they did, nor of a hangover. */
const gone = (
  guest: Guest,
  { id, beside }: HidingPlace,
  until: number,
): Guest => {
  const { doing: _a, busyUntil: _b, abed: _c, alarm: _d, ...up } = guest
  const { checkOutAt: _e, says: _f, seat: _g, through: _h, ...rest } = up
  // Nobody asks for their luggage to be brought down any more.
  const { cup: _i, hungover: _j, asksDown: _k, ...others } = rest
  const { luggageDown: _l, ...hidden } = others
  void [_a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l]
  return { ...hidden, plan: "out", place: beside, hides: { at: id, until } }
}

/** A taxi has come, and from now on somebody who checks out may vanish. */
export const callTaxi = (state: GameState, config: Config): GameState => ({
  ...state,
  troubles: { ...state.troubles, taxiAt: Math.floor(timeOf(state, config)) },
})

/** The state with somebody vanished, or as it was if nobody can just now. */
const vanish = (
  world: World,
  state: GameState,
  now: number,
  config: Config,
): GameState => {
  const { waits } = config.vanished
  const seen = roomsSeen(world, state)
  const today = dayOf(now, config)
  const guest = state.guests.find(
    (each) =>
      canVanish(state, each, today) && !seen.has(roomAt(world, each.place)),
  )
  if (!guest) return state
  const places = hidingPlacesFor(world, state, guest).filter(
    ({ room }) => !seen.has(room),
  )
  if (places.length === 0) return state
  const { taxiAt: _, ...troubles } = state.troubles
  void _
  const drawn = randomBelow(state.random, places.length)
  const hidden = gone(guest, places[drawn.value], Math.floor(now) + waits)
  return {
    ...state,
    guests: replaced(state.guests, guest, hidden),
    ...{ troubles, random: drawn.random },
  }
}

/** They wake by themselves, as their taxi has left, and go back up for a while. */
const missesTaxi = (
  { hides: _, ...guest }: Guest,
  step: number,
  now: number,
  config: Config,
): Guest => {
  void _
  return {
    ...{ ...guest, plan: "goUp", doing: "toBed", missedTaxi: true },
    checkOutAt: Math.floor(now) + config.vanished.staysOn,
    says: { line: "taxiGone", since: step },
  }
}

/** They mumble in their sleep, as often as the config says. */
const mumbles = (
  guest: Guest,
  { at }: NonNullable<Guest["hides"]>,
  step: number,
  config: Config,
): Guest => {
  const { mumblesEvery } = config.vanished
  if (guest.says && step < guest.says.since + mumblesEvery) return guest
  const kind = at.split("/")[1]
  if (!isHideout(kind)) return guest
  return { ...guest, says: { line: MUMBLES[kind], since: step } }
}

/** The guests by the end of a step, one of whom may vanish, mumble on or miss their taxi. */
export const stepVanished = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "guests" | "troubles" | "random"> => {
  const { guests, troubles, random } = state
  const now = timeAfter(state, config)
  const step = state.step + 1
  const missing = missingIn(state)
  if (missing?.hides) {
    const next =
      now >= missing.hides.until
        ? missesTaxi(missing, step, now, config)
        : mumbles(missing, missing.hides, step, config)
    return {
      guests: next === missing ? guests : replaced(guests, missing, next),
      ...{ troubles, random },
    }
  }
  const { taxiAt, ...others } = troubles
  if (taxiAt === undefined || now < taxiAt) return { guests, troubles, random }
  if (now >= taxiAt + config.vanished.atLatest)
    return { guests, troubles: others, random }
  const vanished = vanish(world, state, now, config)
  return {
    ...{ guests: vanished.guests, troubles: vanished.troubles },
    random: vanished.random,
  }
}
