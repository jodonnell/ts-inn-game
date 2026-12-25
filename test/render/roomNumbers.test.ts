import { afterAll, describe, expect, it } from "vitest"
import type { Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { dropNumbers, numberIdOf } from "@/src/sim/numbers"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { still } from "./still"

const ROOMS = Object.keys(world.guestRooms)
const [ONE, OTHER, THIRD] = ROOMS
const start = createGame(world, { seed: 1, players: ["ann"] })
const inHallway: GameState = {
  ...start,
  players: [
    { ...start.players[0], place: world.guestRooms[ONE].hallwayEntrance },
  ],
}
const fallen = dropNumbers(world, inHallway, CONFIG)

const inn = createInnScene(world)
afterAll(() => inn.dispose())

const isDrawn = (object: Object3D | null): boolean =>
  object === null || (object.visible && isDrawn(object.parent))
/** The names of all that has to do with numbers and is drawn. */
const drawn = (state: GameState) => {
  inn.show(still(state), "ann")
  const names: string[] = []
  inn.scene.traverse((object) => {
    if (/^(number|door signs)/.test(object.name) && isDrawn(object))
      names.push(object.name)
  })
  return names
}

describe("the numbers of guest rooms", () => {
  it("are on the doors, and else lie on the floor", () => {
    expect(new Set(drawn(inHallway))).toEqual(new Set(["door signs"]))
    expect(drawn(fallen).toSorted()).toEqual(ROOMS.map(numberIdOf).toSorted())
  })

  it("are drawn on the doors that they were hung on, right or wrong", () => {
    const rest = Object.fromEntries(
      Object.entries(fallen.numbers).filter(
        ([id]) => id !== numberIdOf(ONE) && id !== numberIdOf(THIRD),
      ),
    )
    const wrongNumbers = { [OTHER]: ONE }
    const names = drawn({ ...fallen, numbers: rest, wrongNumbers })
    expect(names).toContain(`number of ${ONE} on ${OTHER}`)
    expect(names).toContain(`number of ${THIRD} on ${THIRD}`)
    expect(names.filter((name) => name.includes(" on "))).toHaveLength(2)
    expect(names).not.toContain(numberIdOf(ONE))
  })

  it("are in the hand of whoever carries one", () => {
    const held = { kind: "carried", by: "ann" } as const
    const numbers = { [numberIdOf(ONE)]: held }
    expect(drawn({ ...inHallway, numbers })).toContain(numberIdOf(ONE))
  })
})
