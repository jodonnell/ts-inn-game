import { atOnce } from "./bits"
import type { Config } from "./config"
import { roomsInView } from "./doors"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { acrossStairs, farApart, isOverStairs } from "./stairs"
import type { GameState, Mouse, Player } from "./state"
import {
  findRoom,
  isInStreet,
  roomAt,
  type Place,
  type Rect,
  type World,
  distance,
} from "./world"

/*
 * How a mouse gets about. It sits, runs a bit along the walls, and sits again, and
 * stays in the room it is in. From a player who comes near it runs off, to wherever
 * is far from them, also through an open door, and past them if it must. So players
 * drive it by where they walk. Once it is in the street it runs away for good.
 *
 * It goes from one cell of the floor to the next. They are half a tile wide, and no
 * furniture stands on the middle of one.
 */

type Cell = Readonly<{
  at: Place
  room: string
  /** The door in whose doorway it is, by its id. */
  door?: string
  /** A wall or something else is beside it. */
  isByWall: boolean
}>

export type Floor = Readonly<{
  cells: readonly Cell[]
  /** Those beside each, by their numbers, and how far they are. */
  beside: readonly (readonly Readonly<{ to: number; far: number }>[])[]
  /** The number of the cell that a place is in, or nearest to. */
  cellAt: (place: Place) => number
  /** Whether a place is on it, and not in a wall or a thing. */
  has: (place: Place) => boolean
  /** How many doors are between each room and the street, or none if none leads there. */
  doorsToStreet: ReadonlyMap<string, number>
}>

/** How far it is from one cell to the next, and to one across a corner. */
const STRAIGHT = 10
const ACROSS = 14
const CELLS_PER_TILE = 2
export const FAR_PER_TILE = CELLS_PER_TILE * STRAIGHT
/** How near to anything the middle of a mouse gets, in cells. */
const HALF_MOUSE = 0.3
/** How much further a way seems for each cell in the open, and by a player. */
const IN_THE_OPEN = 4
const BY_PLAYER = 40
/** How much a longer way counts against what is at its end. */
const EFFORT = 0.3

const isWithin = ({ x, y }: Place, rect: Rect, around = 0) =>
  x > rect.x - around &&
  x < rect.x + rect.width + around &&
  y > rect.y - around &&
  y < rect.y + rect.height + around

/** How many doors are between each room and the street. */
const countDoors = (world: World): ReadonlyMap<string, number> => {
  const street = world.wayOut && findRoom(world, world.wayOut)
  const counts = new Map<string, number>()
  let rooms = street === undefined ? [] : [street]
  for (let count = 0; rooms.length > 0; count += 1) {
    for (const room of rooms) counts.set(room, count)
    rooms = rooms
      .flatMap((room) => {
        const { doors, stairs = [] } = world.rooms[room]
        return [
          ...doors.map(({ to }) => to.room),
          ...stairs.map(({ to }) => to),
        ]
      })
      .filter((room) => !counts.has(room))
  }
  return counts
}

/** How many cells are laid in one bit. */
const CELLS_PER_BIT = 100

