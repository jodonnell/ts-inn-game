import { afterAll } from "vitest"
import { Vector3, type Object3D, type Scene } from "three"
import {
  createInnScene,
  type InnScene,
  type RoomNames,
} from "@/src/render/innScene"
import type { Frame } from "@/src/render/frame"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { inRoom } from "../places"
import { finderIn } from "./finding"
import { still } from "./still"

/*
 * The inn as it is drawn, for tests of what is in the picture.
 */

export const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: x * CONFIG.unitsPerTile, y: y * CONFIG.unitsPerTile })

/** The top left corner of a room, in space. */
export const cornerOf = (room: string) => toSpace(innWorld.rooms[room])

export type Places = Readonly<Record<string, Place>>

/** A new game with these players and no guest, changed as a test needs. */
/** Every key on the rack, as in a new game */
export const ON_RACK = createGame(innWorld, { seed: 1, players: [] }).keys

export const game = (
  places: Places,
  changes: Partial<GameState> = {},
): GameState => {
  const state = createGame(innWorld, { seed: 1, players: Object.keys(places) })
  return {
    ...state,
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    guests: [],
    mud: [],
    ...changes,
  }
}

export const guestAt = (place: Place) => ({
  ...createGame(innWorld, { seed: 1, players: [] }).guests[0],
  id: "gus",
  place,
})

export const mudAt = (id: string, place: Place): Mud => ({
  id,
  ...CONFIG.mudPatch,
  ...place,
  work: 0,
})

export const hall = at("hallway", 10, 8)

export const lobby = at("lobby", 10, 8)

export const room3 = at("room-3", 9, 10)

export const room1 = at("room-1", 9, 10)

export const ownRoom = at("manager-room", 4, 7)

/** The same a second later, when everyone has turned and settled. */
export const later = ({ previous, current, alpha }: Frame): Frame => {
  const step = current.step + CONFIG.stepsPerSecond
  return {
    previous: { ...previous, step },
    current: { ...current, step },
    alpha,
  }
}

/** Long after any step that a test shows */
export const LONG_AFTER = 100 * CONFIG.stepsPerDay

/**
 * The inn built once, for the tests that only look, as if it were new each time
 * it is asked for: it is shown with only someone else in it, long after
 * anything a test shows, so that nobody it had is left and nothing that moved
 * goes on from where it was.
 */
export const builtOnce = (roomNames?: RoomNames, world = innWorld) => {
  let inn: InnScene | undefined
  afterAll(() => inn?.dispose())
  return () => {
    inn ??= createInnScene(world, CONFIG, roomNames)
    const nobody = "nobody of the tests"
    const elsewhere = game({ [nobody]: hall }, { step: LONG_AFTER })
    inn.show(still(elsewhere), nobody)
    return inn
  }
}

export const builtInn = builtOnce()

export const sceneOf = (state: GameState, playerId = "ann") => {
  const inn = builtInn()
  inn.show(still(state), playerId)
  return inn
}

/** The same in an inn of its own, for a test that changes it. */
export const ownSceneOf = (state: GameState, playerId = "ann") => {
  const inn = createInnScene(innWorld)
  inn.show(still(state), playerId)
  return inn
}

const finders = new WeakMap<Scene, ReturnType<typeof finderIn>>()

export const find = (scene: Scene, name: string) => {
  const finder = finders.get(scene) ?? finderIn(scene)
  finders.set(scene, finder)
  const found = finder(name) as Object3D | undefined
  if (!found) throw new Error(`There is no ${name}`)
  return found
}

/** It works out only that one place, as all of the inn has far more. */
export const spotOf = (scene: Scene, name: string) =>
  find(scene, name).getWorldPosition(new Vector3())

/** The steps at which they get up in the opening scene, and at which it is over. */
export const LENGTH = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)

export const GET_UP = LENGTH - CONFIG.scene.steps.getUp
