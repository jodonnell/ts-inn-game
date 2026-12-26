import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isFireLow } from "./fire"
import { litterIn } from "./litter"
import { groundOf, longOf, wayBetween, type Way } from "./morningPlan"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { seatWith } from "./seats"
import { isSaidBy, lineSteps } from "./speech"
import type { GameState, Guest, Wedding } from "./state"
import {
  distance,
  middleOf,
  partWay,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * Who is there for a wedding in the lobby: where each of them is, and what they say. They
 * are no guests of the inn, and have no room. All of it follows from the step and from
 * `wedding` in the state, so none of it is kept. What they do to the inn is in wedding.ts,
 * and `asSeen` in uproar.ts has them drawn and heard as guests are.
 */

/** Where the two stand, if this inn has a place for a wedding. */
const altarOf = (world: World): Place | undefined =>
  world.rooms[roomAt(world, world.desk)].markers.wedding

/** Whether there can be one: with a place for it, a desk to ask at, and a street. */
export const canWed = (world: World): boolean =>
  Boolean(altarOf(world) && world.counter && world.wayOut)

/**
 * A walk from a step on. Before that they aren't there, or stand where the last one led.
 * Once they are at the end of one that leads them out they are gone.
 */
type Walk = Readonly<{ way: Way; since: number; isOut?: true }>

const known = new WeakMap<World, Map<string, Way>>()

/** The way from one place to another, which is worked out once. */
const wayFrom = (world: World, from: Place, to: Place, config: Config): Way => {
  const ways = known.get(world) ?? new Map<string, Way>()
  known.set(world, ways)
  const id = [from.x, from.y, to.x, to.y].join()
  const way = ways.get(id) ?? wayBetween(world, from, to, config)
  ways.set(id, way)
  return way
}

/** How many steps it takes to walk a way. */
const stepsFor = (way: Way, { wedding, stepsPerSecond }: Config) =>
  Math.ceil((longOf(way) / wedding.pace) * stepsPerSecond)

const farAt = ({ way, since }: Walk, step: number, config: Config) =>
  Math.min(
    longOf(way),
    ((step - since) * config.wedding.pace) / config.stepsPerSecond,
  )

const placeAt = (walk: Walk, step: number, config: Config): Place => {
  const { corners, lengths } = walk.way
  const far = farAt(walk, step, config)
  const next = lengths.findIndex((length) => length > far)
  if (next === -1) return corners[corners.length - 1]
  const share = (far - lengths[next - 1]) / (lengths[next] - lengths[next - 1])
  return partWay(corners[next - 1], corners[next], share)
}

/** Someone who is there: all their walks, in order. */
type Member = Readonly<{
  id: string
  look: number
  walks: readonly Walk[]
  /** The seat that they sit in from a step on. */
  sits?: Readonly<{ seat: string; since: number }>
  /** What they say, since when. It may be over by now. */
  says?: Guest["says"]
}>

type Booked = GameState & Readonly<{ wedding: Wedding }>

const isBooked = (state: GameState): state is Booked => state.wedding !== null

/** The step of the first state in which it is so late, or later. */
const stepAt = (
  { playFrom }: Pick<GameState, "playFrom">,
  minutes: number,
  config: Config,
): number => (playFrom ?? 0) + stepsIn(minutes - config.startMinute, config)

/** The step of the first state in which it is to begin. */
export const beginsAt = (state: Booked, config: Config): number =>
  stepAt(state, state.wedding.hour, config)

/** The step of the first state in which the ring has fallen down. */
const ringFallsAt = (state: Booked, config: Config): number =>
  stepAt(state, state.wedding.hour + config.wedding.ringFalls, config)

/** The step of the first state in which it is too late to bring it. */
export const ruinedAt = (state: Booked, config: Config): number =>
  stepAt(state, state.wedding.hour + config.wedding.ruinedAfter, config)

/** Who asks for it: how they come to the desk, and go again. */
const asking = (
  world: World,
  wedding: Wedding,
  config: Config,
): Member & Readonly<{ pays: number }> => {
  const { booked, of } = wedding
  const { behind } = world.counter!
  // At the end of the desk, clear of the guests, who wait in a row from the bell
  const atDesk = { x: behind.x + behind.width, y: world.desk.y }
  const comes = wayFrom(world, world.wayOut!, atDesk, config)
  const goes = wayFrom(world, atDesk, world.wayOut!, config)
  const since = booked + stepsFor(comes, config)
  const line: LineId = of ? "carlaWantsWedding" : "weddingAsks"
  const pays = since + lineSteps(line, config)
  return {
    ...{
      id: idOf(0),
      look: lookOf(wedding, 0, config),
      pays,
      says: { line, since },
    },
    walks: [
      { way: comes, since: booked },
      { way: goes, since: pays, isOut: true },
    ],
  }
}

/** The step of the first state in which it is paid for. */
export const paysAt = (
  world: World,
  wedding: Wedding,
  config: Config,
): number => asking(world, wedding, config).pays

/** Whether whoever asked for it has said so, and paid. */
export const isPaid = (
  world: World,
  { step, wedding }: Pick<GameState, "step" | "wedding">,
  config: Config,
): boolean => wedding !== null && step >= paysAt(world, wedding, config)

/** Whom they are by their number: the two, who marries them, and then their guests. */
const [ONE_OF_TWO, MARRIES, GUESTS] = [0, 2, 3]

/** What the ids of all of them begin with. */
const PARTY = "wedding-"
const idOf = (which: number) => `${PARTY}${which + 1}`
/** Who one of its guests is, by their place among `seats`. */
export const partyIdOf = (guest: number) => idOf(GUESTS + guest)
/** The Ostranders marry as they are, and all others look like anybody. */
const lookOf = ({ of }: Wedding, which: number, { named }: Config): number =>
  (of && [named.carla.look, named.neil.look][which]) ?? which

/** Where each of them stands, in tiles from the middle of the two. */
const STANDS = [
  ...[
    { x: -0.5, y: 0 },
    { x: 0.5, y: 0 },
    { x: 0, y: -1.1 },
  ],
  // The guests in a row behind them, until they are shown to a seat
  ...[-1.3, 0, 1.3].map((x) => ({ x, y: -2.4 })),
]

const standOf = (world: World, which: number, config: Config): Place => {
  const { x, y } = altarOf(world)!
  const stands = STANDS[which]
  const { unitsPerTile: tile } = config
  return {
    x: Math.round(x + stands.x * tile),
    y: Math.round(y + stands.y * tile),
  }
}

/** What a wedding still lacks, of all that the lobby is to have by the hour. */
export type WeddingNeeds = Readonly<
  Record<"floor" | "fire" | "coffee" | "seats", boolean>
>

export const weddingNeeds = (
  world: World,
  state: GameState,
  config: Config,
): WeddingNeeds => {
  const lobby = roomAt(world, world.desk)
  const { coffee } = world
  return {
    floor:
      state.mud.some((mud) => roomAt(world, middleOf(mud)) === lobby) ||
      litterIn(world, state, lobby, config).length > 0,
    fire: isFireLow(state, config),
    coffee: coffee !== undefined && !state.fixtures[coffee.machine].done,
    seats: state.wedding?.seats.includes(null) ?? false,
  }
}

/** What who marries them says of what the players still have to see to. */
const LACKS = {
  ...{ floor: "weddingMud", fire: "weddingFire", coffee: "weddingCoffee" },
} as const satisfies Partial<Record<keyof WeddingNeeds, LineId>>

/** What is said again and again from a step on, one of these lines after another. */
const inTurns = (
  lines: readonly LineId[],
  from: number,
  step: number,
  { wedding: { saysEvery }, stepsPerSecond }: Config,
): Guest["says"] => {
  const every = saysEvery * stepsPerSecond
  const turn = Math.floor((step - from) / every)
  return turn < 0 || lines.length === 0
    ? undefined
    : { line: lines[turn % lines.length], since: from + turn * every }
}

/** What one of the two says once it is over. */
const AT_THE_END = {
  wed: "weddingWed",
  ruined: "weddingRuined",
  notReady: "weddingNotReady",
} as const satisfies Record<NonNullable<Wedding["over"]>["how"], LineId>
const AS_OSTRANDERS: Readonly<
  Record<NonNullable<Wedding["over"]>["how"], LineId>
> = {
  ...{ wed: "carlaDoesAgain", ruined: "carlaKnewIt" },
  notReady: "weddingNotReady",
}
const lastWordsOf = (
  { of }: Wedding,
  how: NonNullable<Wedding["over"]>["how"],
): LineId => (of ? AS_OSTRANDERS : AT_THE_END)[how]

/** The step from which each of them is where they stand and wait. */
const waitsFrom = (
  world: World,
  state: Booked,
  which: number,
  config: Config,
) => {
  const { arrives, apart } = config.wedding
  const since =
    stepAt(state, state.wedding.hour - arrives, config) +
    Math.round(which * apart * config.stepsPerSecond)
  const to = standOf(world, which, config)
  const way = wayFrom(world, world.wayOut!, to, config)
  return { way, since, waits: since + stepsFor(way, config) }
}

/** What one of them says, if it is their turn. */
const sayingOf = (
  world: World,
  state: Booked,
  which: number,
  waits: number,
  config: Config,
): Guest["says"] => {
  const { step, wedding } = state
  const { over, seats } = wedding
  if (over)
    return which === ONE_OF_TWO
      ? { line: lastWordsOf(wedding, over.how), since: over.since }
      : undefined
  const begins = beginsAt(state, config)
  const falls = ringFallsAt(state, config)
  if (step >= begins) {
    if (which === MARRIES) return { line: "weddingBegins", since: begins }
    return which === ONE_OF_TWO && wedding.ringBy === undefined
      ? inTurns(["weddingRing"], falls, step, config)
      : undefined
  }
  if (step < waits) return undefined
  if (which === MARRIES) {
    const needs = weddingNeeds(world, state, config)
    const lacks = (["floor", "fire", "coffee"] as const).filter(
      (each) => needs[each],
    )
    const lines = lacks.map((each) => LACKS[each])
    return inTurns(lines, waits, step, config)
  }
  return which - GUESTS === seats.indexOf(null)
    ? inTurns(["weddingSeat"], waits, step, config)
    : undefined
}

/** One of those who come in the afternoon. */
const comer = (
  world: World,
  state: Booked,
  which: number,
  config: Config,
): Member => {
  const { over, seats } = state.wedding
  const { way, since, waits } = waitsFrom(world, state, which, config)
  const stand = standOf(world, which, config)
  const shown = seats[which - GUESTS] ?? undefined
  const beside = shown && seatWith(world, shown.seat)!.beside
  const toSeat = beside && wayFrom(world, stand, beside, config)
  const isThere =
    shown && toSeat ? shown.since + stepsFor(toSeat, config) : waits
  const goes =
    over &&
    Math.max(
      isThere,
      over.since + lineSteps(lastWordsOf(state.wedding, over.how), config),
    ) + Math.round(which * config.wedding.apart * config.stepsPerSecond)
  const out = wayFrom(world, beside ?? stand, world.wayOut!, config)
  const says = sayingOf(world, state, which, waits, config)
  return {
    ...{ id: idOf(which), look: lookOf(state.wedding, which, config) },
    walks: [
      { way, since },
      ...(shown && toSeat ? [{ way: toSeat, since: shown.since }] : []),
      ...(goes ? [{ way: out, since: goes, isOut: true as const }] : []),
    ],
    ...(shown && { sits: { seat: shown.seat, since: isThere } }),
    ...(says && { says }),
  }
}

/** All who are there at any time, whether they are now or not. */
const membersOf = (
  world: World,
  state: Booked,
  config: Config,
): readonly Member[] => {
  const asks = asking(world, state.wedding, config)
  if (walkOf(asks, state.step, config)) return [asks]
  const count = GUESTS + config.wedding.guests
  return Array.from({ length: count }, (_, i) => comer(world, state, i, config))
}

/** The walk that somebody is on, or whose end they stand at, or null if they aren't there. */
const walkOf = ({ walks }: Member, step: number, config: Config) => {
  const walk = walks.findLast(({ since }) => since <= step)
  return !walk || (walk.isOut && farAt(walk, step, config) >= longOf(walk.way))
    ? null
    : walk
}

/** They as a guest, for who draws one. */
const AS_GUEST = {
  ...{ plan: "stay", room: null },
  ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
  tired: { level: 0, at: 0, rises: 0, falls: 0, isFalling: true },
  restless: { level: 0, at: 0, rises: 0 },
  ...{ cameOn: 0, checksOut: 1, asked: false, moved: false, wrong: null },
  ...{ looked: 0, wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} as const satisfies Omit<Guest, "place" | "id" | "look">

/** Who is there for the wedding now, as guests are drawn. */
export const partyAt = (
  world: World,
  state: GameState,
  config: Config,
): readonly Guest[] => {
  if (!isBooked(state)) return []
  const { step } = state
  return membersOf(world, state, config).flatMap((member): Guest[] => {
    const walk = walkOf(member, step, config)
    if (!walk) return []
    const { id, look, says, sits } = member
    const isSaid =
      says !== undefined && step >= says.since && !isSaidBy(says, step, config)
    const isSeated = sits !== undefined && step >= sits.since && !walk.isOut
    const place = isSeated
      ? seatWith(world, sits.seat)!.down
      : placeAt(walk, step, config)
    return [
      {
        ...{ ...AS_GUEST, id, look, place },
        ...(isSeated && { doing: "sitting", plan: "sit", seat: sits.seat }),
        ...(isSaid && { says }),
      },
    ]
  })
}

/** So many seconds before and after somebody goes through a door it is open. */
const DOOR = 0.3

/** The doors that are open for them, by their ids. */
export const doorsForParty = (
  world: World,
  state: GameState,
  config: Config,
): readonly string[] =>
  isBooked(state)
    ? membersOf(world, state, config).flatMap((member) => {
        const walk = walkOf(member, state.step, config)
        if (!walk) return []
        const margin = DOOR * config.wedding.pace
        const far = farAt(walk, state.step, config)
        return walk.way.doors
          .filter(
            ({ from, until }) => far >= from - margin && far <= until + margin,
          )
          .map(({ id }) => id)
      })
    : []

/** The guests who wait to be shown to a seat, each by its place among `seats`. */
export const waitingForSeat = (
  world: World,
  state: GameState,
  config: Config,
): readonly Readonly<{ guest: number; id: string; place: Place }>[] => {
  if (!isBooked(state) || state.wedding.over) return []
  return state.wedding.seats.flatMap((shown, guest) => {
    const which = GUESTS + guest
    const { waits } = waitsFrom(world, state, which, config)
    if (shown || state.step < waits) return []
    const place = standOf(world, which, config)
    return [{ guest, id: idOf(which), place }]
  })
}

/** Whether the first of them has just come into the lobby, with mud on their shoes. */
export const haveJustComeIn = (
  world: World,
  state: GameState,
  config: Config,
): boolean =>
  isBooked(state) && state.step === waitsFrom(world, state, 0, config).waits

/** Every spot of a room to stand on, half a tile apart, and how clear it is, in tiles. */
export const spotsIn = (world: World, room: string, config: Config) => {
  const { floor, isFree, clearOf } = groundOf(world, room, config)
  const every = config.unitsPerTile / 2
  const across = Math.floor(floor.width / every)
  const down = Math.floor(floor.height / every)
  return Array.from({ length: (across + 1) * (down + 1) }, (_, i) => ({
    x: floor.x + (i % (across + 1)) * every,
    y: floor.y + Math.floor(i / (across + 1)) * every,
  }))
    .filter(isFree)
    .map((place) => ({ place, clear: clearOf(place) }))
}

/** The ring rolls at least so far from the two, in tiles, and stops clear of furniture. */
const ROLLS = { far: 4, clear: 0.3 }

const ringSpots = new WeakMap<World, readonly Place[]>()

/** Where the ring comes to lie: as good as by chance, but the same for all players. */
const ringSpotOf = (world: World, { booked }: Wedding, config: Config) => {
  const altar = altarOf(world)!
  const spots =
    ringSpots.get(world) ??
    spotsIn(world, roomAt(world, altar), config)
      .filter(
        ({ place, clear }) =>
          clear >= ROLLS.clear &&
          distance(place, altar) >= ROLLS.far * config.unitsPerTile,
      )
      .map(({ place }) => place)
  ringSpots.set(world, spots)
  return spots[randomBelow(seedRandom(booked), spots.length).value]
}

/** The ring that was lost, from when it falls until it is over. */
export type Ring = Readonly<{
  /** Where it lies, or will once it has rolled there. */
  place: Place
  /** Where it fell, and for how many steps it has been down. */
  from: Place
  since: number
  /** The player who has it by now. */
  by?: string
}>

export const ringOf = (
  world: World,
  state: GameState,
  config: Config,
): Ring | null => {
  if (!isBooked(state) || state.wedding.over) return null
  const since = state.step - ringFallsAt(state, config)
  if (since < 0) return null
  const { wedding } = state
  const { ringBy } = wedding
  return {
    ...{ place: ringSpotOf(world, wedding, config), since },
    from: altarOf(world)!,
    ...(ringBy !== undefined && { by: ringBy }),
  }
}

/** The two, where they stand. */
export const theTwo = (
  world: World,
  config: Config,
): readonly Readonly<{ id: string; place: Place }>[] =>
  [0, 1].map((which) => ({
    ...{ id: idOf(which), place: standOf(world, which, config) },
  }))

/** Who of the two wears a veil: the one whose face is seen as they look at each other. */
export const BRIDE = idOf(ONE_OF_TWO)

/** What somebody who is there for a wedding looks at, or null for anybody else. */
export const looksAt = (
  world: World,
  id: string,
  config: Config,
): Place | null => {
  const altar = altarOf(world)
  if (!altar || !id.startsWith(PARTY)) return null
  const other = [1, 0].find((_, which) => idOf(which) === id)
  return other === undefined ? altar : standOf(world, other, config)
}
