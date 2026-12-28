import { expect } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import type { ChoiceId, LineId } from "@/src/sim/dialogue"
import { passageTowards } from "@/src/sim/doors"
import {
  NO_INPUT,
  type Direction,
  type Inputs,
  type PlayerInput,
} from "@/src/shared/sim/input"
import { interactionsOf, type Interactions } from "@/src/sim/interaction"
import { isInSuite } from "@/src/sim/intruding"
import { isInReach } from "@/src/sim/reach"
import { isRunning, type Machine } from "@/src/sim/laundry"
import { isLoose } from "@/src/sim/mice"
import { hasSheets } from "@/src/sim/linen"
import { hasTowel } from "@/src/sim/towels"
import { carriedBy, isRubbish, outOfPlaceIn, thingOf } from "@/src/sim/litter"
import { askedOf } from "@/src/sim/report"
import { type GameState, type Player } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { walk } from "@/src/sim/walking"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { wellKept } from "../dusted"
import { quietInn } from "../quietInn"
import { frozenTick } from "./frozen"
import { doorIdOf } from "@/src/sim/buildWorld"
import { busyMorning } from "./busyMorning"

/*
 * Plays the inn as people would: only by sending inputs to `tick`, from a
 * new game. Each player follows a script, all of them at once, a step at a time.
 */

/** So that no story is about how run down it is. */
const WELL_KEPT = wellKept(quietInn)

/** A person sees something and acts on it a quarter of a second later. */
const REACTION_STEPS = 5
/** How long a person holds E down to tap it: a tenth of a second. */
const TAP_STEPS = 2
/** How long a person takes to read a line: two seconds. */
const READING_STEPS = 40
/** Nothing in these stories takes a minute, so someone waiting so long is stuck. */
const PATIENCE_STEPS = 60 * CONFIG.stepsPerSecond
/** The longest story takes a minute and a half, so one of five never ends. */
const STORY_STEPS = 5 * 60 * CONFIG.stepsPerSecond

/** What a player does, yielding their input for each step. */
export type Script = Generator<PlayerInput, void, void>

/** Something to walk up to, known by what E would do there, or by where it is. */
export type Target = Readonly<{
  name: string
  isIt: (can: Interactions, at: Player, world: World) => boolean
  /** The rooms it is in now. */
  maps: (state: GameState, world: World) => readonly string[]
}>

export const hookOf = (room: string): Target => ({
  name: `the hook of ${room}`,
  isIt: ({ tap }) =>
    (tap?.kind === "takeKey" || tap?.kind === "returnKey") && tap.room === room,
  maps: (_, world) => [world.guestRooms[room].keySlot.room],
})

export const theGuest: Target = {
  name: "the guest",
  isIt: ({ tap }) => tap?.kind === "talk",
  maps: ({ guests }, world) => guests.map(({ place }) => roomAt(world, place)),
}

/** Right up to the door to a room, from the room it leads from, to open or close. */
export const doorTo = (map: string): Target => {
  const maps = Object.keys(quietInn.rooms).filter((each) =>
    quietInn.rooms[each].doors.some(({ to }) => to.room === map),
  )
  const ids = maps.map((each) =>
    doorIdOf(each, { to: { room: map, marker: "" } }),
  )
  return {
    name: `the door to ${map}`,
    isIt: ({ tap }) =>
      tap?.kind === "door" && ids.includes(tap.door) && !tap.isFar,
    maps: () => maps,
  }
}

/** A closed door, to open, from the room it leads from. */
const toOpen = (from: string, map: string): Target => {
  const id = doorIdOf(from, { to: { room: map, marker: "" } })
  return {
    name: `the closed door to ${map}`,
    isIt: ({ tap }) => tap?.kind === "door" && tap.door === id && tap.opens,
    maps: () => [from],
  }
}

/** Anywhere in a room, on its floor and out of the doorway. */
const into = (map: string): Target => ({
  name: `into ${map}`,
  isIt: (_, { place }, world) =>
    world.rooms[map].floors.some(
      (floor) =>
        place.x >= floor.x + CONFIG.playerHalfSize &&
        place.x <= floor.x + floor.width - CONFIG.playerHalfSize &&
        place.y >= floor.y + CONFIG.playerHalfSize &&
        place.y <= floor.y + floor.height - CONFIG.playerHalfSize,
    ),
  maps: () => [map],
})

