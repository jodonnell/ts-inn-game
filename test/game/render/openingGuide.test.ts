import type { Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createOpeningGuide } from "@/src/game/render/openingGuide"
import { createOpeningThings } from "@/src/game/render/openingThings"
import { atNight, openingInTown } from "@/src/game/sim/opening"
import { THINGS } from "@/src/game/sim/openingActs"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { doorTowards } from "@/src/sim/doors"
import { generatorIn } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, placeOf, roomAt } from "@/src/sim/world"
import { withAt, withTown } from "../sim/days"

/* What has a line round it in the opening, for players to see what to do next. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([
      undefined,
      undefined,
      [createOpeningThings, createOpeningGuide],
    ] as const),
  )
})
afterAll(() => inn.dispose())

const leanTo = generatorIn(innWorld)!.room
const street = roomAt(innWorld, innWorld.wayOut!)
const own = roomAt(innWorld, middleOf(innWorld.vacancy!.switch))
/** The rooms from the one they sleep in to the generator. */
const WAY = [own, "lobby", "hallway", "supply-closet", leanTo]

const opens = openingInTown(innWorld, { seed: 5, players: ["ann"] })
const marked = (room: string, more: Partial<Opening>, isPowered = false) => {
  const [marker] = Object.keys(innWorld.rooms[room].markers)
  const state: WholeState = withAt(
    withTown(
      { ...opens, ...(isPowered && { power: null }) },
      { opening: { ...opens.town!.opening!, ...more } },
    ),
    placeOf(innWorld.rooms, { room, marker }),
  )
  const current = atNight(innWorld, state)
  inn.show({ previous: current, current, alpha: 1 }, "ann")
  const names = new Set<string>()
  inn.scene.traverseVisible(({ name }: Object3D) => {
    if (name.startsWith("goes in ")) names.add(name.slice("goes in ".length))
  })
  return [...names].toSorted()
}
const doorTo = (from: string, to: string) => [
  `door ${doorTowards(innWorld, from, [to])}`,
]

it("is nothing while they sleep, or as the name of the game is seen", () => {
  expect(marked(own, { at: "wakes" })).toEqual([])
  expect(marked(own, { at: "title", lit: {} }, true)).toEqual([])
})

it("is each door on the way to the generator, and then what is still to be taken there", () => {
  for (const room of WAY.slice(0, -1))
    expect(marked(room, { at: "seeks" })).toEqual(doorTo(room, leanTo))
  expect(marked(leanTo, { at: "seeks" })).toEqual(THINGS.toSorted())
  expect(marked(leanTo, { at: "seeks", took: ["can"] })).toEqual([
    "pistol",
    "siphon",
  ])
})

it("is each door on the way out once they have all of it", () => {
  for (const room of WAY)
    expect(marked(room, { at: "seeks", took: THINGS })).toEqual(
      doorTo(room, street),
    )
})

it("is the way back to the generator with fuel, and that itself", () => {
  const pours = { at: "pours", took: THINGS } as const
  expect(marked("lobby", pours)).toEqual(doorTo("lobby", leanTo))
  expect(marked(leanTo, pours)).toEqual(["generator"])
})

it("is the way to their own room once there is power, and the switch in it", () => {
  const lights = { at: "lights", took: THINGS, lit: {} } as const
  for (const room of WAY.slice(1))
    expect(marked(room, lights, true)).toEqual(doorTo(room, own))
  expect(marked(own, lights, true)).toEqual(["sign switch"])
})