function* layFloor(
  world: World,
  { unitsPerTile }: Config,
): Generator<undefined, Floor> {
  const size = unitsPerTile / CELLS_PER_TILE
  const isClearIn = (room: string, place: Place) => {
    const { furniture, fixtures } = world.rooms[room]
    return ![...furniture, ...fixtures].some((thing) =>
      isWithin(place, thing, HALF_MOUSE * size),
    )
  }
  const keyOf = ({ x, y }: Place) =>
    `${Math.floor(x / size)} ${Math.floor(y / size)}`
  const found = new Map<string, Omit<Cell, "isByWall">>()
  const lay = (area: Rect, room: string, door?: string) => {
    const [left, top] = [area.x, area.y].map((each) => Math.floor(each / size))
    for (let x = left; x * size < area.x + area.width; x += 1)
      for (let y = top; y * size < area.y + area.height; y += 1) {
        const at = { x: (x + 0.5) * size, y: (y + 0.5) * size }
        const isFree = isWithin(at, area) && isClearIn(room, at)
        if (isFree && !found.has(keyOf(at)))
          found.set(keyOf(at), { at, room, ...(door && { door }) })
      }
  }
  const { cellar } = world
  for (const [name, room] of Object.entries(world.rooms)) {
    // Nothing goes down to the cellar.
    if (name === cellar) continue
    for (const floor of room.floors) lay(floor, name)
    for (const { doorway, id, to } of room.doors)
      if (doorway && to.room !== cellar)
        lay(doorway, findRoom(world, doorway) ?? name, id)
    yield
  }
  const isFreeAt = (place: Place) => {
    const cell = found.get(keyOf(place))
    return cell !== undefined && isClearIn(cell.room, place)
  }
  /** Past the middle of stairs it has to be free on both floors: a banister is only on one. */
  const isFree = (place: Place) => {
    const beyond = acrossStairs(world, place)
    return isFreeAt(place) && (beyond === place || isFreeAt(beyond))
  }
  const stepsFrom = ({ at: { x, y } }: Pick<Cell, "at">) =>
    [-1, 0, 1].flatMap((across) =>
      [-1, 0, 1].flatMap((down) => {
        const at = (share: number, a = across, d = down) => ({
          x: x + a * size * share,
          y: y + d * size * share,
        })
        const isWay =
          (across !== 0 || down !== 0) &&
          [at(0.5), at(1), at(1, 0), at(1, across, 0)].every(isFree)
        const far = across !== 0 && down !== 0 ? ACROSS : STRAIGHT
        return isWay ? [{ to: keyOf(acrossStairs(world, at(1))), far }] : []
      }),
    )
  // Only what a way leads to from where people get, and no gap behind a wardrobe
  const reached = new Set<string>(
    Object.values(world.rooms)
      .flatMap(({ markers }) => Object.values(markers).map(keyOf))
      .filter((key) => found.has(key)),
  )
  const steps = new Map<string, ReturnType<typeof stepsFrom>>()
  for (const key of reached) {
    const beside = stepsFrom(found.get(key)!)
    steps.set(key, beside)
    for (const { to } of beside) reached.add(to)
    if (steps.size % CELLS_PER_BIT === 0) yield
  }
  const keys = [...reached]
  const numbers = new Map(keys.map((key, number) => [key, number]))
  const cells = keys.map((key) => ({
    ...found.get(key)!,
    isByWall: steps.get(key)!.length < 8,
  }))
  const nearestTo = (place: Place) =>
    cells.reduce(
      (best, { at }, number) =>
        distance(at, place) < distance(cells[best].at, place) ? number : best,
      0,
    )
  /** The way to who is in the cellar ends before its door. */
  const comesTo = (place: Place) => {
    const [door] = cellar === undefined ? [] : world.rooms[cellar].doors
    const isDown = door && roomAt(world, place) === cellar
    return isDown ? world.rooms[door.to.room].markers[door.to.marker] : place
  }
  return {
    cells,
    beside: keys.map((key) =>
      steps.get(key)!.map(({ to, far }) => ({ to: numbers.get(to)!, far })),
    ),
    cellAt: (place) => numbers.get(keyOf(place)) ?? nearestTo(comesTo(place)),
    has: (place) => numbers.has(keyOf(place)),
    doorsToStreet: countDoors(world),
  }
}

/** It is the same all through a game. */
const known = new WeakMap<World, Floor>()
/** Lays it bit by bit, for a world that is to come. */
export function* layingFloor(
  world: World,
  config: Config,
): Generator<undefined, Floor> {
  const floor = known.get(world) ?? (yield* layFloor(world, config))
  known.set(world, floor)
  return floor
}
export const floorOf = (world: World, config: Config): Floor =>
  known.get(world) ?? atOnce(layingFloor(world, config))

/** A cell that it could run to: how long that way seems, how long it is, and from which cell. */
export type Reached = Readonly<{
  cell: number
  seems: number
  far: number
  from?: Reached
}>