/** The room that starts unmade, with things on its floor. */
const toMakeUp = (world: World) =>
  Object.keys(world.rooms).find((room) =>
    world.rooms[room].litter.some(({ startsAway }) => !startsAway),
  )!

/** One that nobody has made yet, in this room or the one that starts so. */
const bedIn = (room?: string): Target => ({
  name: "the unmade bed",
  isIt: ({ hold }) => hold?.type === "bed",
  maps: (_, world) => [room ?? toMakeUp(world)],
})
export const theBed = bedIn()

/** One of the things on its floor. */
export const thing = (id: string): Target => ({
  name: id,
  isIt: ({ tap }) => tap?.kind === "pickUp" && tap.id === id,
  maps: (_, world) => [toMakeUp(world)],
})

/** The nearest thing that lies on its floor. */
const litterOf = (room?: string): Target => ({
  name: "something on the floor",
  isIt: ({ tap }) => tap?.kind === "pickUp",
  maps: (_, world) => [room ?? toMakeUp(world)],
})
export const someLitter = litterOf()

/** The bed that what one carries goes back on. */
const ownBedIn = (room?: string): Target => ({
  name: "the bed to put it back on",
  isIt: ({ tap }) => tap?.kind === "putBack",
  maps: (_, world) => [room ?? toMakeUp(world)],
})
export const itsBed = ownBedIn()

/** The rail in its bathroom, to hang the towels back on. */
const railOf = (room?: string): Target => ({
  name: "the rail to hang them back on",
  isIt: ({ tap }) => tap?.kind === "hangBack",
  maps: (_, world) => [world.guestRooms[room ?? toMakeUp(world)].bathroom!],
})
export const itsRail = railOf()

/** The wardrobe or the desk that a guest's things go in or on. */
const itsPlaceIn = (room: string): Target => ({
  name: "where it goes",
  isIt: ({ tap }) => tap?.kind === "tidyAway",
  maps: () => [room],
})

/**
 * A bin with room in it, for the rubbish one carries: the one of the room they
 * are in if it has room, and else the first that has.
 */
export const aBin: Target = {
  name: "a bin with room in it",
  isIt: ({ tap }) => tap?.kind === "throwAway",
  maps: ({ bins }) =>
    Object.keys(bins).filter((room) => bins[room] < CONFIG.binHolds),
}

/** A bed to strip of its used linen, or to make with clean linen. */
const usedBedIn = (room: string): Target => ({
  name: "the used bed",
  isIt: ({ tap }) => tap?.kind === "stripBed",
  maps: () => [room],
})
/** The rail of a room's bathroom, by what E does there with its towels. */
const railWith = (
  room: string,
  tap: "takeUsedTowels" | "hangTowels",
): Target => ({
  name: `the rail of ${room}, to ${tap}`,
  isIt: (can) => can.tap?.kind === tap,
  maps: (_, { guestRooms }) => [guestRooms[room].bathroom!],
})
/** Something in the supply closet, by what E does there. */
const inCloset = (name: string, ...taps: readonly string[]): Target => ({
  name,
  isIt: ({ tap }) => tap !== null && taps.includes(tap.kind),
  maps: (_, { rooms }) =>
    Object.keys(rooms).filter((room) =>
      rooms[room].furniture.some(({ kind }) => kind === "linens"),
    ),
})
/** Where used linen goes, or comes out of washed as it does, */
const theWasher = inCloset("the washer", "washLinen", "swapWash")
/** or is left before it while that runs, */
const byWasher: Target = {
  ...inCloset("the floor before the washer"),
  isIt: ({ tap }, { place }, world) =>
    tap?.kind === "putDown" &&
    world.rooms[roomAt(world, place)].furniture.some(
      (piece) => piece.kind === "washer" && isInReach(place, piece, CONFIG),
    ),
}
/** where that goes then, */
const theDryer = inCloset("the dryer", "dryLinen", "swapDry")
/** and where clean ones come from. */
const theLinens = inCloset("the shelf with sheets", "takeLinen")
const theTowels = inCloset("the shelf with towels", "takeTowel")

