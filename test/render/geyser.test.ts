import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { puddleId } from "@/src/sim/erupting"
import { toiletOf } from "@/src/sim/jobs"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { still } from "./still"

const game = createGame(inn, { seed: 1, players: ["ann"] })
const [ROOM, OTHER] = ["room-3", "room-1"]
const { hallwayEntrance } = inn.guestRooms[ROOM]
const bathroomOf = (room: string) =>
  middleOf(inn.rooms[inn.guestRooms[room].bathroom!].floors[0])
const STEP = 1000

/** The toilets of these rooms erupt, the first of which has been worked on. */
const erupting = (
  place: Place,
  { work = 0, rooms = [ROOM], next = "", step = STEP } = {},
): GameState => ({
  ...{ ...game, step, playFrom: 0, mud: [], guests: [] },
  players: [{ id: "ann", place }],
  geyser: {
    ...{ since: 0, spreadsFrom: 0 },
    toilets: Object.fromEntries(
      rooms.map((room, i) => [room, { since: 0, work: i === 0 ? work : 0 }]),
    ),
    ...(next && { next: { room: next, at: STEP + 100, work: 0 } }),
  },
})

const built = createInnScene(inn)
afterAll(() => built.dispose())
/** What is seen of what has a name. */
const seenOf = (name: string, state: GameState, isCalm = false) => {
  built.show(still(state), "ann", isCalm)
  built.scene.updateMatrixWorld()
  const found: Object3D[] = []
  built.scene.traverseVisible((each) => {
    if (each.name === name) found.push(each)
  })
  return found.map((each) => new Box3().setFromObject(each))
}

describe("a geyser", () => {
  it("shoots up out of its toilet, lower as that is plunged", () => {
    const [jet, ...others] = seenOf("geyser", erupting(bathroomOf(ROOM)))
    expect(others).toEqual([])
    const toilet = toSpace(middleOf(toiletOf(inn, ROOM)!))
    expect(jet.min.x).toBeLessThan(toilet.x)
    expect(jet.max.x).toBeGreaterThan(toilet.x)
    expect(jet.max.y).toBeGreaterThan(1.2)
    const work = CONFIG.geyser.plungeSteps - 10
    const [low] = seenOf("geyser", erupting(bathroomOf(ROOM), { work }))
    expect(low.max.y).toBeLessThan(jet.max.y / 1.5)
  })

  it("moves, but not for who wants no motion", () => {
    const topAt = (step: number, isCalm: boolean) =>
      seenOf("geyser", erupting(bathroomOf(ROOM), { step }), isCalm)[0].max.y
    const tops = [0, 3, 6, 9].map((later) => topAt(STEP + later, false))
    expect(new Set(tops).size).toBeGreaterThan(1)
    const calm = [0, 3, 6, 9].map((later) => topAt(STEP + later, true))
    expect(new Set(calm).size).toBe(1)
  })

  it("bubbles up a little in a toilet that gurgles", () => {
    const state = erupting(bathroomOf(OTHER), { next: OTHER })
    const [bubbles] = seenOf("geyser", state)
    expect(bubbles.max.y).toBeGreaterThan(0.4)
    expect(bubbles.max.y).toBeLessThan(0.9)
    expect(seenOf("flood", state)).toEqual([])
  })

  it("floods each bathroom that has one", () => {
    const state = erupting(hallwayEntrance, { rooms: [ROOM, OTHER] })
    expect(seenOf("seep", state).length).toBe(2)
  })

  it("leaves puddles, which are no mud", () => {
    const { mudPatch } = CONFIG
    const { x, y } = hallwayEntrance
    const state: GameState = {
      ...{ ...game, geyser: undefined, guests: [] },
      players: [{ id: "ann", place: hallwayEntrance }],
      mud: [{ ...mudPatch, x, y, id: puddleId(1, ROOM), work: 0 }],
    }
    expect(seenOf("puddle", state)).toHaveLength(1)
    expect(seenOf("mud", state)).toEqual([])
    const muddy = { ...state, mud: [{ ...state.mud[0], id: "mud-1-gus" }] }
    expect(seenOf("puddle", muddy)).toEqual([])
    expect(seenOf("mud", muddy)).toHaveLength(1)
  })
})
