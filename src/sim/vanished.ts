import { offOf } from "./beds"
import { dayOf, timeAfter } from "./clock"
import { CONFIG, type Config } from "./config"
import type { LineId } from "./dialogue"
import { roomsInView } from "./doors"
import { withLinenUsed } from "./linen"
import { isBothered, isKeptByMouse } from "./mice"
import { isClosed } from "./openRooms"
import { randomBelow } from "./random"
import { replaced, withChanged } from "./shared"
import { isInTalk } from "./standing"
import type { GameState, Guest, Player } from "./state"
import { isStayingOn } from "./stays"
import { isStuckIn } from "./walking"
import { roomAt, type Place, type Rect, type World } from "./world"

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
  return [
    { x: middleX, y: y + height + off },
    { x: x + width + off, y: middleY },
    { x: x - off, y: middleY },
    { x: middleX, y: y - off },
  ].find(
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

/** Every place of the inn that somebody can hide in. */
export const hidingPlaces = (
  world: World,
  config: Config = CONFIG,
): readonly HidingPlace[] =>
  Object.entries(world.rooms).flatMap(([room, { furniture }]) =>
    furniture.flatMap(({ kind, x, y, width, height }) => {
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

type Rooms = Pick<GameState, "guests" | "closedRooms">

/** Where one guest can be: not in a closed room, nor in one that others have. */
export const hidingPlacesFor = (
  world: World,
  state: Rooms,
  { id }: Pick<Guest, "id">,
): readonly HidingPlace[] =>
  hidingPlaces(world).filter(({ room }) => {
    const suite = suiteOf(world, room)
    if (suite === undefined) return true
    const isTaken = state.guests.some(
      (guest) => guest.id !== id && guest.room === suite,
    )
    return !isTaken && !isClosed(world, state, suite)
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
  const { id, room, plan, checksOut, wants, hungover, bitten } = guest
  if (plan !== "stay" || room === null || checksOut !== today) return false
  if (wants || hungover || bitten || isBothered(guest.doing)) return false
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

/** The guest once they sleep in a hiding place, with nothing left of what they did. */
const gone = (
  guest: Guest,
  { id, beside }: HidingPlace,
  until: number,
): Guest => {
  const { doing: _, busyUntil: __, abed: ___, alarm: ____, ...left } = guest
  const { checkOutAt: _____, says: ______, seat: _______, ...rest } = left
  const { through: ________, cup: _________, ...hidden } = rest
  void [_, __, ___, ____, _____, ______, _______, ________, _________]
  return { ...hidden, plan: "out", place: beside, hides: { at: id, until } }
}

/** The state with somebody vanished, or as it was if nobody can just now. */
const vanish = (
  world: World,
  state: GameState,
  now: number,
  config: Config,
): GameState => {
  const { waits } = config.troubles.vanished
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
  const drawn = randomBelow(troubles.random, places.length)
  const hidden = gone(guest, places[drawn.value], Math.floor(now) + waits)
  return {
    ...state,
    guests: replaced(state.guests, guest, hidden),
    troubles: { ...troubles, random: drawn.random },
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
    checkOutAt: Math.floor(now) + config.troubles.vanished.staysOn,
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
  const { mumblesEvery } = config.troubles.vanished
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
): Pick<GameState, "guests" | "troubles"> => {
  const { guests, troubles } = state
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
      troubles,
    }
  }
  const { taxiAt, ...others } = troubles
  if (taxiAt === undefined || now < taxiAt) return { guests, troubles }
  if (now >= taxiAt + config.troubles.vanished.atLatest)
    return { guests, troubles: others }
  const vanished = vanish(world, state, now, config)
  return { guests: vanished.guests, troubles: vanished.troubles }
}