/** The bin of a room, to take its bag out of. */
const binOf = (room: string): Target => ({
  name: `the bin of ${room}`,
  isIt: ({ tap }) => tap?.kind === "takeOut" && tap.room === room,
  maps: () => [room],
})

/** Where bags go. */
const theBigBin: Target = {
  name: "the big bin",
  isIt: ({ tap }) => tap?.kind === "dump",
  maps: (_, { rooms }) =>
    Object.keys(rooms).filter((room) => rooms[room].dumpster),
}

/** Whether everything that lay on a floor is put away. */
export const isAllPutAway = ({ litter }: GameState) =>
  Object.values(litter).every(({ kind }) => kind === "putAway")

/** The guest room that a mouse is in, if any is. */
const mousyIn = ({ mice }: GameState, world: World) =>
  Object.keys(mice).find((room) => {
    const mouse = mice[room]
    return isLoose(mouse) && isInSuite(world, room, mouse.place)
  })

/** Right by the mouse of a guest room, wherever it is. */
const byMouseOf = (room: string, { mice }: GameState): Target => {
  const mouse = mice[room]
  const at = isLoose(mouse) ? mouse.place : null
  return {
    name: "the mouse",
    isIt: (_, { place }) =>
      at !== null &&
      Math.hypot(place.x - at.x, place.y - at.y) <= 1.5 * CONFIG.unitsPerTile,
    maps: (_, world) => (at ? [roomAt(world, at)] : []),
  }
}

export const someMud: Target = {
  name: "some mud",
  isIt: ({ hold }) => hold?.type === "mud",
  maps: ({ mud }, world) => mud.map((each) => roomAt(world, middleOf(each))),
}

/** A spot where a tap does one thing and holding does another. */
export const both = (one: Target, other: Target): Target => ({
  name: `${one.name} and ${other.name} at once`,
  isIt: (can, at, world) =>
    one.isIt(can, at, world) && other.isIt(can, at, world),
  maps: (state, world) =>
    one
      .maps(state, world)
      .filter((map) => other.maps(state, world).includes(map)),
})

const DIRECTIONS: readonly Direction[] = [0, -1, 1]
/** Every way to walk, straight ones first. */
const WAYS = DIRECTIONS.flatMap((moveX) =>
  DIRECTIONS.map((moveY): PlayerInput => ({ ...NO_INPUT, moveX, moveY })),
)
  .filter(({ moveX, moveY }) => moveX !== 0 || moveY !== 0)
  .toSorted((a, b) => Math.abs(a.moveX * a.moveY) - Math.abs(b.moveX * b.moveY))

/** More steps than any inn is deep. */
const ROWS = 1_000_000

/** The quickest way around the furniture to a target as things are now. */
const routeTo = (
  world: World,
  state: GameState,
  player: Player,
  target: Target,
): PlayerInput[] | null => {
  type Reached = { at: Player; way: PlayerInput | null; from: Reached | null }
  const isThere = (at: Player) =>
    target.isIt(interactionsOf(world, state, at, CONFIG), at, world)
  // From the inn's corner, so that the same way is found wherever the inn is
  const rooms = Object.values(world.rooms)
  const corner = {
    x: Math.min(...rooms.map(({ x }) => x)),
    y: Math.min(...rooms.map(({ y }) => y)),
  }
  // As one number, as a way may take thousands of them
  const spotOf = ({ place }: Player) =>
    Math.round((place.x - corner.x) / CONFIG.playerSpeed) * ROWS +
    Math.round((place.y - corner.y) / CONFIG.playerSpeed)

  const queue: Reached[] = [{ at: player, way: null, from: null }]
  const seen = new Set([spotOf(player)])
  // The queue grows as it is read, and ends once everywhere has been reached.
  for (const reached of queue) {
    if (isThere(reached.at)) {
      const route: PlayerInput[] = []
      let step: Reached | null = reached
      while (step?.way) {
        route.unshift(step.way)
        step = step.from
      }
      return route
    }
    for (const way of WAYS) {
      const at = walk(world, state.doors, reached.at, way, CONFIG)
      const spot = spotOf(at)
      if (seen.has(spot)) continue
      seen.add(spot)
      queue.push({ at, way, from: reached })
    }
  }
  return null
}

