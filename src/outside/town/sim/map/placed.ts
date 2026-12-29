import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import type { TownMap } from "../place"
import { isInPiece } from "./places"
import {
  BLOCKS,
  FOREST_MOVES,
  MAKES_ROOM,
  movesIn,
  TWISTED_TOWN,
  WORLD,
  worldAreas,
} from "./twisted"

const TILE = 3200
type Has = Readonly<{ x: number; y: number; width?: number; height?: number }>

/** The map of the plan with each block, and all that is in it, where this id has it. */
export const placedOn = (plan: TownMap, id: TwistedId): TownMap => {
  const moves = movesIn(id)
  const areas = worldAreas(id)
  const from = TWISTED_TOWN.twists!.from * TILE
  /** How far what is there is moved, or null if it is nowhere in this town. */
  const moveOf = ({ x, y, width = 0, height = 0 }: Has) => {
    const middle = { x: (x + width / 2) / TILE, y: (y + height / 2) / TILE }
    if (middle.x * TILE >= from) return FOREST_MOVES
    const block = BLOCKS.findIndex(({ area }) => isInPiece(area, middle))
    return block < 0 ? null : moves[block]
  }
  const by = <T extends Has>(
    what: T,
    move: Readonly<{ x: number; y: number }>,
  ) => ({
    ...what,
    ...{ x: what.x + move.x * TILE, y: what.y + move.y * TILE },
  })
  const moved = <T extends Has>(all: readonly T[]): readonly T[] =>
    all.flatMap((each) => {
      const move = moveOf(each)
      return move ? [by(each, move)] : []
    })
  const isInRoom = ({ x, y, width, height }: Required<Has>) => {
    const [mx, my] = [x + width / 2, y + height / 2]
    const about = MAKES_ROOM * TILE
    return areas.some(
      (area) =>
        mx > area.x - about &&
        my > area.y - about &&
        mx < area.x + area.width + about &&
        my < area.y + area.height + about,
    )
  }
  const things = plan.things.flatMap((thing) => {
    const move = moveOf(thing)
    if (!move) return []
    const there = by(thing, move)
    const isGone =
      move === FOREST_MOVES && thing.kind === "pine" && isInRoom(there)
    return isGone ? [] : [there]
  })
  const home = moveOf(plan.home.door)!
  return {
    ...{ ...plan, id, things },
    size: { width: WORLD * TILE, height: WORLD * TILE },
    buildings: plan.buildings.flatMap((building) => {
      const move = moveOf(building.area)
      if (!move) return []
      const area = by(building.area, move)
      const doorways = building.doorways.map((each) => by(each, move))
      return [{ ...building, area, doorways }]
    }),
    spots: moved(plan.spots),
    ...(plan.pumps && {
      pumps: plan.pumps.flatMap((pump) => {
        const move = moveOf(pump)
        return move ? [{ ...by(pump, move), noise: by(pump.noise, move) }] : []
      }),
    }),
    ...(plan.cars && {
      cars: plan.cars.flatMap((car) => {
        const move = moveOf(car)
        return move ? [{ ...by(car, move), cap: by(car.cap, move) }] : []
      }),
    }),
    dens: moved(plan.dens),
    parts: plan.parts.flatMap((part) => {
      const move = moveOf(part.area)
      return move ? [{ ...part, area: by(part.area, move) }] : []
    }),
    people: Object.fromEntries(
      Object.entries(plan.people).map(([who, at]) => {
        const move = moveOf(at)
        return [who, move ? by(at, move) : at]
      }),
    ) as TownMap["people"],
    home: {
      door: by(plan.home.door, home),
      starts: plan.home.starts.map((each) => by(each, home)),
    },
    lamps: moved(plan.lamps),
  }
}