/** Every cell that it could run to, by the best way, the nearest first. */
export const reachedFrom = (
  { cells, beside }: Floor,
  doors: GameState["doors"],
  start: number,
  /** Those it would rather not run past. */
  players: readonly Place[],
  within: number,
  mostFar: number,
  /** How much further a way seems for each cell in the open. */
  inTheOpen = IN_THE_OPEN,
): Reached[] => {
  const all: Reached[] = []
  const done = new Set<number>()
  /** By how long the way seems. */
  const next: Reached[][] = [[{ cell: start, seems: 0, far: 0 }]]
  // They grow as they are read.
  for (let seems = 0; seems < next.length; seems += 1) {
    for (const reached of next[seems] ?? []) {
      if (done.has(reached.cell)) continue
      done.add(reached.cell)
      all.push(reached)
      for (const { to, far } of beside[reached.cell]) {
        const { door, isByWall, at } = cells[to]
        const isLonger = reached.far + far > mostFar
        if (done.has(to) || isLonger || (door && !doors[door])) continue
        const isByPlayer = players.some((each) => distance(each, at) < within)
        const seen =
          seems +
          far +
          (isByWall || door ? 0 : inTheOpen) +
          (isByPlayer ? BY_PLAYER : 0)
        const one = { cell: to, seems: seen, far: reached.far + far }
        ;(next[seen] ??= []).push({ ...one, from: reached })
      }
    }
  }
  return all
}

/** The corners of the way to a cell, the end of it last. */
export const wayTo = ({ cells }: Floor, end: Reached): Place[] => {
  const way: Place[] = []
  for (let at: Reached | undefined = end; at?.from; at = at.from)
    way.unshift(cells[at.cell].at)
  return way.filter((at, index) => {
    const [before, after] = [way[index - 1], way[index + 1]]
    return !(
      before &&
      after &&
      at.x - before.x === after.x - at.x &&
      at.y - before.y === after.y - at.y
    )
  })
}

/** Whether a player is up in the inn, for a mouse to see. */
const isAbout = ({ away, inBed }: Player) => !away && inBed === undefined

/** It runs from now on, or sits on if there is no way to go. */
export const setOff = (
  { way: _, flees: __, ...mouse }: Mouse,
  way: readonly Place[],
  change: Partial<Mouse> = {},
): Mouse => {
  void [_, __]
  return way.length > 0
    ? { ...mouse, ...change, sits: 0, way }
    : { ...mouse, ...change, sits: 1 }
}

/** The way it runs from these players: from the best place, or one as good, back to it. */
const flee = (
  world: World,
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  players: readonly Place[],
  { mouse: { dodgeTiles, fleesTiles, outTiles }, unitsPerTile }: Config,
): Mouse => {
  const { cells, cellAt, doorsToStreet } = floor
  const start = cellAt(mouse.place)
  const isInGuestRoom = Object.hasOwn(world.guestRooms, cells[start].room)
  const liking = isInGuestRoom ? outTiles.fromRoom : outTiles.fromElsewhere
  const doorsFrom = (cell: number) =>
    doorsToStreet.get(cells[cell].room) ?? Infinity
  const ends = reachedFrom(
    ...([floor, doors, start, players, dodgeTiles * unitsPerTile] as const),
    fleesTiles * FAR_PER_TILE,
  )
    .filter(({ cell, from }) => from && !cells[cell].door)
    .map((end) => {
      const { at } = cells[end.cell]
      const away = Math.min(...players.map((each) => farApart(world, each, at)))
      const isOut = doorsFrom(end.cell) < doorsFrom(start)
      const worth =
        Math.round((away / unitsPerTile) * FAR_PER_TILE) -
        Math.round(end.seems * EFFORT) +
        (isOut ? liking * FAR_PER_TILE : 0)
      return { end, worth }
    })
  const best = Math.max(...ends.map(({ worth }) => worth))
  const good = ends.filter(({ worth }) => worth >= best - FAR_PER_TILE)
  if (good.length === 0) return setOff(mouse, [])
  const { value, random } = randomBelow(mouse.random, good.length)
  const way = wayTo(floor, good[value].end)
  return setOff(mouse, way, { random, flees: true })
}