const describePlace = (world: World, place: Place) => {
  const room = roomAt(world, place)
  const { x, y } = world.rooms[room]
  const [right, down] = [place.x - x, place.y - y].map(
    (each) => each / CONFIG.unitsPerTile,
  )
  return `${room} at ${right}, ${down}`
}

/** Where a person sees the game: a story, or a window of the game. */
export type Seen = Readonly<{ state: GameState; seconds: number }>

/** A player to write a script for. */
export class Person {
  constructor(
    private readonly story: Seen,
    readonly id: string,
    private readonly world: World = WELL_KEPT,
  ) {}

  get self(): Player {
    const self = this.story.state.players.find(({ id }) => id === this.id)
    if (!self) throw new Error(`There is no player ${this.id}`)
    return self
  }

  private giveUp(what: string): never {
    const { state, seconds } = this.story
    throw new Error(
      `${this.id} gave up ${what}, after ${seconds} s, in ` +
        `${describePlace(this.world, this.self.place)}. The game: ${JSON.stringify(state)}`,
    )
  }

  /** Sends the same input until something is so. */
  private *keepOn(
    input: PlayerInput,
    what: string,
    isSo: (state: GameState) => boolean,
  ): Script {
    for (let waited = 0; !isSo(this.story.state); waited += 1) {
      if (waited === PATIENCE_STEPS) this.giveUp(what)
      yield input
    }
  }

  private *pause(steps: number): Script {
    for (let i = 0; i < steps; i += 1) yield NO_INPUT
  }

  waitUntil(what: string, isSo: (state: GameState) => boolean): Script {
    return this.keepOn(NO_INPUT, `waiting until ${what}`, isSo)
  }

  /**
   * Walks until E would act on the target, finding a new way if it moves. If it
   * is in another room, they first go there. They stop where what they walk for
   * is over.
   */
  *goTo(target: Target, isOver = () => false): Script {
    const maps = target.maps(this.story.state, this.world)
    const here = roomAt(this.world, this.self.place)
    if (!maps.includes(here) && maps.length > 0) {
      yield* this.goThroughDoorTo(maps[0])
    }
    yield* this.walkUpTo(target, isOver)
  }

  /**
   * Walks until E would act on the target, in the room they are in, or until
   * what they walk for is over, as a door opens or closes on the way. A guest
   * who starts talking to them on the way stops them, as E would go to the
   * talk then: a script must see to that first.
   */
  private *walkUpTo(target: Target, isOver = () => false): Script {
    const isThere = () => target.isIt(this.can(), this.self, this.world)
    const started = this.story.state.step
    const wasTalking = this.self.talk !== undefined
    while (!isThere() && !isOver()) {
      if (this.isAskedOnTheWay()) return
      if (this.self.talk && !wasTalking) {
        this.giveUp(`walking to ${target.name}, as a guest talked to them`)
      }
      if (this.story.state.step - started > PATIENCE_STEPS) {
        this.giveUp(`walking to ${target.name}`)
      }
      const route = routeTo(this.world, this.story.state, this.self, target)
      if (!route) return this.giveUp(`looking for a way to ${target.name}`)
      for (const way of route) {
        if (isOver()) return
        yield way
      }
    }
  }

  /** Presses E and lets go again, with a choice if the screen shows some. */
  private *press(choice: ChoiceId | null): Script {
    yield* this.pause(REACTION_STEPS)
    yield* this.pressNow(choice)
  }

  private *pressNow(choice: ChoiceId | null): Script {
    const held = { ...NO_INPUT, interactHeld: true }
    yield { ...held, interactPressed: true, choice }
    for (let i = 1; i < TAP_STEPS; i += 1) yield held
    yield NO_INPUT
  }

  tap(): Script {
    return this.press(null)
  }

  *goAndTap(target: Target): Script {
    yield* this.goTo(target)
    yield* this.tap()
  }

  /**
   * Walks up to the guest and talks to them: they may start by themselves as
   * the player comes near, and if they don't, E does.
   */
  *meetTheGuest(): Script {
    const isTalking = () => this.self.talk !== undefined
    const maps = theGuest.maps(this.story.state, this.world)
    this.isMeeting = true
    try {
      if (!isTalking() && !maps.includes(roomAt(this.world, this.self.place))) {
        yield* this.goThroughDoorTo(maps[0])
      }
      yield* this.walkUpTo(theGuest, isTalking)
    } finally {
      this.isMeeting = false
    }
    if (!isTalking()) yield* this.tap()
  }

