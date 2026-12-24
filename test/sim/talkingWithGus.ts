import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"
import {
  box,
  type GuestRoom,
  type InnDoor,
  type Place,
  type World,
} from "@/src/sim/world"
import { askedAt, saidOut as saidOutAt, type Said } from "./heard"
import { frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"
import { atEase, wornOut } from "./tired"
import { NO_SCENERY } from "@/src/sim/buildWorld"

/*
 * A small inn with a guest to talk to, for tests of conversations.
 */

export const size = { y: 0, width: 60000, height: 60000 }

/** The den is to the right of the hall, with a gap. */
export const DEN_X = 100000

/** And the loft to the right of that. */
export const LOFT_X = 2 * DEN_X

export const inHall = (x: number, y: number): Place => ({ x, y })

/** A spot in the den, from its top left corner. */
export const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })

export const inside: Place = inDen(5000, 5000)

export const guestRoom = (hookX: number, label: string): GuestRoom => ({
  hallwayEntrance: inHall(31000, 23000),
  interiorEntrance: inside,
  guestDestination: inside,
  keySlot: { ...box(hookX, 20000, 2000, 2000), room: "hall", label },
})

export const door: InnDoor = {
  ...box(28000, 20000, 6400, 2000),
  to: { room: "den", marker: "inside" },
  id: "den/hall",
}

/** In the hall, from left to right: the den's hook, the loft's and a door. */
export const world: World = {
  rooms: {
    hall: {
      ...size,
      x: 0,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: {},
      doors: [door],
      fixtures: [],
    },
    den: {
      ...size,
      x: DEN_X,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: { inside },
      doors: [],
      fixtures: [],
    },
    loft: {
      ...size,
      x: LOFT_X,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: { inside },
      doors: [],
      fixtures: [],
    },
  },
  playerStarts: [inHall(5000, 5000)],
  desk: inHall(5000, 5000),
  seats: [],
  guestRooms: { den: guestRoom(20000, "1"), loft: guestRoom(24000, "2") },
}

/**
 * Their feet are here, so their box is 29400 to 32600 by 24800 to 28000. They
 * wait for a room, and have been answered, so they don't speak first.
 */
export const gus: Guest = {
  id: "gus",
  look: 0,
  personality: "ordinary",
  cameOn: 0,
  checksOut: 1,
  ...{ trait: "ordinary", purpose: "rest", ...wornOut, ...atEase },
  place: inHall(31000, 28000),
  plan: "wait",
  room: null,
  asked: false,
  moved: false,
  wrong: null,
  looked: 0,
  wet: false,
  sinceMud: 0,
  waited: 0,
  unanswered: 0,
  answer: "given",
}

/** Gus, who has asked nobody yet for a room, or anybody since he set off. */
const { answer: _, ...unanswered } = gus

void _
export const asking: Guest = unanswered

// The door is in reach of both, and nearer. The second has a hook in reach too.
export const atGus = inHall(31000, 23500)

// Only the guest is in reach.
export const below = inHall(31000, 30000)

export type Change = Partial<GameState>

/** The step a new game starts on. */
export const START = createGame(world, { seed: 1, players: [] }).step

export const gameOf = (places: Record<string, Place>, change: Change = {}) => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]): Player => ({ id, place })),
  guests: [gus],
  ...change,
})

export const open = { kind: "door", door: "den/hall", opens: true }

export const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }

export const tap = { ...NO_INPUT, interactPressed: true }

export const pick = (choice: string): PlayerInput => ({ ...NO_INPUT, choice })

export const roomPrices = { den: 50, loft: 90 }

export const config = { ...CONFIG, roomPrices }

export const run = (state: GameState, ...steps: Inputs[]) =>
  steps.reduce(
    (current, inputs) => frozenTick(world, current, inputs, config),
    state,
  )

export type Line = NonNullable<Player["talk"]>["line"]

/** The step on which a line said from `since` has had its last sentence said. */
export const saidOut = (said: Said, since = START) =>
  saidOutAt(said, since, config)

/** The last step before a line said from the first step has all been said. */
export const lastOf = (line: Line): Change => ({ step: saidOut(line) - 1 })

/** So many steps in which nobody presses anything. */
export const idle = (steps: number): Inputs[] =>
  Array.from({ length: steps }, () => ({}))

export const saying = (line: Line, since: number, guest = "gus") => ({
  talk: { guest, line, since },
})

/** The step on which a line said from `since` can be answered, if it can. */
export const asked = (line: Line, since = START) =>
  DIALOGUE[line].choices.length > 0 ? askedAt(line, since, config) : since

/**
 * Ann beside gus and talking to him, and bob beside the den's hook. Gus has
 * just asked his question, if the line has one.
 */
export const talking = (line: Line, change: Change = {}): GameState =>
  gameOf(
    {},
    {
      step: asked(line),
      players: [
        { id: "ann", place: below, ...saying(line, START) },
        { id: "bob", place: inHall(19000, 23000) },
      ],
      ...change,
    },
  )

export const annHas = { kind: "player", id: "ann" } as const

/** Where the opening guest waits. */
export const atDesk = innBefore.desk
