import { farApart } from "./stairs"
import { ringIn } from "./ring"
import { isAsleep } from "./beds"
import { isNight } from "./bedtime"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { doorOf, isBarred, isInDoorway } from "./doors"
import { isBusy } from "./minding"
import { withPatch } from "./mud"
import { canShoutFromRoom } from "./outage"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  isShut,
  reachedFrom,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest, Player, Toddler } from "./state"
import { isStayingOn } from "./stays"
import { frontDoorOf } from "./visitor"
import { distance, roomAt, type Place, type World } from "./world"

/*
 * On some evenings a guest looks after a toddler, who is on the run from bedtime, in
 * striped pajamas and with muddy feet. They run about on the same floor as the mouse, by
 * open doors only, and never out of the front door. From a player who comes near they run
 * off, faster than one walks but not than one runs, and stop to giggle. So two can corner
 * them, or one can shut a door ahead of them, or simply run. Whoever catches them has
 * them by the hand, and leads them back to the door of their room.
 *
 * If nobody does they are worn out after a while, and trot home by themselves.
 */

/** What their guest shouts as they run off, and now and then until they are back. */
const RAN_OFF = "toddlerRanOff" as const satisfies LineId
const LINES = [
  ...([RAN_OFF, "toddlerIsBack", "toddlerWoreOut"] as const),
] as const satisfies readonly LineId[]

/** How much a longer way counts against what is at its end. */
const EFFORT = 0.3

/** What a tap beside them does. */
export type CatchToddlerTap = Readonly<{ kind: "catch" }>

type Around = Readonly<{
  world: World
  state: GameState
  floor: Floor
  config: Config
}>

/** The doors that they go through: those that are open, but never the one to the street. */
const doorsFor = (world: World, doors: GameState["doors"]) => {
  const front = frontDoorOf(world)
  return front ? { ...doors, [front.id]: false } : doors
}

/** All that they can open on their way home. */
const allButStreet = (world: World, state: GameState, config: Config) =>
  doorsFor(
    world,
    Object.fromEntries(
      Object.keys(state.doors).map((id) => [
        id,
        !isBarred(world, state, id, config),
      ]),
    ),
  )

const roomOf = ({ cells }: Floor, { cell }: Reached) => cells[cell].room

/** The ways that end on a floor and not in a doorway, out of the room they ran from. */
const waysFor = (
  { world, state, floor }: Around,
  { place, home }: Toddler,
  tiles: number,
  players: readonly Place[] = [],
  within = 0,
) =>
  reachedFrom(
    ...([floor, doorsFor(world, state.doors), floor.cellAt(place)] as const),
    ...([players, within, tiles * FAR_PER_TILE, 0] as const),
  ).filter(
    (end) =>
      end.from && !floor.cells[end.cell].door && roomOf(floor, end) !== home,
  )

const isUp = ({ away, inBed }: Player) => !away && inBed === undefined

/** The state with a toddler on the run, or the same if there is no guest up in their room. */
export const sendToddler = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.toddler || state.playFrom === null || isNight(state)) return state
  const able = state.guests.filter(
    (guest) =>
      !guest.toddler &&
      // They cry for that already.
      ringIn(state)?.by !== guest.id &&
      !isAsleep(guest) &&
      canShoutFromRoom(world, state, guest, config) &&
      guest.room !== null &&
      doorOf(world, guest.room) !== undefined,
  )
  if (able.length === 0) return state
  const { value, random } = randomBelow(state.step, able.length)
  const guest = able[value]
  const home = guest.room!
  const doors = { ...state.doors, [doorOf(world, home)!.id]: true }
  const toddler: Toddler = {
    ...{ place: world.guestRooms[home].guestDestination, home, random },
    ...{ does: "runs", rests: 0, since: state.step },
    ...{ prints: config.toddler.prints, far: 0 },
  }
  const opened = { ...state, doors }
  const floor = floorOf(world, config)
  const around = { world, state: opened, floor, config }
  return {
    ...opened,
    toddler: runAbout(around, toddler),
    guests: state.guests.map((each) =>
      each === guest
        ? { ...each, says: { line: RAN_OFF, since: state.step } }
        : each,
    ),
  }
}

