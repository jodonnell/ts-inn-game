import { isNight } from "./bedtime"
import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { isBoardedUp } from "./doors"
import { isRubbish, kindOf } from "./litter"
import { nearestSays } from "./mouseOut"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  isShut,
  reachedFrom,
  wayTo,
  type Floor,
} from "./scurrying"
import type { GameState, Skunk, Whereabouts } from "./state"
import { frontDoorOf } from "./visitor"
import { distance, isInStreet, type Place, type World } from "./world"

/*
 * On some later day a skunk comes up the street and sits down by the front door. It does
 * nothing to anybody who goes past in peace. It is there for the rubbish: whoever has a
 * bag of that in hand, or something else that somebody has left to eat, is followed, at
 * its own pace, and so it can be led off to the end of the street. There it is gone for
 * good. If nobody does, it leaves by itself in the evening.
 */

/** Whether it is so late that it would only leave again. */
const isLate = (state: GameState, config: Config) =>
  timeOf(state, config) % MINUTES_PER_DAY >= config.skunk.leavesAt

/** The bins, with something in one of them if there is nothing in any, nor a bag about. */
const withFood = (
  world: World,
  { bins, bags, closedRooms }: GameState,
): GameState["bins"] => {
  const isThere =
    Object.keys(bags).length > 0 ||
    Object.values(bins).some((count) => count > 0)
  const room = Object.keys(world.guestRooms).find(
    (each) => Object.hasOwn(bins, each) && !closedRooms.includes(each),
  )
  return isThere || room === undefined ? bins : { ...bins, [room]: 1 }
}

/**
 * The state with a skunk at the end of the street. Nothing changes if there is one, on
 * the first day, in the evening or at night. There is always something to lead it off with.
 */
export const sendSkunk = (
  world: World,
  state: GameState,
  config: Config = CONFIG,
): GameState => {
  const { wayOut } = world
  if (!wayOut || !frontDoorOf(world) || state.skunk) return state
  if (state.playFrom === null || isNight(state) || isLate(state, config))
    return state
  if (dayOf(timeOf(state, config), config) < 1) return state
  return {
    ...state,
    bins: withFood(world, state),
    skunk: { place: { ...wayOut }, does: "comes", since: state.step },
  }
}

type Around = Readonly<{
  world: World
  state: GameState
  floor: Floor
  config: Config
}>

/** The skunk as it begins to do something else. */
const begin = (
  { place }: Skunk,
  does: Skunk["does"],
  since: number,
  more: Partial<Skunk> = {},
): Skunk => ({ place, does, since, ...more })

const waysFrom = (
  floor: Floor,
  doors: GameState["doors"],
  place: Place,
  far = Infinity,
) => reachedFrom(floor, doors, floor.cellAt(place), [], 0, far, 0)

/** The way to its place by the front door, from the end of the street, and on from there. */
const wayHome = ({ world, state, floor, config }: Around, from: Place) => {
  const { to } = frontDoorOf(world)!
  const mat = world.rooms[to.room].markers[to.marker]
  const near = config.skunk.sitsTiles * config.unitsPerTile
  // The first it gets to on its way in, so that it leaves the mat free
  const home = waysFrom(floor, {}, world.wayOut!).find(
    ({ cell }) => distance(floor.cells[cell].at, mat) <= near,
  )
  const way = waysFrom(floor, state.doors, from).find(
    ({ cell }) => cell === home?.cell,
  )
  return way ? wayTo(floor, way) : []
}

/** Where there is something to eat: in somebody's hands, or on a floor. */
const foodIn = (world: World, state: GameState): readonly Place[] => {
  const all = Object.entries<Whereabouts>({ ...state.litter, ...state.bags })
  return all.flatMap(([id, at]) => {
    const isFood =
      Object.hasOwn(state.bags, id) || isRubbishIn(world, state, id)
    if (!isFood) return []
    if (at.kind === "floor") return [{ x: at.x, y: at.y }]
    if (at.kind !== "carried") return []
    return state.players
      .filter((player) => player.id === at.by)
      .map(({ place }) => place)
  })
}
const isRubbishIn = (world: World, state: GameState, id: string) =>
  isRubbish(kindOf(world, state, id))