  /** They are on their way to meet the guest, who may speak first. */
  private isMeeting = false

  /** The guest they go to meet has started talking to them on the way. */
  private isAskedOnTheWay() {
    return this.isMeeting && this.self.talk !== undefined
  }

  /**
   * Through every door on the way to a room, opening each that is closed, and
   * leaving it open, but for that of a guest's room they come out of. Who sees a
   * door open, as someone else opens it, doesn't press E on it, but walks through.
   * One shut on the way is opened again.
   */
  *goThroughDoorTo(map: string): Script {
    const roomOf = () => roomAt(this.world, this.self.place)
    const started = this.story.state.step
    while (roomOf() !== map) {
      if (this.isAskedOnTheWay()) return
      const here = roomOf()
      const beyond = passageTowards(this.world, here, map)?.beyond
      const next = beyond && roomAt(this.world, beyond)
      if (next === undefined) return this.giveUp(`finding a way to ${map}`)
      const id = doorIdOf(here, { to: { room: next, marker: "" } })
      const isOpen = () => this.story.state.doors[id]
      const inside = into(next)
      while (!inside.isIt(this.can(), this.self, this.world)) {
        if (this.isAskedOnTheWay()) return
        if (this.story.state.step - started > PATIENCE_STEPS) {
          this.giveUp(`going through the door to ${next}`)
        }
        if (isOpen()) {
          yield* this.walkUpTo(inside, () => !isOpen())
          continue
        }
        yield* this.walkUpTo(toOpen(here, next), isOpen)
        yield* this.pause(REACTION_STEPS)
        if (!isOpen()) yield* this.pressNow(null)
      }
      if (Object.hasOwn(this.world.guestRooms, here)) yield* this.shut(id, here)
    }
  }

  /** Shuts the door of a room behind them, unless a friend is still in there. */
  private *shut(id: string, room: string): Script {
    const wouldShut = () => {
      const { tap } = this.can()
      const isShared = this.story.state.players.some(({ place }) =>
        isInSuite(this.world, room, place),
      )
      return !isShared && tap?.kind === "door" && tap.door === id && !tap.opens
    }
    if (!wouldShut()) return
    yield* this.pause(REACTION_STEPS)
    if (wouldShut()) yield* this.pressNow(null)
  }

  /** What E would do for them now. */
  private can() {
    return interactionsOf(this.world, this.story.state, this.self, CONFIG)
  }

  /** Holds E until something is so, and lets go. */
  *holdUntil(what: string, isSo: (state: GameState) => boolean): Script {
    yield* this.pause(REACTION_STEPS)
    const held = { ...NO_INPUT, interactHeld: true }
    yield { ...held, interactPressed: true }
    yield* this.keepOn(held, `holding E until ${what}`, isSo)
    yield NO_INPUT
  }

  /** Reads what the guest says, which must be this. */
  *hear(line: LineId): Script {
    expect(this.self.talk?.line).toBe(line)
    yield* this.pause(READING_STEPS)
  }

  /** Hears the last thing the guest says, until the talk ends by itself. */
  *hearOut(line: LineId): Script {
    expect(this.self.talk?.line).toBe(line)
    yield* this.waitUntil(`the guest has said ${line}`, () => !this.self.talk)
  }

  /** Waits for the guest to ask, as the answers show only then, and gives one. */
  *answer(choice: ChoiceId): Script {
    const isAsked = () =>
      (toldTo(this.world, this.story.state, this.id)?.choices.length ?? 0) > 0
    yield* this.waitUntil("the guest asks", isAsked)
    yield* this.press(choice)
  }

  /** Goes into the guest room with the mouse, and after it until it is out. */
  *chaseMouseOut(): Script {
    const isIn = (room: string) =>
      mousyIn(this.story.state, this.world) === room
    const room = mousyIn(this.story.state, this.world)
    if (room === undefined) return this.giveUp("looking for a mouse")
    const started = this.story.state.step
    while (isIn(room)) {
      yield* this.goThroughDoorTo(room)
      if (this.story.state.step - started > PATIENCE_STEPS)
        this.giveUp("chasing the mouse")
      const target = byMouseOf(room, this.story.state)
      const route = routeTo(this.world, this.story.state, this.self, target)
      // Where it is by then, or wait for it to come out from where it is
      const next = route?.slice(0, 4) ?? []
      if (next.length === 0) yield NO_INPUT
      for (const way of next) yield way
    }
  }

