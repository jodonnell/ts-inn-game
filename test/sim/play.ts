import { expect } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId, LineId } from "@/src/sim/dialogue"
import { passageTowards } from "@/src/sim/doors"
import {
  NO_INPUT,
  type Direction,
  type Inputs,
  type PlayerInput,
} from "@/src/sim/input"
import { interactionsOf, type Interactions } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { walk } from "@/src/sim/walking"
import { doorIdOf, middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"

/*
 * Plays the real inn as people would: only by sending inputs to `tick`, from a
 * new game. Each player follows a script, all of them at once, a step at a time.
 */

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
  isIt: (can: Interactions, at: Player) => boolean
  /** The rooms it is in now. */
  maps: (state: GameState) => readonly string[]
}>

export const hookOf = (room: string): Target => ({
  name: `the hook of ${room}`,
  isIt: ({ tap }) =>
    (tap?.kind === "takeKey" || tap?.kind === "returnKey") && tap.room === room,
  maps: () => [innWorld.guestRooms[room].keySlot.room],
})

export const theGuest: Target = {
  name: "the guest",
  isIt: ({ tap }) => tap?.kind === "talk",
  maps: ({ guests }) => guests.map(({ place }) => roomAt(innWorld, place)),
}

/** The door to a room, from the room it leads from, to open or close. */
export const doorTo = (map: string): Target => {
  const maps = Object.keys(innWorld.rooms).filter((each) =>
    innWorld.rooms[each].doors.some(({ to }) => to.room === map),
  )
  const ids = maps.map((each) =>
    doorIdOf(each, { to: { room: map, marker: "" } }),
  )
  return {
    name: `the door to ${map}`,
    isIt: ({ tap }) => tap?.kind === "door" && ids.includes(tap.door),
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
  isIt: (_, { place }) =>
    innWorld.rooms[map].floors.some(
      (floor) =>
        place.x >= floor.x + CONFIG.playerHalfSize &&
        place.x <= floor.x + floor.width - CONFIG.playerHalfSize &&
        place.y >= floor.y + CONFIG.playerHalfSize &&
        place.y <= floor.y + floor.height - CONFIG.playerHalfSize,
    ),
  maps: () => [map],
})

/** One that nobody has made yet. */
export const theBed: Target = {
  name: "the unmade bed",
  isIt: ({ hold }) => hold?.type === "bed",
  maps: () => ["room-2"],
}

/** One of the things on the floor of room 2. */
export const thing = (id: string): Target => ({
  name: id,
  isIt: ({ tap }) => tap?.kind === "pickUp" && tap.id === id,
  maps: () => ["room-2"],
})

/** The nearest thing that lies on the floor of room 2. */
export const someLitter: Target = {
  name: "something on the floor",
  isIt: ({ tap }) => tap?.kind === "pickUp",
  maps: () => ["room-2"],
}

export const someMud: Target = {
  name: "some mud",
  isIt: ({ hold }) => hold?.type === "mud",
  maps: ({ mud }) => mud.map((each) => roomAt(innWorld, middleOf(each))),
}

/** A spot where a tap does one thing and holding does another. */
export const both = (one: Target, other: Target): Target => ({
  name: `${one.name} and ${other.name} at once`,
  isIt: (can, at) => one.isIt(can, at) && other.isIt(can, at),
  maps: (state) =>
    one.maps(state).filter((map) => other.maps(state).includes(map)),
})

const DIRECTIONS: readonly Direction[] = [0, -1, 1]
/** Every way to walk, straight ones first. */
const WAYS = DIRECTIONS.flatMap((moveX) =>
  DIRECTIONS.map((moveY): PlayerInput => ({ ...NO_INPUT, moveX, moveY })),
)
  .filter(({ moveX, moveY }) => moveX !== 0 || moveY !== 0)
  .toSorted((a, b) => Math.abs(a.moveX * a.moveY) - Math.abs(b.moveX * b.moveY))

/** The quickest way around the furniture to a target as things are now. */
const routeTo = (
  state: GameState,
  player: Player,
  target: Target,
): PlayerInput[] | null => {
  type Reached = { at: Player; way: PlayerInput | null; from: Reached | null }
  const isThere = (at: Player) =>
    target.isIt(interactionsOf(innWorld, state, at, CONFIG), at)
  const spotOf = ({ place }: Player) =>
    [place.x, place.y]
      .map((each) => Math.round(each / CONFIG.playerSpeed))
      .join()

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
      const at = walk(innWorld, state.doors, reached.at, way, CONFIG)
      if (seen.has(spotOf(at))) continue
      seen.add(spotOf(at))
      queue.push({ at, way, from: reached })
    }
  }
  return null
}

