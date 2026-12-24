import { isOffFeet } from "./beds"
import { hallwayDoorOf, hallwayFlungAt, isFreeOf, passesAt } from "./children"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { endingAt } from "./ending"
import { isOut } from "./outings"
import type { GameState, Guest } from "./state"
import { isSaidBy } from "./talking"
import { leadsThrough, widerBy } from "./ways"
import { findRoom, roomAt, type Place, type World } from "./world"

/*
 * How everybody takes it that children pour into the inn: see children.ts. It is only a
 * picture too, and follows from the step: guests are held up by the rules meanwhile, and
 * are where they were once it is over. So nothing of it is ever in the state of the game,
 * and nobody minds it later.
 */

/** What guests cry who are in the way, one after the other. */
export const CRIES = [
  ...(["whatThe", "whoseAreThese", "askedForQuiet", "thereAreMore"] as const),
] as const satisfies readonly LineId[]

/** What guests say who look out of their rooms, one after the other. */
export const LOOKS_AT_THEM = [
  ...(["looksOut", "looksOutToo", "looksOutLast"] as const),
] as const satisfies readonly LineId[]

/** How many seconds it takes people to see what comes. */
const NOTICES = 0.3
/** Guests back away so fast, in tiles a second, but take so long at least. */
const BACKS = { speed: 5, least: 0.25 }
/** They look for something to back against so far around them, in tiles, */
const LOOKS = { far: 5, every: 0.4 }
/** which is as near as this, and not as near as this to a door. */
const AGAINST = 0.45
const OFF_DOORS = 0.6
/** The first cry comes so many seconds after they see it, and the next so much later. */
const CRIES_AFTER = 0.35
const CRIES_EVERY = 3.3
/** So many take turns with that, so that no two cry the same at once. */
const TURNS = 3
/** From how long before the first child runs past until when they look out, in seconds, */
const LOOKS_OUT = { from: -0.7, until: 0.9 }
/** with this said by then. They are at their door for so long around it. */
const SAYS_AFTER = 0.25
const AT_DOOR = 1

/** Where somebody backs away to from here, against a wall or a piece of furniture. */
const refugeFrom = (world: World, from: Place, config: Config): Place => {
  const { unitsPerTile, playerHalfSize } = config
  const { walls, furniture, fixtures, doors } = world.rooms[roomAt(world, from)]
  const things = [...walls, ...furniture, ...fixtures].map((thing) =>
    widerBy(playerHalfSize, thing),
  )
  const ways = doors.map((door) => widerBy(OFF_DOORS * unitsPerTile, door))
  const isIn = (place: Place, areas: typeof ways) =>
    areas.some(
      ({ x, y, width, height }) =>
        place.x > x &&
        place.x < x + width &&
        place.y > y &&
        place.y < y + height,
    )
  const isGood = (place: Place) =>
    isFreeOf(world, place, config) &&
    !isIn(place, ways) &&
    [
      ...[-1, 1].map((by) => ({ ...place, x: place.x + by * near })),
      ...[-1, 1].map((by) => ({ ...place, y: place.y + by * near })),
    ].some((beside) => !isFreeOf(world, beside, config)) &&
    !things.some((thing) => leadsThrough(from, place, thing))
  const near = AGAINST * unitsPerTile
  if (isGood(from)) return from
  const count = Math.floor(LOOKS.far / LOOKS.every)
  let best: Readonly<{ place: Place; far: number }> | null = null
  for (let right = -count; right <= count; right += 1) {
    for (let down = -count; down <= count; down += 1) {
      const far = right * right + down * down
      if (best && far >= best.far) continue
      const place = {
        x: from.x + Math.round(right * LOOKS.every * unitsPerTile),
        y: from.y + Math.round(down * LOOKS.every * unitsPerTile),
      }
      if (isGood(place)) best = { place, far }
    }
  }
  return best?.place ?? from
}

/** Whether a place is where the children run by the end, or outside the front door. */
const isInTheWay = (world: World, place: Place) => {
  const room = findRoom(world, place)
  return (
    room !== undefined &&
    world.rooms[room].floors.some(({ kind }) =>
      ["lobby", "hallway", "street"].includes(kind),
    )
  )
}

/** After how many seconds somebody there sees the children. */
const noticesAt = (world: World, place: Place, config: Config) => {
  const door = hallwayDoorOf(world)
  const isBehind = door && findRoom(world, place) === door.to.room
  return (isBehind ? hallwayFlungAt(world, config) : 0) + NOTICES
}

/** The door from a guest room to the hallway. */
const doorOut = (world: World, room: string) => {
  const hallway = hallwayDoorOf(world)?.to.room
  return world.rooms[room].doors.find(({ to }) => to.room === hallway)
}

type Now = Readonly<{ state: GameState; seconds: number; config: Config }>

/** What somebody cries by now, if it isn't said already. */
const saysNow = (
  line: LineId,
  at: number,
  { state, seconds, config }: Now,
): Pick<Guest, "says"> => {
  const { stepsPerSecond } = config
  const start = state.step - Math.round(seconds * stepsPerSecond)
  const says = { line, since: start + Math.ceil(at * stepsPerSecond) }
  const isNow = says.since <= state.step && !isSaidBy(says, state.step, config)
  return isNow ? { says } : {}
}

