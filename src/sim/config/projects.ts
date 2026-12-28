import type { MENU_ITEMS } from "./menu"

/* What is built by hand in an inn with a town around it: see projects.ts. */

/** What a stage can take. The town has things of the same names: see gives.ts there. */
export type Material =
  "wood" | "metal" | "burner" | "pots" | ("battery" | "seal")

/** A room of the wing that is won back. */
type WingRoomId = `room-${6 | 7 | 8 | 9 | 10}`

export type ProjectId =
  | ("kitchen" | ("room-4" | "room-5") | ("east-wing" | WingRoomId))
  // More room for what is brought home
  | "shelves"
  // Water of one's own, when it rains
  | "barrel"
  // Better air
  | "scrubber"

/** One stage of a project. */
export type StagePlan = Readonly<{
  /** What it takes, and how many of each. All of it is used up as work on it begins. */
  takes: Readonly<Partial<Record<Material, number>>>
  /** How many steps one person takes for it. */
  workSteps: number
  /**
   * Where it is worked on: at the furniture of this kind, at the door of a
   * room that is boarded up, where the way into a wing is, or below the first lamp in the
   * hallway of that. Or at the scrubber, wherever that is.
   */
  at:
    | "pass"
    | "cooker"
    | "pot"
    | "shelves"
    | "barrel"
    | "scrubber"
    | "door"
    | "site"
    | "lamp"
}>

/** 20 seconds */
const STAGE = 400

// Four things of these sizes fit into the first backpack, so two good trips
const ROOM: readonly StagePlan[] = [
  // The boards come off and the door is mended, then the floor, and then the pipes
  { takes: { wood: 2 }, workSteps: STAGE, at: "door" },
  { takes: { wood: 2, metal: 1 }, workSteps: STAGE, at: "door" },
  { takes: { metal: 2 }, workSteps: STAGE, at: "door" },
]

// Smaller work: the bags of one good trip are enough for one of these.
const WING_ROOM: readonly StagePlan[] = [
  // The boards and the door, and then the pipes
  { takes: { wood: 1 }, workSteps: STAGE, at: "door" },
  { takes: { wood: 1, metal: 1 }, workSteps: STAGE, at: "door" },
]

const ALL: Readonly<
  Record<ProjectId, Readonly<{ stages: readonly StagePlan[] }>>
> = {
  kitchen: {
    stages: [
      // The worktop, the stove, and what one cooks in
      { takes: { wood: 2 }, workSteps: STAGE, at: "pass" },
      { takes: { metal: 2, burner: 1 }, workSteps: STAGE, at: "cooker" },
      { takes: { pots: 2 }, workSteps: STAGE, at: "pot" },
    ],
  },
  "room-4": { stages: ROOM },
  "room-5": { stages: ROOM },
  "east-wing": {
    stages: [
      // The way in is cleared and propped up, and then there are wires for the lamps.
      { takes: { wood: 2 }, workSteps: STAGE, at: "site" },
      { takes: { metal: 1 }, workSteps: STAGE, at: "lamp" },
    ],
  },
  "room-6": { stages: WING_ROOM },
  "room-7": { stages: WING_ROOM },
  "room-8": { stages: WING_ROOM },
  "room-9": { stages: WING_ROOM },
  "room-10": { stages: WING_ROOM },
  // Two boards of a rack each, and the upper ones hang on brackets
  shelves: {
    stages: [
      { takes: { wood: 2 }, workSteps: STAGE, at: "shelves" },
      { takes: { wood: 2, metal: 1 }, workSteps: STAGE, at: "shelves" },
    ],
  },
  // Staves and hoops, and then a pot of sand and coal to run through
  barrel: {
    stages: [
      { takes: { wood: 2, metal: 1 }, workSteps: STAGE, at: "barrel" },
      { takes: { metal: 1, pots: 1 }, workSteps: STAGE, at: "barrel" },
    ],
  },
  scrubber: {
    stages: [
      // A bigger filter, a battery, and a seal around all of it: see scrubber.ts in src/game/sim
      { takes: { metal: 2 }, workSteps: STAGE, at: "scrubber" },
      { takes: { metal: 1, battery: 1 }, workSteps: STAGE, at: "scrubber" },
      { takes: { metal: 3, seal: 1 }, workSteps: STAGE, at: "scrubber" },
    ],
  },
}

/** What a kitchen that was built can make from the first. */
const COOKS: readonly (keyof typeof MENU_ITEMS.menu)[] = ["soup", "pancakes"]

export const PROJECTS = { projects: ALL, builtKitchenCooks: COOKS }