const describePlace = (place: Place) => {
  const room = roomAt(innWorld, place)
  const { x, y } = innWorld.rooms[room]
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
        `${describePlace(this.self.place)}. The game: ${JSON.stringify(state)}`,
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
   * is in another room, they first go there.
   */
  *goTo(target: Target): Script {
    const maps = target.maps(this.story.state)
    const here = roomAt(innWorld, this.self.place)
    if (!maps.includes(here) && maps.length > 0) {
      yield* this.goThroughDoorTo(maps[0])
    }
    yield* this.walkUpTo(target)
  }

  /**
   * Walks until E would act on the target, in the room they are in, or until
   * what they walk for is over, as a door opens or closes on the way.
   */
  private *walkUpTo(target: Target, isOver = () => false): Script {
    const isThere = () =>
      target.isIt(
        interactionsOf(innWorld, this.story.state, this.self, CONFIG),
        this.self,
      )
    const started = this.story.state.step
    while (!isThere() && !isOver()) {
      if (this.story.state.step - started > PATIENCE_STEPS) {
        this.giveUp(`walking to ${target.name}`)
      }
      const route = routeTo(this.story.state, this.self, target)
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
   * Through every door on the way to a room, opening each that is closed, and
   * leaving it open. Who sees a door open, as someone else opens it, doesn't
   * press E on it, but walks through. One shut on the way is opened again.
   */
  *goThroughDoorTo(map: string): Script {
    const roomOf = () => roomAt(innWorld, this.self.place)
    const started = this.story.state.step
    while (roomOf() !== map) {
      const here = roomOf()
      const beyond = passageTowards(innWorld, here, map)?.beyond
      const next = beyond && roomAt(innWorld, beyond)
      if (next === undefined) return this.giveUp(`finding a way to ${map}`)
      const id = doorIdOf(here, { to: { room: next, marker: "" } })
      const isOpen = () => this.story.state.doors[id]
      const inside = into(next)
      while (!inside.isIt(this.can(), this.self)) {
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
    }
  }

  /** What E would do for them now. */
  private can() {
    return interactionsOf(innWorld, this.story.state, this.self, CONFIG)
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

  /** Reads the last thing the guest says, and ends the conversation. */
  *hearOut(line: LineId): Script {
    yield* this.hear(line)
    yield* this.tap()
    expect(this.self.talk).toBeUndefined()
  }

  answer(choice: ChoiceId): Script {
    return this.press(choice)
  }

  *makeBed(): Script {
    yield* this.goTo(theBed)
    yield* this.holdUntil(
      "the bed is made",
      ({ fixtures }) => fixtures["bed-2"].done,
    )
  }

  /** Nobody else may do it meanwhile, or the last one is gone before them. */
  *pickUpAll(): Script {
    while (Object.values(this.story.state.litter).includes(true)) {
      yield* this.goAndTap(someLitter)
    }
  }

  /** Makes up room 2: the bed first, and then what lies on the floor. */
  *makeUpRoom2(): Script {
    yield* this.makeBed()
    yield* this.pickUpAll()
  }

  /**
   * Cleans all the mud, the nearest first and one room after another. If a
   * friend finishes a patch beside a door just before this player presses E on
   * it, the press opens or closes the door instead. Then they go on, as anyone
   * would.
   */
  *cleanAllMud(): Script {
    while (this.story.state.mud.length > 0) {
      yield* this.goTo(someMud)
      const can = interactionsOf(innWorld, this.story.state, this.self, CONFIG)
      const id = can.hold?.id
      yield* this.holdUntil(
        `${id} is clean`,
        ({ mud }) => !mud.some((patch) => patch.id === id),
      )
    }
  }
}

/** Leaves the bedroom, where everyone starts, and goes on with the script. */
function* fromTheLobby(me: Person, script: (me: Person) => Script): Script {
  if (roomAt(innWorld, me.self.place) === "manager-room") {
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

  constructor(players: readonly string[]) {
    this.state = createGame(innWorld, { seed: 1, players })
    this.history = [this.state]
  }

  get seconds() {
    return this.state.step / CONFIG.stepsPerSecond
  }

  /** Runs the players' scripts side by side until all of them have ended. */
  play(scripts: Scripts) {
    const running = Object.entries(scripts).map(([id, script]) => ({
      id,
      script: fromTheLobby(new Person(this, id), script),
    }))
    for (;;) {
      // Everyone decides from the state before the step. Who gets the report
      // closes it, and then goes on with what they were doing.
      const turns = running.map(({ id, script }) => {
        const { reads } = this.state.players.find((each) => each.id === id)!
        return reads === undefined
          ? { id, ...script.next() }
          : { id, done: false, value: { ...NO_INPUT, choice: "playOn" } }
      })
      if (turns.every(({ done }) => done)) return
      if (this.state.step >= STORY_STEPS) {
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
      this.state = frozenTick(innWorld, this.state, inputs)
      // Others are sent it, and refuse what they don't know.
      expect(stateOf(this.state, innWorld)).toBe(this.state)
      this.history.push(this.state)
    }
  }

  /** This state of the story, and every one the same inputs lead to from it. */
  goOnFrom(state: GameState): GameState[] {
    const states = [state]
    for (const inputs of this.inputs.slice(state.step)) {
      states.push(frozenTick(innWorld, states.at(-1)!, inputs))
    }
    return states
  }

  /** Where the same inputs lead again, all of it going through JSON each step. */
  replay(): GameState {
    const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
    return this.inputs.reduce(
      (state, inputs) => tick(innWorld, copy(state), copy(inputs)),
      copy(this.history[0]),
    )
  }
}
