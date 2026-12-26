import { afterAll, describe, expect, it } from "vitest"
import type { BufferGeometry, Mesh, Object3D } from "three"
import { BAKER } from "@/src/render/baker"
import { LODGERS } from "@/src/render/lodgers"
import { createInnScene } from "@/src/render/innScene"
import { makePeopleShapes } from "@/src/render/people"
import { stepArrivals } from "@/src/sim/arrivals"
import { STORY_LOOKS } from "@/src/sim/config/storyPeople"
import { CONFIG } from "@/src/sim/config"
import { besideToilet } from "@/src/sim/plumbing"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { at } from "../sim/saturday"
import { still } from "./still"

const { comes, looks } = CONFIG.arrivals
const start = createGame(innWorld, { seed: 1, players: ["ann"] })
/** The game with four more, who are all at the end of the street. */
const due = Array.from({ length: 4 }, () => comes.from)
const later = { ...at(start, comes.from), arrivals: { day: 0, came: 0, due } }
const come: GameState = { ...later, ...stepArrivals(innWorld, later, CONFIG) }

const everythingIn = (scene: Object3D) => {
  const all: Object3D[] = []
  scene.traverse((each) => all.push(each))
  return all
}
const sizeOf = (shape: BufferGeometry) => shape.getAttribute("position").count
const shapeOf = (scene: Object3D, id: string) =>
  (scene.getObjectByName(id) as Mesh).geometry

describe("new guests, as they are drawn", () => {
  const inn = createInnScene(innWorld)
  afterAll(() => inn.dispose())
  const show = (state: GameState) => {
    inn.show(still(state), "ann")
    return inn.scene
  }

  it("each look like nobody else there, with nothing made while the game goes on", () => {
    const before = new Set(everythingIn(show(start)))
    const scene = show(come)
    const newIds = come.guests.flatMap(({ id, cameLater }) =>
      cameLater ? [id] : [],
    )
    expect(newIds).toHaveLength(due.length)
    // Only whether it is so is compared: a whole inn is far too much to print.
    for (const id of newIds)
      expect(before.has(scene.getObjectByName(id)!), id).toBe(true)
    const shapes = come.guests.map(({ id }) => shapeOf(scene, id).id)
    // Who sleeps is in their pyjamas, and the others are dressed.
    expect(new Set(shapes).size).toBe(come.guests.length)
  })

  it("has a plumber look like one, with a plunger to hand and nothing made for him", () => {
    const before = new Set(everythingIn(show(start)))
    const [first] = come.guests.filter(({ cameLater }) => cameLater)
    const place = besideToilet(innWorld, "room-1", CONFIG)!
    const plumber = {
      isReal: false,
      knows: "askForTools",
      jobs: { rooms: ["room-1"], steps: 1 },
    } as const
    const him: Guest = { ...first, plan: "plumb", place, plumber }
    const beside = { ...come.players[0], place }
    const state = { ...come, guests: [him], players: [beside] }
    inn.show(still(state), "ann")
    const { dressed, sleepers } = makePeopleShapes()
    const drawn = inn.scene.getObjectByName(him.id)!
    expect(before.has(drawn)).toBe(true)
    const sizes = [...dressed, ...sleepers].map(sizeOf)
    expect(sizes).not.toContain(sizeOf(shapeOf(inn.scene, him.id)))
    const plungers = everythingIn(drawn).filter(
      ({ name, visible }) => visible && name.endsWith("plunger"),
    )
    expect(plungers).not.toEqual([])
  })

  it("leave everybody else the look they have, also once some have gone", () => {
    const { id } = start.guests.findLast(({ wasHere }) => wasHere)!
    const look = shapeOf(show(start), id)
    show({ ...start, guests: [] })
    const left = start.guests.filter((guest) => guest.id === id)
    const now = shapeOf(show({ ...start, guests: left }), id)
    expect(now === look).toBe(true)
  })
})

it("has as many looks as the rules say, awake and in bed", () => {
  const { sleepers, dressed } = makePeopleShapes()
  // Without that of the walk-in from the storm, and then those of guests with a name, of
  // whom Priscilla Oake is another
  const named = Object.values(CONFIG.named).flatMap(({ look }) => look ?? [])
  // Who comes under several names has one look in all of them.
  const ofStories = Object.values(STORY_LOOKS)
  // Last come people from the town, who may stay as guests too.
  const { looks: town, regulars } = CONFIG.bar.town
  const ofTown = [
    ...Array.from({ length: town.to - town.from }, (_, i) => town.from + i),
    ...Object.values(regulars).map(({ look }) => look),
  ]
  const own = [
    ...new Set([...named, ...ofStories, CONFIG.keepsakes.look, ...ofTown]),
    // And the baker, who comes from the town around the inn
    LODGERS.indexOf(BAKER) + 1,
  ]
  const count = looks - 1 + own.length
  expect(sleepers).toHaveLength(count)
  expect(dressed).toHaveLength(count)
  expect(own.toSorted((one, other) => one - other)).toEqual(
    own.map((_, i) => looks + i),
  )
})
