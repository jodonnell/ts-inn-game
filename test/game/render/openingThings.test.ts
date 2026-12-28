import { PointLight, type Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createLanternView } from "@/src/game/render/lantern"
import { createOpeningThings } from "@/src/game/render/openingThings"
import { atNight, openingInTown } from "@/src/game/sim/opening"
import { THINGS, thingsIn } from "@/src/game/sim/openingActs"
import type { OpeningThing, WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, withAt, withTown } from "../sim/days"

/* What lies in the lean-to in the opening, and the light that one sees it by. */

const { unitsPerTile: TILE } = CONFIG
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([
      undefined,
      undefined,
      [createLanternView, createOpeningThings],
    ] as const),
  )
})
afterAll(() => inn.dispose())

const inLeanTo = placeOf(innWorld.rooms, {
  room: "lean-to",
  marker: "entrance",
})
const opens = openingInTown(innWorld, { seed: 5, players: ["ann"] })
const there = (took: readonly OpeningThing[]) =>
  withAt(
    withTown(opens, {
      opening: { ...opens.town!.opening!, at: "seeks", took },
    }),
    inLeanTo,
  )
const seen = (state: WholeState, isIt: (each: Object3D) => boolean) => {
  const drawn = atNight(innWorld, state)
  inn.show({ previous: drawn, current: drawn, alpha: 1 }, "ann")
  const all: Object3D[] = []
  inn.scene.traverseVisible((each) => {
    if (isIt(each)) all.push(each)
  })
  return all
}
const things = (state: WholeState) =>
  seen(state, ({ name }) => name.startsWith("to take: ")).map(({ name }) =>
    name.slice("to take: ".length),
  )

it("shows each thing until it is taken", () => {
  expect(things(there([])).toSorted()).toEqual(THINGS.toSorted())
  expect(things(there(["pistol"])).toSorted()).toEqual(["can", "siphon"])
  expect(things(there(THINGS))).toEqual([])
})

it("has each where E takes it", () => {
  for (const { what, place } of thingsIn(innWorld, there([]))) {
    const [mesh] = seen(there([]), ({ name }) => name === `to take: ${what}`)
    const { x, z } = mesh.position
    expect(Math.hypot(x - place.x / TILE, z - place.y / TILE)).toBeLessThan(0.5)
  }
})

it("shows none of them on any other day", () => {
  expect(things(withAt(begun(), inLeanTo))).toEqual([])
})

it("has a light by the generator besides the lantern", () => {
  const lights = seen(
    there([]),
    (each) => each instanceof PointLight && each.intensity > 0,
  )
  expect(lights.length).toBeGreaterThan(1)
})
