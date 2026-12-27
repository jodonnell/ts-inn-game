import { farApart } from "./stairs"
import { bedOf, isAsleep, wayToBed, withBedUnmade } from "./beds"
import { isNight } from "./bedtime"
import { isCatOn } from "./cat"
import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  playStepAt,
  timeOf,
  todayOf,
} from "./clock"
import type { Config } from "./config"
import { doorOf, isBoardedUp, isTouching, shutDoorsBetween } from "./doors"
import type { LineId } from "./dialogue"
import { isInSuite } from "./intruding"
import { withBedSoiled } from "./linen"
import { turnMeters } from "./meters"
import { isBusy } from "./minding"
import { patchAt, withPatch } from "./mud"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { distanceSquared } from "./reach"
import {
  floorOf,
  goAlong,
  isShut,
  upToDoor,
  waysFrom,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import { shared } from "./shared"
import { stormStrengthAt } from "./storm"
import { withoutSaid } from "./speech"
import type { Dog, GameState, Guest, Player } from "./state"
import { isStayingOn } from "./stays"
import {
  distance,
  isInStreet,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * Some guests bring their dog, who is enormous, and friendly to everybody. He keeps by his
 * owner until they have settled in, and then rests in their room for as long as its door
 * is open. He can't stand a shut one. He goes up to any that is in his way, and barks at it
 * until somebody opens it, or he has got it open himself. So he is never shut in or out for
 * good. Whoever hears him bark for long minds it.
 *
 * Now and then he has a look round, and climbs on a bed with nobody in the room, which is
 * to be made or washed after that. A player can stand in his way in a doorway, or call him
 * and lead him about. A walk in the street is all he wants: he sleeps for hours after it.
 *
 * His owner knows him, and leaves doors open behind them. With them he leaves the
 * inn, or after them by himself.
 *
 * He goes about on the floor of the mouse: see scurrying.ts.
 */

const DOG = { id: "dog" }

/** All doors open that he can open: all but those that are boarded up. */
const allOpen = (
  world: World,
  state: GameState,
  config: Config,
): GameState["doors"] =>
  Object.fromEntries(
    Object.keys(state.doors).map((id) => [
      id,
      !isBoardedUp(world, state, id, config),
    ]),
  )

/** How many steps ago he has barked, if that is still seen and heard, or null. */
export const sinceBark = (
  { barks }: Pick<Dog, "barks">,
  step: number,
  { dog: { barks: when } }: Config,
): number | null => {
  if (!barks) return null
  const into = (step - barks.since) % when.every
  const last = when.at.findLast((at) => at <= into)
  return last !== undefined && into - last < when.lasts ? into - last : null
}

/** What a tap by the dog does: it has him come along, */
export type DogTap = Readonly<{ kind: "callDog" }> | LetGoTap
/** or lets him go again. */
type LetGoTap = Readonly<{ kind: "letDogGo" }>

/** The dog, if he is in this room and would come along with a player who isn't leading him. */
export const dogIn = (
  world: World,
  { dog, guests }: Pick<GameState, "dog" | "guests">,
  playerId: string,
  room: string,
  { unitsPerTile }: Config,
): (Rect & Readonly<{ tap: DogTap }>)[] => {
  if (!dog || dog.leader === playerId || roomAt(world, dog.place) !== room)
    return []
  const owner = guests.find(({ id }) => id === dog.owner)
  if (!owner || isOffWithHim(owner)) return []
  const { x, y } = dog.place
  const [width, height] = [unitsPerTile, unitsPerTile]
  const area = { x: x - width / 2, y: y - height / 2, width, height }
  return [{ ...area, tap: { kind: "callDog" } }]
}

export const letGoTapOf = (
  { dog }: Pick<GameState, "dog">,
  playerId: string,
): LetGoTap | null => (dog?.leader === playerId ? { kind: "letDogGo" } : null)

/** A player who calls him, from the step after this one on. */
export const saysCome = (player: Player, step: number): Player => ({
  ...player,
  said: { choice: "comeHereDog", since: step + 1 },
})

/** The state once a player has called him. The last of two who do has him. */
export const callDog = <T extends Pick<GameState, "dog">>(
  when: Pick<GameState, "step" | "playFrom">,
  state: T,
  leader: string,
  config: Config,
): T => {
  if (!state.dog) return state
  const until = Math.ceil(timeOf(when, config)) + config.dog.ledFor
  return { ...state, dog: begin(state.dog, "led", { leader, until }) }
}

export const letDogGo = <T extends Pick<GameState, "dog">>(
  state: T,
  leader: string,
): T =>
  state.dog?.leader === leader
    ? { ...state, dog: begin(state.dog, "homes") }
    : state

/** Whether a guest is on their way out of the inn for good, with their dog. */
const isOffWithHim = ({ plan }: Guest) =>
  plan === "bringKey" || plan === "checkOut" || plan === "leave"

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
  const { dogComesOn: _, ...others } = state
  void _
  return {
    ...others,
    dog: {
      // Numbers of his own from here on
      ...{ place: guest.place, owner, random: state.random },
      ...{ does: "heels", sinceMud: 0 },
    },
  }
}

/** The state from which on the next new guest of the day brings one: the event of a later day. */
export const awaitDog = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({ ...state, dogComesOn: todayOf(state, config) })

/**
 * The state in which who has just come in from the street may have one with them. If nobody
 * comes for the rest of that day, there is none.
 */
const stepArrival = (
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  if (state.dogComesOn === undefined) return state
  const { dogComesOn, ...others } = state
  if (state.dog || todayOf(state, config) > dogComesOn) return others
  // Who came in the step in which it began was too early for him.
  const isNew = state.arrivals.came > before.arrivals.came
  if (!isNew || before.dogComesOn === undefined) return state
  const owner = state.guests.findLast(({ cameLater }) => cameLater)
  return owner ? bringDog(state, owner.id) : state
}

/** Whether a player is there and up. */
const isPresent = ({ away, inBed }: Player) => !away && inBed === undefined

/** The dog as he begins to do something else, with nothing left of what he did. */
const begin = (
  { place, owner, random, paws, sinceMud, content }: Dog,
  does: Dog["does"],
  more: Partial<Dog> = {},
): Dog => ({
  ...{ place, owner, random, does, sinceMud },
  ...(paws !== undefined && { paws }),
  ...(content !== undefined && { content }),
  ...more,
})

/** What he has done in a step. */
type Did = Readonly<{
  dog: Dog
  /** The door that he has got open. */
  opens?: string
  /** The guest room on whose bed he has got. */
  climbs?: string
  /** He is where he was going, or no way leads there, or somebody stands in it. */
  is?: "there" | "lost" | "barred"
}>

const withoutWay = ({ way: _, ...dog }: Dog): Dog => {
  void _
  return dog
}
const quiet = ({ barks: _, ...dog }: Dog): Dog => {
  void _
  return dog
}

/** Whether a player stands in a doorway, who isn't the one that leads him. */
const isBarred = (
  { world, state: { players }, config }: Around,
  { leader }: Dog,
  id: string,
): boolean => {
  const door = Object.values(world.rooms)
    .flatMap(({ doors }) => doors)
    .find((each) => each.id === id)!
  return players.some(
    (player) =>
      player.id !== leader &&
      isPresent(player) &&
      isTouching(door, player.place, config),
  )
}

/**
 * He goes on along his way, and stops where a door has been shut on it, or somebody stands
 * in a doorway: he is far too friendly to push past them.
 */
const walkOn = (around: Around, dog: Dog, speed: number): Did => {
  const {
    floor,
    state: { doors },
  } = around
  const { place, way } = goAlong(dog.place, dog.way ?? [], speed)
  if (isShut(floor, doors, place)) return { dog: withoutWay(dog) }
  const doorAt = (at: Place) => floor.cells[floor.cellAt(at)].door
  const door = doorAt(place)
  if (
    door !== undefined &&
    door !== doorAt(dog.place) &&
    isBarred(around, dog, door)
  )
    return { dog: withoutWay(dog), is: "barred" }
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
  const any = waysFrom(floor, allOpen(world, state, config), dog.place).find(
    isEnd,
  )
  if (!any) return { dog: quiet(withoutWay(dog)), is: "lost" }
  const { way, door } = upToDoor(floor, doors, any)
  if (door === undefined || way.from !== undefined)
    return walkOn(around, { ...quiet(dog), way: wayTo(floor, way) }, speed)
  if (barks?.door === door) return { dog }
  return { dog: { ...withoutWay(dog), barks: { door, since: step } } }
}

/** He keeps by somebody, and hurries after them if they are far. He never stops in a doorway. */
const keepBy = (around: Around, dog: Dog, place: Place): Did => {
  const { floor, config } = around
  const { besideTiles, hurriesTiles, besideSpeed, speed } = config.dog
  const far = distance(dog.place, place) / config.unitsPerTile
  const isInDoorway = floor.cells[floor.cellAt(dog.place)].door !== undefined
  if (far <= besideTiles && !isInDoorway) return { dog: quiet(withoutWay(dog)) }
  return goTo(around, dog, place, far > hurriesTiles ? speed : besideSpeed)
}

/** Where he rests, or null if his owner has no room. */
const homeOf = (world: World, { room }: Guest): Place | null =>
  room === null ? null : world.guestRooms[room].guestDestination

const rest = ({ state, config }: Around, dog: Dog): Dog => {
  const { value, random } = numberIn(config.dog.rests, dog.random)
  const now = Math.floor(timeOf(state, config))
  const { content = 0, ...rested } = dog
  const { sleeps } = config.dog
  const intoDay = minutesIntoDay(now, config)
  const morning =
    intoDay >= sleeps.from ? now - intoDay + MINUTES_PER_DAY + sleeps.until : 0
  const until = Math.max(now + value, content, morning)
  return begin(rested, "rests", { random, until })
}

/** Whether nobody whose room it is is in there, nor the cat, for him to have the bed. */
const isBedFree = (world: World, state: GameState, room: string) =>
  !isCatOn(state, bedOf(world, room)?.id ?? "") &&
  !state.guests.some(
    (guest) => guest.room === room && isInSuite(world, room, guest.place),
  )

/** He gets up to have a look round, in a room that is drawn of those with a free bed. */
const setOut = ({ world, state }: Around, dog: Dog): Dog | null => {
  const rooms = Object.keys(world.guestRooms).filter(
    (room) =>
      !state.closedRooms.includes(room) &&
      state.guests.every(
        (each) => each.id !== dog.owner || each.room !== room,
      ) &&
      isBedFree(world, state, room) &&
      bedOf(world, room),
  )
  if (rooms.length === 0) return null
  const { value, random } = randomBelow(dog.random, rooms.length)
  return begin(dog, "roams", { random, room: rooms[value] })
}

/** A step on his way to a bed, or up on it. */
const goToBed = (around: Around, dog: Dog, room: string): Did => {
  const { world, state, config } = around
  const { doors, closedRooms } = state
  const way = wayToBed(world, doors, room, dog.place, config)
  if (!way || closedRooms.includes(room) || !isBedFree(world, state, room))
    return { dog: begin(dog, "homes") }
  const did = goTo(around, dog, way.beside)
  if (!did.is) return did
  if (did.is !== "there") return { dog: begin(did.dog, "homes") }
  const naps = numberIn(config.dog.naps, dog.random)
  const until = Math.floor(timeOf(state, config)) + naps.value
  const up = { ...did.dog, place: way.down, random: naps.random }
  return { dog: begin(up, "naps", { room, until }), climbs: room }
}

/** A step beside who leads him, for as long as they do. A walk outside is all he wants. */
const beLed = (around: Around, dog: Dog): Did => {
  const { world, state, config } = around
  const { walkSteps, contentFor } = config.dog
  const now = timeOf(state, config)
  const leader = state.players.find(({ id }) => id === dog.leader)
  const isOutside = isInStreet(world, dog.place)
  const hasWalked = (dog.out ?? 0) >= walkSteps
  const isOver = !isOutside && (hasWalked || now >= (dog.until ?? 0))
  if (!leader || !isPresent(leader) || isOver)
    return { dog: begin(dog, "homes") }
  const out = isOutside ? Math.min(walkSteps, (dog.out ?? 0) + 1) : dog.out
  return keepBy(
    around,
    {
      ...dog,
      ...(out !== undefined && { out }),
      ...(out === walkSteps && { content: Math.floor(now) + contentFor }),
    },
    leader.place,
  )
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
    return did.is && did.is !== "barred" ? null : did
  }
  const home = homeOf(world, owner)
  if (dog.does === "led" && !isOffWithHim(owner)) return beLed(around, dog)
  if (!home || !isStayingOn(owner)) {
    const heels = dog.does === "heels" ? dog : begin(dog, "heels")
    return keepBy(around, heels, owner.place)
  }
  const room = owner.room!
  const isOpen = state.doors[doorOf(world, room)?.id ?? ""]
  switch (dog.does) {
    case "heels":
    case "led":
    case "leaves":
      return { dog: begin(dog, "homes") }
    case "homes": {
      const did = goTo(around, dog, home)
      return did.is && did.is !== "barred"
        ? { dog: rest(around, did.dog) }
        : did
    }
    case "rests": {
      const isOver = timeOf(state, config) >= (dog.until ?? 0)
      if (!isOpen) return { dog: begin(dog, "roams") }
      return {
        dog: isOver ? (setOut(around, dog) ?? rest(around, dog)) : dog,
      }
    }
    case "naps": {
      const bed = bedOf(world, dog.room!)
      // Somebody has made it under him, or whose bed it is is back.
      const isMade = !bed || state.fixtures[bed.id].done
      const isOver = timeOf(state, config) >= (dog.until ?? 0)
      const isUp = isMade || isOver || !isBedFree(world, state, dog.room!)
      return { dog: isUp ? begin(dog, "homes") : dog }
    }
    case "roams": {
      if (dog.room !== undefined) return goToBed(around, dog, dog.room)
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

/** Whether a guest hears him bark: they are near, behind two shut doors at most. */
const isInEarshot = (
  { world, state: { doors }, config }: Around,
  dog: Dog,
  { place }: Guest,
) => {
  if (isInStreet(world, place)) return false
  const tiles = config.dog.heardTiles * config.unitsPerTile
  const [here, there] = [dog.place, place].map((at) => roomAt(world, at))
  const shut = shutDoorsBetween(world, doors, here, there)
  return (
    shut !== null &&
    shut <= 2 &&
    distanceSquared(dog.place, place) <= tiles ** 2
  )
}

/** What guests say of him. */
const DOG_LINES = [
  ...(["introducesDog", "thanksForWalk", "hearsDog"] as const),
] as const satisfies readonly LineId[]

/**
 * The guests after what he has done: who hears him bark for long minds it, once a stay,
 * and may wake from it. His owner is used to that, and has something to say of him as they
 * come in with him, and once he has been for a walk.
 */
const reactions = (
  around: Around,
  from: Place,
  was: Dog,
  dog: Dog,
): Pick<GameState, "guests"> & Readonly<{ dog: Dog }> => {
  const { world, state, config } = around
  const { step, guests } = state
  const { barks } = dog
  let { random } = dog
  const isLong = barks && step - barks.since === config.dog.mindsAfter
  const hasWalked = dog.content !== undefined && was.content === undefined
  const isIn = isInStreet(world, from) && !isInStreet(world, dog.place)
  const says = (guest: Guest, line: LineId): Pick<Guest, "says"> | false =>
    !isAsleep(guest) &&
    !isBusy(state, guest, config) && { says: { line, since: step } }
  const next = guests.map((each): Guest => {
    const guest = withoutSaid(each, DOG_LINES, step, config)
    if (guest.id === dog.owner) {
      if (hasWalked && !guest.dogWalked)
        return { ...guest, dogWalked: true, ...says(guest, "thanksForWalk") }
      return isIn && dog.does === "heels" && guest.plan === "comeIn"
        ? { ...guest, ...says(guest, "introducesDog") }
        : guest
    }
    if (!isLong || !isInEarshot(around, dog, guest)) return guest
    if (isAsleep(guest)) {
      const drawn = randomBelow(random, 100)
      random = drawn.random
      if (drawn.value >= config.dog.wakes) return guest
      return {
        ...{ ...guest, doing: { upset: 0 }, heardDog: true },
        ...(guest.hungover && { wantedQuiet: true }),
        says: { line: "hearsDog", since: step },
      }
    }
    if (guest.heardDog) return guest
    return { ...guest, heardDog: true, ...says(guest, "hearsDog") }
  })
  // Who sleeps has been seen to by now, in the step that he goes after.
  const woken = turnMeters({ ...state, guests: shared(guests, next) }, config)
  return { guests: woken, dog: { ...dog, random } }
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
    const isWet = stormStrengthAt(playStepAt(state), config) > 0
    return { mud, dog: { ...dog, paws: isWet ? paws.wet : paws.dry } }
  }
  const { paws: left, ...clean } = dog
  if (left === undefined) return { mud, dog }
  const sinceMud = dog.sinceMud + Math.round(farApart(world, from, dog.place))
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
  if (!state.dog) return state
  const { dog: was, ...others } = state
  const around = { world, state, floor: floorOf(world, config), config }
  const owner = state.guests.find(({ id }) => id === was.owner)
  if (isNight(state))
    return owner ? { ...state, dog: sleep(around, was, owner) } : others
  const did = act(around, freed(around, was), owner)
  if (!did) return others
  const { doors, fixtures, guests } = state
  const { climbs } = did
  const reacted = reactions(around, was.place, was, did.dog)
  const left = leaveMud(around, was.place, reacted.dog)
  return {
    ...{ ...state, ...left, guests: reacted.guests },
    ...(climbs !== undefined && {
      fixtures: guests.some(({ room }) => room === climbs)
        ? withBedUnmade(world, fixtures, climbs)
        : withBedSoiled(world, fixtures, climbs),
      // Always beside it, however clean his paws were
      mud: withPatch(
        left.mud,
        patchAt(was.place, { id: "dog-in-bed" }, state.step, config),
      ),
    }),
    ...(did.opens !== undefined && {
      doors: { ...doors, [did.opens]: true },
    }),
  }
}

/** An inn on a quiet day, with all rooms free and made up, and somebody new soon after he is due. */
export const readyForDog = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  const midnight = today * MINUTES_PER_DAY
  const { comes, apart } = config.arrivals.later
  const at = state.troubles.due[0]?.at ?? midnight
  const first = Math.max(at, midnight + comes.from) + 3
  const rack = Object.keys(state.keys).map((id) => [id, "rack"] as const)
  const away = Object.keys(state.litter).map(
    (id) => [id, { kind: "putAway" }] as const,
  )
  return {
    ...{ ...state, guests: [], keys: Object.fromEntries(rack) },
    litter: Object.fromEntries(away),
    fixtures: Object.fromEntries(
      Object.keys(state.fixtures).map((id) => [
        id,
        { done: id !== world.coffee?.machine, work: 0 },
      ]),
    ),
    bins: Object.fromEntries(Object.keys(state.bins).map((id) => [id, 0])),
    arrivals: {
      ...{ day: today, came: 0 },
      due: [0, 1, 2].map((i) => first + i * Math.max(60, apart)),
    },
  }
}
