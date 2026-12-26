import { CONFIG } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { floorOf } from "@/src/sim/scurrying"
import { isOverStairs } from "@/src/sim/stairs"
import { isStuckIn } from "@/src/sim/walking"
import {
  distance,
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"

/*
 * How the players of the count get about: from cell to cell of the floor that the mouse
 * runs on, wherever a person fits, and through shut doors too, as they open them on the way.
 * An inn that grows is another world, with ways of its own.
 */

/** Something to stand beside, and the room to do that in. */
export type Spot = Readonly<{ room: string; at: Rect }>

/** A place between cells, and the cell to go there from. */
type Finer = Readonly<{ cell: number; place: Place }>

export type Ways = ReturnType<typeof waysIn>
const laid = new WeakMap<World, Ways>()
/** The ways of an inn, worked out once. */
export const waysOf = (inn: World): Ways => {
  const ways = laid.get(inn) ?? waysIn(inn)
  laid.set(inn, ways)
  return ways
}

/** How far it is to where nobody gets. */
export const NOWHERE = 65535
/** For so many places it is kept how far everything is from them. */
const MOST_KNOWN = 3000

const waysIn = (inn: World) => {
  const FLOOR = floorOf(inn, CONFIG)
  const { cells, beside } = FLOOR
  const OPEN = Object.fromEntries(
    Object.values(inn.rooms).flatMap(({ doors }) =>
      doors.map(({ id }) => [id, true] as const),
    ),
  )
  const FITS = cells.map(({ at }) => !isStuckIn(inn, OPEN, at, CONFIG))
  const numberAt = new Map(cells.map(({ at }, i) => [`${at.x} ${at.y}`, i]))
  const fitsAt = (x: number, y: number) => {
    const cell = numberAt.get(`${x} ${y}`)
    return cell !== undefined && FITS[cell]
  }
  /** The cells next to each that a person can walk to in a straight line, around no corner. */
  const NEXT = cells.map(({ at }, from) =>
    FITS[from]
      ? beside[from].filter(({ to, far }) => {
          const there = cells[to].at
          // Nobody cuts a corner where stairs go on in the room above or below.
          if (isOverStairs(at, there)) return FITS[to] && far === 10
          return FITS[to] && fitsAt(at.x, there.y) && fitsAt(there.x, at.y)
        })
      : [],
  )

  /** How far it is from every cell to one, in tenths of a cell. */
  const known = new Map<number, Uint16Array>()
  const farFrom = (end: number): Uint16Array => {
    const before = known.get(end)
    if (before) return before
    const far = new Uint16Array(cells.length).fill(NOWHERE)
    far[end] = 0
    // All ways are 10 or 14 long, so those reached are looked at in the order of how far
    const rings: number[][] = [[end]]
    for (let ring = 0; ring < rings.length; ring += 1)
      for (const cell of rings[ring] ?? []) {
        if (far[cell] !== ring) continue
        for (const { to, far: more } of NEXT[cell])
          if (ring + more < far[to]) {
            far[to] = ring + more
            ;(rings[ring + more] ??= []).push(to)
          }
      }
    if (known.size >= MOST_KNOWN) known.clear()
    known.set(end, far)
    return far
  }

  const fitting = cells.flatMap((_, i) => (NEXT[i].length > 0 ? [i] : []))
  /** The cell nearest to a place where a person fits, in the same room if there is any. */
  const cellNear = (place: Place): number => {
    const direct = FLOOR.cellAt(place)
    if (NEXT[direct].length > 0 && distance(cells[direct].at, place) < 3200)
      return direct
    const room = findRoom(inn, place)
    const cost = (cell: number) =>
      distance(cells[cell].at, place) + (cells[cell].room === room ? 0 : 1e6)
    return fitting.reduce((best, cell) =>
      cost(cell) < cost(best) ? cell : best,
    )
  }

  const reached = new Map<string, readonly number[]>()
  /** The cells from which something is in reach. */
  const cellsBy = ({ room, at }: Spot): readonly number[] => {
    const key = `${room} ${at.x} ${at.y} ${at.width} ${at.height}`
    const before = reached.get(key)
    if (before) return before
    const found = fitting.filter(
      (cell) =>
        !cells[cell].door &&
        roomAt(inn, cells[cell].at) === room &&
        isInReach(cells[cell].at, at, CONFIG),
    )
    // What moves about would fill it.
    if (reached.size < 20_000) reached.set(key, found)
    return found
  }

  /** From so many cells whatever is there can be told from what is beside it. */
  const ENOUGH = 8
  const finer = new Map<string, readonly Finer[]>()
  /**
   * The places from which a small thing is in reach that hardly any cell is near enough to,
   * such as the phone on its counter or a key among others, each with the cell to go there
   * from.
   */
  const placesBy = (spot: Spot): readonly Finer[] => {
    const { room, at } = spot
    if (cellsBy(spot).length > ENOUGH) return []
    const key = `${room} ${at.x} ${at.y} ${at.width} ${at.height}`
    const found = finer.get(key) ?? findPlacesBy(spot)
    if (finer.size < 2000) finer.set(key, found)
    return found
  }
  const findPlacesBy = ({ room, at }: Spot): readonly Finer[] => {
    const near = { ...CONFIG, reach: 2 * CONFIG.reach }
    const steps = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200]
    return (
      fitting
        .filter(
          (cell) =>
            !cells[cell].door &&
            roomAt(inn, cells[cell].at) === room &&
            isInReach(cells[cell].at, at, near),
        )
        .flatMap((cell) =>
          steps.flatMap((dx) =>
            steps.map((dy) => ({
              ...{ cell },
              place: { x: cells[cell].at.x + dx, y: cells[cell].at.y + dy },
            })),
          ),
        )
        .filter(
          ({ place }) =>
            !isStuckIn(inn, OPEN, place, CONFIG) &&
            isInReach(place, at, CONFIG),
        )
        // As near as they get, for some to spare: nobody stops to the pixel
        .toSorted(
          (one, other) =>
            distance(one.place, middleOf(at)) -
            distance(other.place, middleOf(at)),
        )
    )
  }

  /** The cells on the shortest way from one to another, without the first. */
  const wayFrom = (start: number, end: number): readonly number[] => {
    const far = farFrom(end)
    const way: number[] = []
    if (far[start] === NOWHERE) return way
    for (let at = start; at !== end; way.push(at))
      at = NEXT[at].reduce(
        (best, { to, far: more }) =>
          far[to] + more < best.far ? { to, far: far[to] + more } : best,
        { to: at, far: Infinity },
      ).to
    return way
  }

  const placeOfCell = (cell: number): Place => cells[cell].at
  /** The door in whose doorway a cell is, by its id. */
  const doorOfCell = (cell: number): string | undefined => cells[cell].door

  /** The cell of a room that is furthest from all its furniture and doors, to stand at. */
  const cellAsideIn = (room: string): Spot => {
    const { furniture, doors } = inn.rooms[room]
    const own = fitting.filter((cell) => roomAt(inn, cells[cell].at) === room)
    const clear = (cell: number) =>
      Math.min(
        ...[...furniture, ...doors].map((each) =>
          distance(cells[cell].at, middleOf(each)),
        ),
      )
    const [aside] = own.toSorted((one, other) => clear(other) - clear(one))
    return { room, at: { ...cells[aside].at, width: 0, height: 0 } }
  }

  return {
    ...{ farFrom, cellNear, cellsBy, placesBy, wayFrom, cellAsideIn },
    ...{ placeOfCell, doorOfCell, OPEN },
  }
}
