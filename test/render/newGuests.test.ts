import { afterAll, describe, expect, it } from "vitest"
import type { Mesh, Object3D } from "three"
import { ARMORER } from "@/src/render/armorer"
import { BAKER } from "@/src/render/baker"
import { LYLE, SALLY, AUGUSTE, RAMONA } from "@/src/render/staff"
import { LODGERS } from "@/src/render/lodgers"
import { createInnScene } from "@/src/render/innScene"
import { makePeopleShapes } from "@/src/render/people"
import { stepArrivals } from "@/src/sim/arrivals"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { at } from "../sim/saturday"
import { still } from "./still"
import { busyMorning } from "../sim/busyMorning"

const { comes, looks } = CONFIG.arrivals
const morning = busyMorning(innWorld, { seed: 1, players: ["ann"] })
const start = {
  ...morning,
  guests: morning.guests.filter(({ wasHere }) => wasHere),
}
/** The game with four more, who are all at the end of the street. */
const due = Array.from({ length: 4 }, () => comes.from)
const later = { ...at(start, comes.from), arrivals: { day: 0, came: 0, due } }
/** All at once, however much else there is to do */
const come = due.reduce<GameState>(
  (state) => ({
    ...state,
    ...stepArrivals(innWorld, state, CONFIG),
  }),
  later,
)

const everythingIn = (scene: Object3D) => {
  const all: Object3D[] = []
  scene.traverse((each) => all.push(each))
  return all
}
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
    const newIds = come.guests.flatMap(({ id, wasHere }) =>
      wasHere ? [] : [id],
    )
    expect(newIds).toHaveLength(due.length)
    // Only whether it is so is compared: a whole inn is far too much to print.
    for (const id of newIds)
      expect(before.has(scene.getObjectByName(id)!), id).toBe(true)
    const shapes = come.guests.map(({ id }) => shapeOf(scene, id).id)
    // Who sleeps is in their pyjamas, and the others are dressed.
    expect(new Set(shapes).size).toBe(come.guests.length)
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
  // Last come people from the town, who may stay as guests too.
  const { looks: town, regulars } = CONFIG.bar.town
  const { ofTheirOwn: known } = CONFIG.arrivals
  const ofTown = [
    ...Array.from({ length: town.to - town.from }, (_, i) => town.from + i),
    ...Object.values(regulars).map(({ look }) => look),
  ]
  const own = [
    ...new Set(ofTown),
    // And those who are brought home from the town around the inn
    ...[BAKER, ARMORER, SALLY, LYLE, AUGUSTE, RAMONA].map(
      (each) => LODGERS.indexOf(each) + 1,
    ),
    // And who comes back as themselves
    ...Array.from({ length: known.to - known.from }, (_, i) => known.from + i),
  ]
  const count = looks + own.length
  expect(sleepers).toHaveLength(count)
  expect(dressed).toHaveLength(count)
  expect(own.toSorted((one, other) => one - other)).toEqual(
    own.map((_, i) => looks + 1 + i),
  )
})
