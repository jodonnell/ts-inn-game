import { Box3, type Object3D } from "three"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { WALL_HEIGHT } from "@/src/render/wallSize"
import { createKeepsakesView, KEPT } from "@/src/game/render/keepsakes"
import type { WholeState } from "@/src/game/sim/state"
import { REGULARS } from "@/src/game/sim/stories/regulars"
import type { Stories } from "@/src/game/sim/stories/state"
import { innWorld } from "@/src/sim/rooms"
import { CONFIG } from "@/src/sim/config"
import { roomAt } from "@/src/sim/world"
import { begun, withTown } from "../sim/days"

/* What stays of the stories, on a shelf in the lobby and on the wall over it. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createKeepsakesView]] as const),
  )
})
afterAll(() => inn.dispose())

const ALL = KEPT.map(({ id }) => id)
const has = (made: Stories["made"]) =>
  withTown(begun(), { stories: { residents: {}, made } })
const isSeen = (object: Object3D | null): boolean =>
  object === null || (object.visible && isSeen(object.parent))
const thing = (id: string) => inn.scene.getObjectByName(`kept: ${id}`)!
const seenOf = (state: WholeState) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  return ["shelf", ...ALL].filter((id) => isSeen(thing(id)))
}

describe("what stays of the stories", () => {
  it("is there from when it came, with a shelf for it", () => {
    expect(seenOf(begun())).toEqual([])
    for (const id of ALL) expect(seenOf(has([id]))).toEqual(["shelf", id])
    expect(seenOf(has(ALL))).toEqual(["shelf", ...ALL])
  })

  it("is there of everybody who comes back", () => {
    for (const { leaves } of Object.values(REGULARS))
      expect(ALL).toContain(leaves)
  })

  it("isn't in the classic game", () => {
    const { town: _, ...usual } = has(ALL)
    void _
    expect(seenOf(usual)).toEqual([])
  })

  it("hangs or stands on the left wall behind the desk, and nothing in another's way", () => {
    seenOf(has(ALL))
    const { unitsPerTile: TILE } = CONFIG
    const { furniture } = innWorld.rooms[roomAt(innWorld, innWorld.desk)]
    const desk = furniture.find(({ kind }) => kind === "desk")!
    const boxes = ALL.map((id) => new Box3().setFromObject(thing(id)))
    for (const { min, max } of boxes) {
      expect(min.x).toBeGreaterThanOrEqual(desk.x / TILE - 0.01)
      expect(max.x).toBeLessThan(desk.x / TILE + 0.5)
      expect(max.y).toBeLessThan(WALL_HEIGHT)
      expect(max.z).toBeLessThan(desk.y / TILE)
    }
    boxes.forEach((one, i) =>
      boxes
        .slice(i + 1)
        .forEach((other) => expect(one.intersectsBox(other)).toBe(false)),
    )
  })
})