/** It runs a bit, by itself, along the walls of the room that it is in. */
const scurry = (
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  { mouse: { runs } }: Config,
): Mouse => {
  const { cells, cellAt } = floor
  const start = cellAt(mouse.place)
  const { room } = cells[start]
  const all = reachedFrom(
    ...([floor, doors, start, [], 0, runs.to * FAR_PER_TILE] as const),
  ).filter(({ cell }) => cells[cell].room === room && !cells[cell].door)
  const far = all.filter((end) => end.far >= runs.from * FAR_PER_TILE)
  const alongWall = far.filter(({ cell }) => cells[cell].isByWall)
  const ends = [alongWall, far, all].find(({ length }) => length > 0)!
  const { value, random } = randomBelow(mouse.random, ends.length)
  return setOff(mouse, wayTo(floor, ends[value]), { random })
}

/** Straight to the far end of the street, or null once it is there. */
export const runOff = (
  world: World,
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  config: Config,
): Mouse | null => {
  const end = floor.cellAt(world.wayOut!)
  const { x, y } = floor.cells[end].at
  const last = mouse.way?.at(-1)
  if (last?.x === x && last.y === y) return run(floor, doors, mouse, config)
  const start = floor.cellAt(mouse.place)
  const way = reachedFrom(floor, doors, start, [], 0, Infinity).find(
    ({ cell }) => cell === end,
  )
  if (start === end || !way) return null
  return setOff(mouse, wayTo(floor, way), { flees: true })
}

/** Where one is who has gone so far along a way, and what is left of it. */
export const goAlong = (
  from: Place,
  corners: readonly Place[],
  speed: number,
): Readonly<{ place: Place; way: readonly Place[] }> => {
  let [place, way, left] = [from, corners, speed]
  while (left > 0 && way.length > 0) {
    const [corner, ...others] = way
    const isNextStep = isOverStairs(place, corner)
    const far = isNextStep ? 0 : distance(place, corner)
    if (far <= left) {
      ;[place, way, left] = [corner, others, isNextStep ? 0 : left - far]
      continue
    }
    const share = left / far
    place = {
      x: place.x + Math.round((corner.x - place.x) * share),
      y: place.y + Math.round((corner.y - place.y) * share),
    }
    left = 0
  }
  return { place, way }
}

/** The mouse, which runs so far along its way. Then it sits down. */
export const run = (
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  config: Config,
): Mouse => {
  const { speed, fleeSpeed, sits, breath } = config.mouse
  const sitDown = (change: Partial<Mouse>): Mouse => {
    const { way: _, ...sitting } = mouse
    void _
    const drawn = numberIn(mouse.flees ? breath : sits, mouse.random)
    const { value, random } = drawn
    return { ...sitting, ...change, random, sits: value }
  }
  const { place, way } = goAlong(
    ...([
      mouse.place,
      mouse.way ?? [],
      mouse.flees ? fleeSpeed : speed,
    ] as const),
  )
  // A door has been shut before its nose.
  if (isShut(floor, doors, place)) return sitDown({})
  return way.length > 0 ? { ...mouse, place, way } : sitDown({ place })
}

export const isShut = (
  { cells, cellAt }: Floor,
  doors: GameState["doors"],
  place: Place,
) => {
  const { door } = cells[cellAt(place)]
  return door !== undefined && !doors[door]
}

/** One that a door has been shut on slips out under it, on the side that it was running to. */
export const slipOut = ({ cells }: Floor, { way, ...mouse }: Mouse): Mouse => {
  const to = way?.at(-1) ?? mouse.place
  const [nearest] = cells
    .filter(({ door }) => door === undefined)
    .map(({ at }) => ({
      at,
      far: 3 * distance(at, mouse.place) + distance(at, to),
    }))
    .toSorted((one, other) => one.far - other.far)
  return { ...mouse, place: nearest.at, sits: 1 }
}

/** To beside somebody, where it sits up, by the best way. It never goes outside for them. */
const follow = (
  world: World,
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  to: Place,
  config: Config,
): Mouse => {
  const { trevor, unitsPerTile } = config
  if (distance(mouse.place, to) <= trevor.besideTiles * unitsPerTile)
    return setOff(mouse, [])
  const end = mouse.way?.at(-1)
  if (end && distance(end, to) <= unitsPerTile)
    return run(floor, doors, mouse, config)
  const most = 2 * trevor.followsTiles * FAR_PER_TILE
  const start = floor.cellAt(mouse.place)
  const farFrom = ({ cell }: Reached) => distance(floor.cells[cell].at, to)
  const [nearest] = reachedFrom(floor, doors, start, [], 0, most)
    .filter(({ cell }) => {
      const { at, door } = floor.cells[cell]
      return !door && !isInStreet(world, at)
    })
    .toSorted((one, other) => farFrom(one) - farFrom(other))
  const way = nearest ? wayTo(floor, nearest) : []
  const next = setOff(mouse, way)
  return way.length > 0 ? run(floor, doors, next, config) : next
}

