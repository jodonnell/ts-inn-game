import { withCast } from "./stories/cast"
import { isOffFeet } from "./beds"
import { hallwayDoorOf, hallwayFlungAt, isFreeOf } from "./children"
import { withChoir } from "./choir"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { endingAt } from "./ending"
import { isInTheWay, looksOut, type LookingOut } from "./lookingOut"
import { isOut } from "./outings"
import { withOwner } from "./shoeOwner"
import { withStrangers } from "./strangersSeen"
import type { GameState, Guest } from "./state"
import { leadsThrough, widerBy } from "./ways"
import { findRoom, roomAt, type Place, type World } from "./world"
import { lineSteps } from "./speech"
import { withTown } from "./townSeen"
import { partyAt } from "./weddingParty"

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
/** So many take turns with that, and no more, so that one can read it. */
const TURNS = 3
/** It stays for so many seconds after it has been said. */
const CRY_STAYS = 0.9
/** Who looks out is at their door for so many seconds around it. */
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

/** What somebody cries by now, for as long as it is to be read. */
const saysNow = (
  line: LineId,
  [at, stays]: readonly [at: number, stays: number],
  { state, seconds, config }: Now,
): Pick<Guest, "says"> => {
  const { stepsPerSecond } = config
  const start = state.step - Math.round(seconds * stepsPerSecond)
  const since = start + Math.ceil(at * stepsPerSecond)
  const until = since + lineSteps(line, config) + stays * stepsPerSecond
  return since <= state.step && state.step < until
    ? { says: { line, since } }
    : {}
}

/** A guest who is in the lobby or the hallway, as the first, second and so on there. */
const inTheWay = (
  world: World,
  guest: Guest,
  which: number,
  now: Now,
): Guest => {
  const { config, seconds } = now
  const gone = seconds - noticesAt(world, guest.place, config)
  if (gone < 0) return guest
  const turn = (which * CRIES_EVERY) / TURNS + CRIES_AFTER
  const cry = Math.max(0, Math.floor((gone - turn) / CRIES_EVERY))
  const line = CRIES[(cry * TURNS + which) % CRIES.length]
  const at = seconds - gone + turn + cry * CRIES_EVERY
  const crying =
    which < TURNS ? { ...guest, ...saysNow(line, [at, CRY_STAYS], now) } : guest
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

type Seen = Pick<GameState, "guests" | "doors">

/** With somebody at the door of their room, which they open, and shut again. */
const lookingOut = (
  world: World,
  { guests, doors }: Seen,
  { guest: id, room, line, from, until, saysAt }: LookingOut,
  now: Now,
): Seen => {
  const door = doorOut(world, room)
  const { seconds } = now
  // By then they stand there, and nobody sees how they went.
  if (!door || seconds < from - AT_DOOR || seconds > until + AT_DOOR)
    return { guests, doors }
  const isOpen = seconds >= from && seconds < until
  return {
    guests: guests.map((guest) => {
      if (guest.id !== id) return guest
      const { doing: _, ...up } = guest
      void _
      return {
        ...{ ...up, place: world.guestRooms[room].interiorEntrance },
        ...(isOpen && saysNow(line, [saysAt, until - saysAt], now)),
      }
    }),
    doors: isOpen ? { ...doors, [door.id]: true } : doors,
  }
}

const seenIn = (world: World, state: GameState, now: Now): GameState => {
  const there = state.guests
    .filter((guest) => !isOut(guest) && isInTheWay(world, guest.place))
    .map(({ id }) => id)
  const guests = state.guests.map((guest) => {
    if (isOut(guest)) return guest
    const { says: _, ...silent } = guest
    void _
    const which = there.indexOf(guest.id)
    return which === -1 ? silent : inTheWay(world, silent, which, now)
  })
  const seen = looksOut(world, state, now.config).reduce<Seen>(
    (before, look) => lookingOut(world, before, look, now),
    { guests, doors: state.doors },
  )
  return { ...state, ...seen }
}

const known = new WeakMap<GameState, GameState>()

/** With those among the guests who are there for a wedding: see weddingParty.ts. */
const withParty = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const party = partyAt(world, state, config)
  return party.length > 0
    ? { ...state, guests: [...state.guests, ...party] }
    : state
}

/** Has more people be seen and heard in a state. */
export type WithOthers = (world: World, state: GameState) => GameState

/**
 * A state as it is seen and heard: with everybody in an uproar while the children run,
 * with the choir while there is one, those who are there for a wedding and whose shoe it is
 * while they come by for it, those of a story, or who else does, and as it is at any
 * other time.
 */
export const asSeen = (
  world: World,
  state: GameState,
  config: Config,
  /** Adds who else is there, if there is more to the game than the inn. */
  withOthers: WithOthers = (_, state) => state,
): GameState => {
  const now = endingAt(state, 0, config)
  const isUproar = now?.part === "children"
  if (!isUproar && !state.choir && !state.wedding)
    return withStrangers(
      world,
      withOwner(world, withOthers(world, withTown(withCast(state))), config),
      config,
    )
  const before = known.get(state)
  if (before) return before
  const seen = isUproar
    ? seenIn(world, state, { state, seconds: now.seconds, config })
    : withStrangers(
        world,
        withOwner(
          world,
          withParty(
            world,
            withChoir(withTown(withCast(state)), config),
            config,
          ),
          config,
        ),
        config,
      )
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
