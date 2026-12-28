import { Box3, type Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createDoorstep } from "@/src/game/render/doorstep"
import { atNight, openingInTown } from "@/src/game/sim/opening"
import { doorstepOf } from "@/src/game/sim/places"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, placeOf, type Place } from "@/src/sim/world"
import { frontDoorOf } from "@/src/sim/ways"
import { withAt, withTown } from "../sim/days"

/* What is seen of the outside from the lobby in the opening: a step before the door, and no more. */

const { unitsPerTile: TILE } = CONFIG
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createDoorstep]] as const),
  )
})
afterAll(() => inn.dispose())

const door = frontDoorOf(innWorld)!
const inLobby = placeOf(innWorld.rooms, { room: "lobby", marker: "front-door" })
const seen = (isOpen: boolean, place: Place = inLobby) => {
  const opens = openingInTown(innWorld, { seed: 5, players: ["ann"] })
  const opening = { ...opens.town!.opening!, at: "seeks" as const }
  const state = {
    ...withAt(withTown(opens, { opening }), place),
    doors: { ...opens.doors, [door.id]: isOpen },
  }
  const current = atNight(innWorld, state)
  inn.show({ previous: current, current, alpha: 1 }, "ann")
  const all: Object3D[] = []
  inn.scene.traverseVisible((each) => void all.push(each))
  return all
}
const named = (all: readonly Object3D[], name: string) =>
  all.find((each) => each.name === name)

it("is a step right before the open door, and nothing of the street", () => {
  const all = seen(true)
  const step = new Box3().setFromObject(named(all, "doorstep")!)
  expect(step.min.x).toBeLessThan(door.x / TILE + 0.5)
  expect(step.max.x).toBeGreaterThan((door.x + door.width) / TILE - 0.5)
  // From the doorway on, and not further than a small step
  const { y } = door.doorway!
  expect(step.max.z).toBeGreaterThan(y / TILE)
  expect(step.min.z).toBeGreaterThan(y / TILE - 0.6)
  expect(named(all, "sign out front")).toBeUndefined()
})

it("is seen just so by who waits out there for the other, whatever becomes of the door", () => {
  const place = middleOf(doorstepOf(innWorld)!)
  for (const isOpen of [true, false]) {
    const all = seen(isOpen, place)
    expect(named(all, "doorstep")).toBeDefined()
    expect(named(all, "sign out front")).toBeUndefined()
    expect(named(all, "stove")).toBe(named(seen(true), "stove"))
  }
})

it("isn't there while the door is shut", () => {
  expect(named(seen(false), "doorstep")).toBeUndefined()
})
