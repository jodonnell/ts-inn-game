import { isNight } from "./bedtime"
import { playStepAt, timeOf } from "./clock"
import type { Config } from "./config"
import { doorOf } from "./doors"
import { allOpen, upToDoor, waysFrom } from "./goose"
import { isInSuite } from "./intruding"
import { patchAt, withPatch } from "./mud"
import { numberIn } from "./random"
import {
  floorOf,
  goAlong,
  isShut,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import type { Dog, GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { weatherIn } from "./weather"
import { distance, isInStreet, type Place, type World } from "./world"

/*
 * Some guests bring their dog, who is enormous, and friendly to everybody. He keeps by his
 * owner until they have settled in, and then rests in their room for as long as its door
 * is open. He can't stand a shut one. He goes up to any that is in his way, and barks at it
 * until somebody opens it, or he has got it open himself. So he is never shut in or out for
 * good. His owner knows him, and leaves doors open behind them. With them he leaves the
 * inn, or after them by himself.
 *
 * He goes about on the floor of the mouse and the goose: see scurrying.ts.
 */

const DOG = { id: "dog" }

type Around = Readonly<{
  world: World
  state: GameState
  floor: Floor
  config: Config
}>

/**
 * The state with a dog beside this guest, who has brought him in from outside: his paws
 * are muddy. This is how to have one at any time.
 */
export const bringDog = (state: GameState, owner: string): GameState => {
  const guest = state.guests.find(({ id }) => id === owner)
  if (!guest || state.dog) return state
  const { dogAt: _, ...troubles } = state.troubles
  void _
  return {
    ...state,
    troubles,
    dog: {
      ...{ place: guest.place, owner, random: troubles.random },
      ...{ does: "heels", sinceMud: 0 },
    },
  }
}

/** The state in which who has just come in from the street may have one with them. */
const stepArrival = (
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { dogAt } = state.troubles
  const isDue = dogAt !== undefined && timeOf(state, config) >= dogAt
  if (!isDue || state.arrivals.came === before.arrivals.came) return state
  const owner = state.guests.findLast(({ cameLater }) => cameLater)
  return owner ? bringDog(state, owner.id) : state
}

/** The dog as he begins to do something else, with nothing left of what he did. */
const begin = (
  { place, owner, random, paws, sinceMud }: Dog,
  does: Dog["does"],
  more: Partial<Dog> = {},
): Dog => ({
  ...{ place, owner, random, does, sinceMud },
  ...(paws !== undefined && { paws }),
  ...more,
})

/** What he has done in a step. */
type Did = Readonly<{
  dog: Dog
  /** The door that he has got open. */
  opens?: string
  /** He is where he was going, or no way leads there. */
  is?: "there" | "lost"
}>

const withoutWay = ({ way: _, ...dog }: Dog): Dog => {
  void _
  return dog
}
const quiet = ({ barks: _, ...dog }: Dog): Dog => {
  void _
  return dog
}

/** He goes on along his way, and stops where a door has been shut on it. */
const walkOn = (
  { floor, state: { doors } }: Around,
  dog: Dog,
  speed: number,
): Did => {
  const { place, way } = goAlong(dog.place, dog.way ?? [], speed)
  if (isShut(floor, doors, place)) return { dog: withoutWay(dog) }
  const { way: _, ...on } = dog
  void _
  return { dog: { ...on, place, ...(way.length > 0 && { way }) } }
}

/** A step of his way to a place, or of barking at a shut door that is on it. */
const goTo = (
  around: Around,
  dog: Dog,
  goal: Place,
  speed = around.config.dog.speed,
): Did => {
  const { world, floor, state, config } = around
  const { step, doors } = state
  const { looksSteps, opensAfter } = config.dog
  const end = floor.cellAt(goal)
  if (floor.cellAt(dog.place) === end)
    return { dog: quiet(withoutWay(dog)), is: "there" }
  const { barks } = dog
  const isToLook = step % looksSteps === 0
  if (barks && !doors[barks.door]) {
    if (step - barks.since >= opensAfter)
      return { dog: quiet(dog), opens: barks.door }
    if (!isToLook) return { dog }
  }
  if (!barks && dog.way && !isToLook) return walkOn(around, dog, speed)
  const isEnd = ({ cell }: Reached) => cell === end
  const open = waysFrom(floor, doors, dog.place).find(isEnd)
  if (open)
    return walkOn(around, { ...quiet(dog), way: wayTo(floor, open) }, speed)
  const any = waysFrom(floor, allOpen(world, state), dog.place).find(isEnd)
  if (!any) return { dog: quiet(withoutWay(dog)), is: "lost" }
  const { way, door } = upToDoor(floor, doors, any)
  if (door === undefined || way.from !== undefined)
    return walkOn(around, { ...quiet(dog), way: wayTo(floor, way) }, speed)
  if (barks?.door === door) return { dog }
  return { dog: { ...withoutWay(dog), barks: { door, since: step } } }
}

/** He keeps by somebody, and hurries after them if they are far. He never stops in a doorway. */
const keepBy = (around: Around, dog: Dog, place: Place): Dog | Did => {
  const { floor, config } = around
  const { besideTiles, hurriesTiles, besideSpeed, speed } = config.dog
  const far = distance(dog.place, place) / config.unitsPerTile
  const isInDoorway = floor.cells[floor.cellAt(dog.place)].door !== undefined
  if (far <= besideTiles && !isInDoorway) return quiet(withoutWay(dog))
  return goTo(around, dog, place, far > hurriesTiles ? speed : besideSpeed)
}

/** Where he rests, or null if his owner has no room. */
const homeOf = (world: World, { room }: Guest): Place | null =>
  room === null ? null : world.guestRooms[room].guestDestination

const rest = ({ state, config }: Around, dog: Dog): Dog => {
  const { value, random } = numberIn(config.dog.rests, dog.random)
  const now = Math.floor(timeOf(state, config))
  return begin(dog, "rests", { random, until: now + value })
}

/** What he does in a step for as long as his owner stays, or null once he has gone. */
const act = (
  around: Around,
  dog: Dog,
  owner: Guest | undefined,
): Did | null => {
  const { world, state, config } = around
  if (!owner) {
    const did = goTo(
      around,
      dog.does === "leaves" ? dog : begin(dog, "leaves"),
      world.wayOut ?? dog.place,
    )
    return did.is ? null : did
  }
  const home = homeOf(world, owner)
  if (!home || !isStayingOn(owner)) {
    const heels = dog.does === "heels" ? dog : begin(dog, "heels")
    const did = keepBy(around, heels, owner.place)
    return "dog" in did ? did : { dog: did }
  }
  const room = owner.room!
  const isOpen = state.doors[doorOf(world, room)?.id ?? ""]
  switch (dog.does) {
    case "heels":
    case "leaves":
      return { dog: begin(dog, "homes") }
    case "homes": {
      const did = goTo(around, dog, home)
      return did.is ? { dog: rest(around, did.dog) } : did
    }
    case "rests": {
      const isOver = timeOf(state, config) >= (dog.until ?? 0)
      return isOpen && !isOver ? { dog } : { dog: begin(dog, "roams") }
    }
    case "roams": {
      // Out of the room, or at least to its door
      if (isOpen) return { dog: begin(dog, "homes") }
      const did = goTo(around, dog, world.guestRooms[room].hallwayEntrance)
      return did.is ? { dog: begin(did.dog, "homes") } : did
    }
  }
}

/** Out of a doorway that is shut on him, or of a room that has been boarded up. */
const freed = ({ world, floor, state }: Around, dog: Dog): Dog => {
  const closed = state.closedRooms.find((room) =>
    isInSuite(world, room, dog.place),
  )
  if (closed !== undefined)
    return begin(
      { ...dog, place: world.guestRooms[closed].hallwayEntrance },
      "homes",
    )
  if (!isShut(floor, state.doors, dog.place)) return dog
  const [nearest] = floor.cells
    .filter(({ door }) => door === undefined)
    .map(({ at }) => ({ at, far: distance(at, dog.place) }))
    .toSorted((one, other) => one.far - other.far)
  return { ...withoutWay(dog), place: nearest.at }
}

/** What his paws leave on the floor, on his way from a place: none in a doorway or outside. */
const leaveMud = (
  { world, floor, state, config }: Around,
  from: Place,
  dog: Dog,
): Pick<GameState, "mud" | "dog"> => {
  const { step, mud } = state
  const { paws, pawsEvery } = config.dog
  if (isInStreet(world, dog.place)) return { mud, dog }
  if (isInStreet(world, from)) {
    const isWet = weatherIn(state, config)(playStepAt(state)) > 0
    return { mud, dog: { ...dog, paws: isWet ? paws.wet : paws.dry } }
  }
  const { paws: left, ...clean } = dog
  if (left === undefined) return { mud, dog }
  const sinceMud = dog.sinceMud + Math.round(distance(from, dog.place))
  const isInDoorway = floor.cells[floor.cellAt(dog.place)].door !== undefined
  if (sinceMud < pawsEvery * config.unitsPerTile || isInDoorway) {
    const most = pawsEvery * config.unitsPerTile
    return { mud, dog: { ...dog, sinceMud: Math.min(most, sinceMud) } }
  }
  return {
    mud: withPatch(mud, patchAt(dog.place, DOG, step, config)),
    dog: { ...clean, sinceMud: 0, ...(left > 1 && { paws: left - 1 }) },
  }
}

/** While the night goes by he sleeps at home, or by his owner. */
const sleep = (around: Around, dog: Dog, owner: Guest): Dog => {
  const { world, state, config } = around
  const home = isStayingOn(owner) ? homeOf(world, owner) : null
  if (!home) return begin({ ...dog, place: owner.place }, "heels")
  const until = Math.floor(timeOf(state, config)) + config.dog.rests.from
  return begin({ ...dog, place: home }, "rests", { until })
}

/** The state at the end of a step, with what the dog does in it, if there is one. */
export const stepDog = (
  world: World,
  before: GameState,
  played: GameState,
  config: Config,
): GameState => {
  const state = stepArrival(before, played, config)
  const { dog: was, ...others } = state
  if (!was) return state
  const around = { world, state, floor: floorOf(world, config), config }
  const owner = state.guests.find(({ id }) => id === was.owner)
  if (isNight(state))
    return owner ? { ...state, dog: sleep(around, was, owner) } : others
  const did = act(around, freed(around, was), owner)
  if (!did) return others
  const { doors } = state
  return {
    ...state,
    ...leaveMud(around, was.place, did.dog),
    ...(did.opens !== undefined && {
      doors: { ...doors, [did.opens]: true },
    }),
  }
}