/** The state in which one runs off, or is to as soon as a guest is up in their room. */
export const startToddler = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.toddler) return state
  const sent = sendToddler(world, state, config)
  if (sent !== state) return sent
  const toddlerWaits = Math.floor(timeOf(state, config)) + config.toddler.waits
  return { ...state, toddlerWaits }
}

/** The state in which one who was to run off has, or waits for that no more. */
const letLoose = (
  world: World,
  state: GameState,
  until: number,
  config: Config,
): GameState => {
  const { toddlerWaits: _, ...others } = state
  void _
  if (timeOf(state, config) >= until) return others
  const sent = sendToddler(world, others, config)
  return sent === others ? state : sent
}

/** The players who are near enough to run from. */
const nearTo = ({ state, config, world }: Around, place: Place) => {
  const room = roomAt(world, place)
  const within = config.toddler.frightTiles * config.unitsPerTile
  return state.players
    .filter(isUp)
    .map((player) => player.place)
    .filter(
      (each) => distance(each, place) <= within && roomAt(world, each) === room,
    )
}

const setOff = (
  { floor }: Around,
  { way: _, ...toddler }: Toddler,
  end: Reached | undefined,
  random: number,
): Toddler => {
  void _
  if (!end) return { ...toddler, random, does: "giggles", rests: 1 }
  return { ...toddler, random, does: "runs", rests: 0, way: wayTo(floor, end) }
}

/** They run somewhere, for the fun of it. */
const runAbout = (around: Around, toddler: Toddler): Toddler => {
  const { from, to } = around.config.toddler.runs
  const all = waysFor(around, toddler, to)
  const far = all.filter((end) => end.far >= from * FAR_PER_TILE)
  const ends = far.length > 0 ? far : all
  const { value, random } = randomBelow(
    toddler.random,
    Math.max(1, ends.length),
  )
  return setOff(around, toddler, ends[value], random)
}

/** They run from players, to one of the places that are the furthest from them. */
const runFrom = (
  around: Around,
  toddler: Toddler,
  players: readonly Place[],
): Toddler => {
  const { floor, config } = around
  const { unitsPerTile, toddler: set } = config
  const ends = waysFor(
    ...([around, toddler, set.fleesTiles, players] as const),
    set.dodgeTiles * unitsPerTile,
  ).map((end) => {
    const { at } = floor.cells[end.cell]
    const away = Math.min(...players.map((each) => distance(each, at)))
    const worth =
      Math.round((away / unitsPerTile) * FAR_PER_TILE) -
      Math.round(end.seems * EFFORT)
    return { end, worth }
  })
  const best = Math.max(...ends.map(({ worth }) => worth))
  const good = ends.filter(({ worth }) => worth >= best - FAR_PER_TILE)
  const drawn = randomBelow(toddler.random, Math.max(1, good.length))
  return setOff(around, toddler, good[drawn.value]?.end, drawn.random)
}

/** They stop for a moment, out of breath with laughing. */
const giggle = (
  { way: _, ...toddler }: Toddler,
  { toddler: { rests } }: Config,
): Toddler => {
  void _
  const { value, random } = numberIn(rests, toddler.random)
  return { ...toddler, does: "giggles", rests: value, random }
}

/** On the nearest floor, for one on whom a door has been shut. */
const outOfDoorway = ({ cells }: Floor, place: Place): Place =>
  cells
    .filter(({ door }) => door === undefined)
    .reduce((best, each) =>
      distance(each.at, place) < distance(best.at, place) ? each : best,
    ).at

const run = (around: Around, toddler: Toddler): Toddler => {
  const { world, state, floor, config } = around
  if (toddler.does === "giggles") {
    if (toddler.rests > 1) return { ...toddler, rests: toddler.rests - 1 }
    const near = nearTo(around, toddler.place)
    return near.length > 0
      ? runFrom(around, toddler, near)
      : runAbout(around, toddler)
  }
  const next = goAlong(toddler.place, toddler.way ?? [], config.toddler.speed)
  if (isShut(floor, doorsFor(world, state.doors), next.place))
    return giggle(toddler, config)
  const moved = { ...toddler, ...next }
  return next.way.length > 0 ? moved : giggle(moved, config)
}