  *makeBed(room = toMakeUp(this.world)): Script {
    const { fixtures } = this.world.rooms[room]
    const { id } = fixtures.find(({ type }) => type === "bed")!
    yield* this.goTo(bedIn(room))
    yield* this.holdUntil("the bed is made", (state) => state.fixtures[id].done)
  }

  /**
   * Puts back what they carry, or drops it in a bin, or else picks up the
   * nearest thing on its floor.
   */
  *putAwayNext(from?: string): Script {
    const held = carriedBy(this.story.state, this.id)
    if (held === undefined) return yield* this.goAndTap(litterOf(from))
    const { thing, room } = thingOf(this.world, held)
    const { kind } = thing
    if (kind === "towels") return yield* this.goAndTap(railOf(room))
    if (isRubbish(kind)) return yield* this.goAndTap(aBin)
    yield* this.goAndTap(kind === "pillow" ? ownBedIn(room) : itsPlaceIn(room))
  }

  /** Nobody else may do it meanwhile, or the last one is gone before them. */
  *pickUpAll(): Script {
    // Others may have left things about in theirs.
    yield* this.putAwayAllOf(toMakeUp(this.world))
  }

  /** Makes up the room: the bed first, and then what lies on the floor. */
  *makeUpRoom(): Script {
    yield* this.makeBed()
    yield* this.pickUpAll()
  }

  /**
   * Replaces the sheets and the towels of who has left: takes both to the washer, and
   * others from the closet back with them. What was washed before goes on into the
   * dryer meanwhile. While the washer runs, they are left before that.
   */
  *changeLinen(room: string): Script {
    const { story } = this
    const isFree = (machine: Machine) => (state: GameState) =>
      !isRunning(state, machine, CONFIG)
    yield* this.goAndTap(usedBedIn(room))
    yield* this.goAndTap(railWith(room, "takeUsedTowels"))
    const canWash = isFree("washer")(story.state)
    yield* this.goAndTap(canWash ? theWasher : byWasher)
    if (carriedBy(story.state, this.id) !== undefined) {
      yield* this.waitUntil("the dryer is done", isFree("dryer"))
      yield* this.goAndTap(theDryer)
    }
    // They are clean if the dryer had some that were done.
    if (!hasSheets(story.state, this.id)) yield* this.goAndTap(theLinens)
    if (!hasTowel(story.state, this.id)) yield* this.goAndTap(theTowels)
    yield* this.makeBed(room)
    yield* this.goAndTap(railWith(room, "hangTowels"))
  }

  /** The same in any room, whose guest may be out or gone, and its bin too. */
  *makeUp(room: string): Script {
    const { id } = bedOf(this.world, room)!
    const isUsed = this.story.state.fixtures[id].linen === "used"
    yield* isUsed ? this.changeLinen(room) : this.makeBed(room)
    yield* this.putAwayAllOf(room)
    yield* this.emptyBin(room)
  }

  /** Takes what is in it, if anything, to the big bin. */
  *emptyBin(room: string): Script {
    if (this.story.state.bins[room] === 0) return
    yield* this.goAndTap(binOf(room))
    yield* this.goAndTap(theBigBin)
  }

  /** Nobody else may do it meanwhile here either. */
  *putAwayAllOf(room: string): Script {
    const { world, story } = this
    while (outOfPlaceIn(world, story.state, room).length > 0)
      yield* this.putAwayNext(room)
  }

  /**
   * Cleans all the mud, the nearest first and one room after another. If a
   * friend finishes a patch beside a door just before this player presses E on
   * it, the press opens or closes the door instead. Then they go on, as anyone
   * would.
   */
  *cleanAllMud(): Script {
    const isClean = () => this.story.state.mud.length === 0
    while (!isClean()) {
      yield* this.checkOutWhoAsks()
      // A friend may clean the last of it on the way, or somebody checks out.
      yield* this.goTo(someMud, () => isClean() || this.isAskedToCheckOut())
      if (isClean()) return
      if (this.isAskedToCheckOut()) continue
      const id = this.can().hold?.id
      yield* this.holdUntil(
        `${id} is clean`,
        ({ mud }) =>
          this.isAskedToCheckOut() || !mud.some((patch) => patch.id === id),
      )
    }
  }

