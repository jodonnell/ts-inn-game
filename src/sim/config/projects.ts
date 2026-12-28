import type { MENU_ITEMS } from "./menu"

/* What is built by hand in an inn with a town around it: see projects.ts. */

/** What a stage can take. The town has things of the same names: see gives.ts there. */
export type Material = "wood" | "metal" | "burner" | "pots"

export type ProjectId = "kitchen" | "room-4" | "room-5"

/** One stage of a project. */
export type StagePlan = Readonly<{
  /** What it takes, and how many of each. All of it is used up as work on it begins. */
  takes: Readonly<Partial<Record<Material, number>>>
  /** How many steps one person takes for it. */
  workSteps: number
  /**
   * Where it is worked on: at the furniture of this kind in the kitchen, or at the door of a
   * room that is boarded up.
   */
  at: "pass" | "cooker" | "pot" | "door"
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
}

/** What a kitchen that was built can make from the first. */
const COOKS: readonly (keyof typeof MENU_ITEMS.menu)[] = ["soup", "pancakes"]

export const PROJECTS = { projects: ALL, builtKitchenCooks: COOKS }