/** A guest who is in the lobby or the hallway. */
const inTheWay = (
  world: World,
  guest: Guest,
  which: number,
  now: Now,
): Guest => {
  const { config, seconds } = now
  const gone = seconds - noticesAt(world, guest.place, config)
  if (gone < 0) return guest
  const place = which % TURNS
  const turn = (place * CRIES_EVERY) / TURNS + CRIES_AFTER
  const cry = Math.max(0, Math.floor((gone - turn) / CRIES_EVERY))
  // Those with the same turn are two lines apart, which is long enough for any line.
  const nth = cry * TURNS + place + 2 * Math.floor(which / TURNS)
  const line = CRIES[nth % CRIES.length]
  const at = seconds - gone + turn + cry * CRIES_EVERY
  const crying = { ...guest, ...saysNow(line, at, now) }
  if (isOffFeet(guest)) return crying
  const { x, y } = guest.place
  const to = refugeFrom(world, guest.place, config)
  const far = Math.sqrt((to.x - x) ** 2 + (to.y - y) ** 2) / config.unitsPerTile
  const share = Math.min(1, gone / Math.max(BACKS.least, far / BACKS.speed))
  return {
    ...crying,
    place: {
      x: Math.round(x + (to.x - x) * share),
      y: Math.round(y + (to.y - y) * share),
    },
  }
}

/** For how long around it a guest looks out, by when the first child comes past. */
const looksOutAt = (world: World, room: string, config: Config) => {
  const { hallwayEntrance } = world.guestRooms[room]
  const passes = passesAt(world, hallwayEntrance, config)
  return { from: passes + LOOKS_OUT.from, until: passes + LOOKS_OUT.until }
}

type Seen = Pick<GameState, "guests" | "doors">

/** The guests of a shut room, one of whom opens its door, looks out and shuts it. */
const lookingOut = (
  world: World,
  { guests, doors }: Seen,
  guest: Guest,
  line: LineId,
  now: Now,
): Seen => {
  const { room } = guest
  const door = room === null ? undefined : doorOut(world, room)
  if (room === null || !door || doors[door.id]) return { guests, doors }
  const { seconds, config } = now
  const { from, until } = looksOutAt(world, room, config)
  // By then they stand there, and nobody sees how they went.
  if (seconds < from - AT_DOOR || seconds > until + AT_DOOR)
    return { guests, doors }
  const { doing: _, ...up } = guest
  void _
  const there: Guest = {
    ...up,
    place: world.guestRooms[room].interiorEntrance,
    ...saysNow(line, from + SAYS_AFTER, now),
  }
  const isOpen = seconds >= from && seconds < until
  return {
    guests: guests.map((each) => (each.id === guest.id ? there : each)),
    doors: isOpen ? { ...doors, [door.id]: true } : doors,
  }
}

const seenIn = (world: World, state: GameState, now: Now): GameState => {
  const guests = state.guests.map((guest, which) => {
    if (isOut(guest)) return guest
    const { says: _, ...silent } = guest
    void _
    return isInTheWay(world, guest.place)
      ? inTheWay(world, silent, which, now)
      : silent
  })
  const looking = guests
    .filter((guest) => !isOut(guest) && !isInTheWay(world, guest.place))
    .flatMap(({ id, room }) => {
      const door = room === null ? undefined : doorOut(world, room)
      if (room === null || !door || state.doors[door.id]) return []
      return [{ id, from: looksOutAt(world, room, now.config).from }]
    })
    .toSorted((one, other) => one.from - other.from)
  const seen = looking.reduce<Seen>(
    (before, { id }, nth) => {
      const guest = guests.find((each) => each.id === id)!
      const line = LOOKS_AT_THEM[nth % LOOKS_AT_THEM.length]
      return lookingOut(world, before, guest, line, now)
    },
    { guests, doors: state.doors },
  )
  return { ...state, ...seen }
}

const known = new WeakMap<GameState, GameState>()

/**
 * A state as it is seen and heard: with everybody in an uproar while the children run,
 * and as it is at any other time.
 */
export const asSeen = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const now = endingAt(state, 0, config)
  if (now?.part !== "children") return state
  const before = known.get(state)
  if (before) return before
  const seen = seenIn(world, state, { state, seconds: now.seconds, config })
  known.set(state, seen)
  return seen
}

/** Whether somebody stares at the children, in a state as it is seen. */
export const isAghast = (
  world: World,
  state: GameState,
  { kind, id }: Readonly<{ kind: string; id: string }>,
  config: Config,
): boolean => {
  const now = endingAt(state, 0, config)
  if (now?.part !== "children") return false
  if (kind === "player") return now.seconds >= NOTICES
  const guest = state.guests.find((each) => each.id === id)
  if (kind !== "guest" || !guest || isOut(guest)) return false
  if (isInTheWay(world, guest.place))
    return now.seconds >= noticesAt(world, guest.place, config)
  const door = guest.room === null ? undefined : doorOut(world, guest.room)
  return (
    !isOffFeet(guest) && door !== undefined && state.doors[door.id] === true
  )
}