/** Where the players are who frighten it, with no wall or shut door between. */
export const nearTo = (
  world: World,
  { players, doors }: Pick<GameState, "players" | "doors">,
  place: Place,
  { mouse: { frightTiles }, unitsPerTile }: Config,
): Place[] => {
  const near = players
    .filter(isAbout)
    .map((player) => player.place)
    .filter((each) => distance(each, place) <= frightTiles * unitsPerTile)
  if (near.length === 0) return near
  const seen = roomsInView(world, doors, roomAt(world, place))
  return near.filter((each) => seen.includes(roomAt(world, each)))
}

/**
 * The mouse after a step, given where players are by its end and which doors are open,
 * or null once it has run off down the street.
 */
export const stepMouse = (
  world: World,
  { players, doors }: Pick<GameState, "players" | "doors">,
  mouse: Mouse,
  config: Config,
): Mouse | null => {
  const floor = floorOf(world, config)
  if (isShut(floor, doors, mouse.place)) return slipOut(floor, mouse)
  const { way, flees, place } = mouse
  if (isInStreet(world, place))
    return runOff(world, floor, doors, mouse, config)
  // It goes where it was fleeing to, and gets its breath back, whoever is near.
  if (way && flees) return run(floor, doors, mouse, config)
  if (flees && mouse.sits > 1) return { ...mouse, sits: mouse.sits - 1 }
  const near = nearTo(world, { players, doors }, place, config)
  if (near.length > 0) return flee(world, floor, doors, mouse, near, config)
  return goOn(floor, doors, mouse, config)
}

/** What it does with nobody to mind: it runs on, sits on, or runs a bit along the walls. */
const goOn = (
  floor: Floor,
  doors: GameState["doors"],
  mouse: Mouse,
  config: Config,
): Mouse => {
  if (mouse.way) return run(floor, doors, mouse, config)
  if (mouse.sits > 1) return { ...mouse, sits: mouse.sits - 1 }
  return scurry(floor, doors, mouse, config)
}

/**
 * The same for one that is tame. It runs only from who runs near it, as any mouse does
 * from everybody, and else comes to the nearest player that it sees. `before` are the
 * players as the step began.
 */
export const stepTame = (
  world: World,
  before: GameState["players"],
  { players, doors }: Pick<GameState, "players" | "doors">,
  mouse: Mouse,
  config: Config,
): Mouse | null => {
  const { way, flees, place, sits } = mouse
  const isBusy = flees && (way !== undefined || sits > 1)
  const floor = floorOf(world, config)
  if (isBusy || isShut(floor, doors, place) || isInStreet(world, place))
    return stepMouse(world, { players, doors }, mouse, config)
  const runners = players.filter((player) => {
    const was = before.find(({ id }) => id === player.id)?.place ?? player.place
    // A bit more than who walks, for what is rounded
    return distance(was, player.place) > 1.1 * config.playerSpeed
  })
  const near = nearTo(world, { players: runners, doors }, place, config)
  if (near.length > 0) return flee(world, floor, doors, mouse, near, config)
  const { flees: _, ...calm } = mouse
  void _
  const seen = roomsInView(world, doors, roomAt(world, place))
  const within = config.trevor.followsTiles * config.unitsPerTile
  const [leader] = players
    .filter(isAbout)
    .map((player) => player.place)
    .filter(
      (each) =>
        distance(each, place) <= within && seen.includes(roomAt(world, each)),
    )
    .toSorted((one, other) => distance(one, place) - distance(other, place))
  return leader
    ? follow(world, floor, doors, calm, leader, config)
    : goOn(floor, doors, calm, config)
}