  private isAskedToCheckOut() {
    const { talk } = this.self
    return talk?.line === "checksOut" || talk?.line === "checksOutAgain"
  }

  /** Hears out a guest who has started to check out with them, if one has. */
  private *checkOutWhoAsks(): Script {
    if (!this.isAskedToCheckOut()) return
    yield* this.waitUntil("they have said goodbye", () => !this.self.talk)
  }

  /** Waits where they are, and checks out whoever asks for it meanwhile. */
  *serveUntil(what: string, isSo: (state: GameState) => boolean): Script {
    while (!isSo(this.story.state)) {
      yield* this.checkOutWhoAsks()
      const isAsked = () => this.isAskedToCheckOut()
      yield* this.waitUntil(what, (state) => isSo(state) || isAsked())
    }
  }
}

/** Leaves the bedroom, where everyone starts, and goes on with the script. */
function* fromTheLobby(
  world: World,
  me: Person,
  script: (me: Person) => Script,
): Script {
  if (roomAt(world, me.self.place) === "manager-room") {
    yield* me.goThroughDoorTo("lobby")
  }
  yield* script(me)
}

type Scripts = Readonly<Record<string, (me: Person) => Script>>

/** A new game, and everything that has been done in it. */
export class Story {
  state: GameState
  /** Every state so far, from the new game on. */
  readonly history: GameState[]
  /** The inputs of every step so far. */
  private readonly inputs: Inputs[] = []

  constructor(
    players: readonly string[],
    /** The inn it is played in. */
    readonly world: World = WELL_KEPT,
    private readonly config: Config = CONFIG,
  ) {
    this.state = busyMorning(world, { seed: 1, players })
    this.history = [this.state]
  }

  get seconds() {
    return this.state.step / CONFIG.stepsPerSecond
  }

  /** Runs the players' scripts side by side until all of them have ended. */
  play(scripts: Scripts) {
    // It may begin on a later day.
    const end = this.state.step + STORY_STEPS
    const running = Object.entries(scripts).map(([id, script]) => ({
      id,
      script: fromTheLobby(
        this.world,
        new Person(this, id, this.world),
        script,
      ),
    }))
    for (;;) {
      // Everyone decides from the state before the step. Who has gone to bed closes
      // the report and what comes after it, and then goes on with what they were doing.
      const turns = running.map(({ id, script }) => {
        const { reads } = this.state.players.find((each) => each.id === id)!
        return reads === undefined
          ? { id, ...script.next() }
          : {
              ...{ id, done: false },
              value: {
                ...NO_INPUT,
                choice: askedOf(this.world, this.state, id)?.choices[0] ?? null,
              },
            }
      })
      if (turns.every(({ done }) => done)) return
      if (this.state.step >= end) {
        const busy = turns.filter(({ done }) => !done).map(({ id }) => id)
        throw new Error(
          `The story never ends: ${busy.join(" and ")} still had things to do ` +
            `after ${this.seconds} s. The game: ${JSON.stringify(this.state)}`,
        )
      }
      const inputs = Object.fromEntries(
        turns.map(({ id, value }) => [id, value ?? NO_INPUT]),
      )
      this.inputs.push(inputs)
      this.state = frozenTick(this.world, this.state, inputs, this.config)
      // Others are sent it, and refuse what they don't know.
      expect(stateOf(this.state, this.world)).toBe(this.state)
      this.history.push(this.state)
    }
  }

  /** This state of the story, and every one the same inputs lead to from it. */
  goOnFrom(state: GameState): GameState[] {
    const states = [state]
    for (const inputs of this.inputs.slice(state.step)) {
      states.push(frozenTick(this.world, states.at(-1)!, inputs, this.config))
    }
    return states
  }

  /** Where the same inputs lead again, all of it going through JSON each step. */
  replay(): GameState {
    const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
    return this.inputs.reduce(
      (state, inputs) =>
        tick(this.world, copy(state), copy(inputs), this.config),
      copy(this.history[0]),
    )
  }
}