/** The way to the nearest that it smells, up to a little before it, if there is any. */
const wayToFood = (
  { world, state, floor, config }: Around,
  { place }: Skunk,
): readonly Place[] | null => {
  const { smellsTiles, staysTiles } = config.skunk
  const food = foodIn(world, state)
  if (food.length === 0) return null
  const cells = new Set(food.map((each) => floor.cellAt(each)))
  const far = smellsTiles * FAR_PER_TILE
  const end = waysFrom(floor, state.doors, place, far).find(({ cell }) =>
    cells.has(cell),
  )
  if (!end) return null
  let near = end
  while (near.from && end.far - near.far < staysTiles * FAR_PER_TILE)
    near = near.from
  return wayTo(floor, near)
}

const walkOn = (
  { floor, state: { doors } }: Around,
  skunk: Skunk,
  speed: number,
): Skunk => {
  const { way: before = [], ...stays } = skunk
  const { place, way } = goAlong(skunk.place, before, speed)
  if (isShut(floor, doors, place)) return stays
  return { ...stays, place, ...(way.length > 0 && { way }) }
}

/** What it does while nobody bothers it. */
const act = (around: Around, skunk: Skunk): Skunk => {
  const { state, config } = around
  const { step } = state
  const { speed, followSpeed, looksSteps } = config.skunk
  const { does, since, way } = skunk
  const pace = does === "follows" ? followSpeed : speed
  if ((step - since) % looksSteps !== 0 && (way || does === "sits"))
    return walkOn(around, skunk, pace)
  const { way: _, ...stands } = skunk
  void _
  const toFood = wayToFood(around, skunk)
  if (toFood) {
    const follows = does === "follows" ? stands : begin(skunk, "follows", step)
    const next = toFood.length > 0 ? { ...follows, way: toFood } : follows
    return walkOn(around, next, followSpeed)
  }
  // It stays where it has been led to, but for the street.
  const home = isInStreet(around.world, skunk.place)
    ? wayHome(around, skunk.place)
    : []
  if (home.length === 0)
    return does === "sits" ? stands : begin(skunk, "sits", step)
  const comes = does === "comes" ? stands : begin(skunk, "comes", step)
  return walkOn(around, { ...comes, way: home }, speed)
}

/** All doors open that it can open as it leaves: all but those that are boarded up. */
const allOpen = (world: World, state: GameState): GameState["doors"] =>
  Object.fromEntries(
    Object.keys(state.doors).map((id) => [id, !isBoardedUp(world, state, id)]),
  )

/** The state as it goes on out of the inn, without it once it is at the end of the street. */
const leave = (around: Around, skunk: Skunk): Partial<GameState> => {
  const { world, floor, state, config } = around
  const end = floor.cellAt(world.wayOut!)
  const out = waysFrom(floor, allOpen(world, state), skunk.place).find(
    ({ cell }) => cell === end,
  )
  const way = skunk.way ?? (out ? wayTo(floor, out) : [])
  const next = goAlong(skunk.place, way, config.skunk.speed)
  if (next.way.length === 0) return { skunk: undefined }
  const { door } = floor.cells[floor.cellAt(next.place)]
  return {
    skunk: { ...skunk, ...next },
    ...(door !== undefined &&
      !state.doors[door] && { doors: { ...state.doors, [door]: true } }),
  }
}

/** Out of a doorway that is shut on it, on the side that it is nearer to. */
const shove = (floor: Floor, { way: _, ...skunk }: Skunk): Skunk => {
  void _
  const [nearest] = floor.cells
    .filter(({ door }) => door === undefined)
    .toSorted(
      (one, other) =>
        distance(one.at, skunk.place) - distance(other.at, skunk.place),
    )
  return { ...skunk, place: nearest.at }
}

/** The state without it. */
const withoutSkunk = ({ skunk: _, ...state }: GameState): GameState => {
  void _
  return state
}

/** The state at the end of a step, with what the skunk does in it. */
export const stepSkunk = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { skunk, step, doors, players } = state
  if (!skunk) return state
  if (isNight(state)) return withoutSkunk(state)
  const floor = floorOf(world, config)
  const around = { world, state, floor, config }
  if (skunk.does === "leaves") {
    const left = { ...state, ...leave(around, skunk) }
    return left.skunk ? left : withoutSkunk(left)
  }
  if (isLate(state, config))
    return { ...state, skunk: begin(skunk, "leaves", step) }
  if (isShut(floor, doors, skunk.place))
    return { ...state, skunk: shove(floor, skunk) }
  const next = act(around, skunk)
  const isOff =
    next.does === "follows" &&
    distance(next.place, world.wayOut!) <=
      config.skunk.offTiles * config.unitsPerTile
  if (!isOff) return next === skunk ? state : { ...state, skunk: next }
  return {
    ...state,
    skunk: begin(next, "leaves", step),
    players: nearestSays(players, next.place, "goodSkunk", step),
  }
}