/** Whether they are at the door of their room, or somebody has led them into it. */
const isAtHome = ({ world, config }: Around, { place, home }: Toddler) =>
  roomAt(world, place) === home ||
  distance(place, world.guestRooms[home].hallwayEntrance) <=
    config.toddler.homeTiles * config.unitsPerTile

const goHome = (
  { by: _, way: __, ...toddler }: Toddler,
  isBrought: boolean,
): Toddler => {
  void [_, __]
  return {
    ...{ ...toddler, does: "goesHome", rests: 0 },
    ...(isBrought && { brought: true }),
  }
}

/** Hand in hand, a step behind whoever has caught them. */
const follow = (around: Around, toddler: Toddler): Toddler => {
  const { world, state, floor, config } = around
  const { unitsPerTile, toddler: set } = config
  const holder = state.players.find(({ id }) => id === toddler.by)
  const { by: _, ...loose } = toddler
  void _
  const far = holder ? farApart(world, holder.place, toddler.place) : Infinity
  if (!holder || !isUp(holder) || holder.bitten) return giggle(loose, config)
  if (far > set.letsGoTiles * unitsPerTile) return giggle(loose, config)
  if (isAtHome(around, toddler)) return goHome(toddler, true)
  if (far <= set.besideTiles * unitsPerTile) return toddler
  const end = floor.cellAt(holder.place)
  const way = reachedFrom(
    ...([floor, doorsFor(world, state.doors)] as const),
    ...([floor.cellAt(toddler.place), [], 0] as const),
    ...([2 * set.letsGoTiles * FAR_PER_TILE, 0] as const),
  ).find(({ cell }) => cell === end)
  if (!way) return toddler
  const { place } = goAlong(toddler.place, wayTo(floor, way), set.ledSpeed)
  return { ...toddler, place }
}

type Did = Readonly<{ toddler: Toddler; opens?: string }>

/** On the way to bed, through any door, or null once they are in their room. */
const trotHome = (around: Around, toddler: Toddler): Did | null => {
  const { world, state, floor, config } = around
  const { place, home } = toddler
  const doors = allButStreet(world, state, config)
  const end = floor.cellAt(world.guestRooms[home].guestDestination)
  const found =
    toddler.way ??
    reachedFrom(
      ...([floor, doors, floor.cellAt(place), [], 0, Infinity, 0] as const),
    )
      .filter(({ cell }) => cell === end)
      .map((way) => wayTo(floor, way))[0] ??
    []
  const next = goAlong(place, found, config.toddler.homeSpeed)
  if (next.way.length === 0) return null
  const { door } = floor.cells[floor.cellAt(next.place)]
  const opens = door !== undefined && !state.doors[door] ? door : undefined
  return {
    toddler: { ...toddler, ...next },
    ...(opens !== undefined && { opens }),
  }
}

/** They have been put to bed, and the door is shut behind them. */
const putToBed = (
  { world, state, config }: Around,
  { home, brought }: Toddler,
): GameState => {
  const { toddler: _, ...over } = state
  void _
  const door = doorOf(world, home)!
  const canShut = !isInDoorway(door, state, config)
  return {
    ...over,
    ...(canShut && { doors: { ...state.doors, [door.id]: false } }),
    guests: state.guests.map((guest): Guest => {
      if (guest.room !== home || !isStayingOn(guest)) return guest
      // Nobody has left it open any more: see leftOpen.ts.
      const { doorLeft: _, ...shut } = guest
      void _
      const line = brought ? "toddlerIsBack" : "toddlerWoreOut"
      return {
        ...{ ...(canShut ? shut : guest), toddler: brought ? "back" : "late" },
        ...(canShoutFromRoom(world, state, guest, config) &&
          !isBusy(state, guest, config) && {
            says: { line, since: state.step },
          }),
      }
    }),
  }
}

/** A muddy footprint every few tiles, until their feet are clean. */
const leavePrints = (
  { world, state, config }: Around,
  before: Place,
  toddler: Toddler,
): Pick<GameState, "mud" | "toddler"> => {
  const { mud, step } = state
  const far = toddler.far + Math.round(farApart(world, before, toddler.place))
  const isInHall = !Object.hasOwn(
    world.guestRooms,
    roomAt(world, toddler.place),
  )
  const { doors } = world.rooms[roomAt(world, toddler.place)]
  const { mudPatch, toddler: set, unitsPerTile } = config
  const isByDoor = doors.some(
    ({ to }) =>
      distance(world.rooms[to.room].markers[to.marker], toddler.place) <
      2 * unitsPerTile,
  )
  const isDue = far >= set.printEvery * unitsPerTile
  if (toddler.prints === 0) return { mud, toddler }
  if (!isDue || !isInHall || isByDoor)
    return {
      mud,
      toddler: {
        ...toddler,
        far: Math.min(far, set.printEvery * unitsPerTile),
      },
    }
  const { width, height, x, y } = mudPatch
  const { place, prints } = toddler
  return {
    mud: withPatch(mud, {
      ...{ id: `mud-${step}-toddler`, width, height, work: 0 },
      ...{ x: place.x + x, y: place.y + y },
    }),
    toddler: { ...toddler, far: 0, prints: prints - 1 },
  }
}

/** Their guest shouts for them now and then, until somebody has them. */
const withShouts = (
  world: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step, toddler } = state
  const isTime =
    toddler &&
    (toddler.does === "runs" || toddler.does === "giggles") &&
    step > toddler.since &&
    (step - toddler.since) % config.toddler.shoutEvery === 0
  return shared(
    state.guests,
    state.guests.map((guest): Guest => {
      const now = withoutSaid(guest, LINES, step, config)
      return isTime &&
        now.room === toddler.home &&
        !isBusy(state, now, config) &&
        canShoutFromRoom(world, state, now, config)
        ? { ...now, says: { line: RAN_OFF, since: step } }
        : now
    }),
  )
}

/** Whether a player can take them by the hand from here. */
export const catchToddlerTapOf = (
  world: World,
  { toddler }: Pick<GameState, "toddler">,
  from: Place,
  { toddler: { catchTiles }, unitsPerTile }: Config,
): CatchToddlerTap | null =>
  toddler &&
  (toddler.does === "runs" || toddler.does === "giggles") &&
  roomAt(world, from) === roomAt(world, toddler.place) &&
  distance(from, toddler.place) <= catchTiles * unitsPerTile
    ? { kind: "catch" }
    : null

/** The toddler once a player has caught them, unless somebody else just has. */
export const catchToddler = (
  toddler: Toddler | undefined,
  by: string,
): Toddler | undefined => {
  if (!toddler || toddler.by !== undefined || toddler.does === "goesHome")
    return toddler
  const { way: _, ...caught } = toddler
  void _
  return { ...caught, does: "held", by, rests: 0 }
}

/** The state at the end of a step, with what the toddler has done in it. */
export const stepToddler = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const { toddlerWaits } = before
  if (toddlerWaits !== undefined)
    return letLoose(world, before, toddlerWaits, config)
  // Nearly always there is nothing to do.
  const isQuiet = before.guests.every(
    ({ says }) => !says || !LINES.some((line) => line === says.line),
  )
  if (!before.toddler && isQuiet) return before
  const guests = withShouts(world, before, config)
  const state = guests === before.guests ? before : { ...before, guests }
  const { toddler, step } = state
  if (!toddler) return state
  const floor = floorOf(world, config)
  const around = { world, state, floor, config }
  if (isNight(state)) return putToBed(around, goHome(toddler, false))
  const { lasts, mostHeld } = config.toddler
  const spent = step - toddler.since
  const isHeld = toddler.does === "held"
  const isWornOut =
    toddler.does !== "goesHome" &&
    spent >= stepsIn(isHeld ? mostHeld : lasts, config)
  const isCaught = isShut(floor, state.doors, toddler.place)
  const here = isCaught
    ? { ...toddler, place: outOfDoorway(floor, toddler.place) }
    : toddler
  const now = isWornOut ? goHome(here, false) : here
  const did: Did | null =
    now.does === "goesHome"
      ? trotHome(around, now)
      : { toddler: isHeld ? follow(around, now) : run(around, now) }
  if (!did) return putToBed(around, now)
  return {
    ...state,
    ...leavePrints(around, now.place, did.toddler),
    ...(did.opens !== undefined && {
      doors: { ...state.doors, [did.opens]: true },
    }),
  }
}
