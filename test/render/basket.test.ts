import { describe, expect, it } from "vitest"
import { Box3, Mesh, Vector3 } from "three"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Player } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import {
  ownSceneOf,
  find,
  game,
  later,
  room1,
  room3,
  sceneOf,
  spotOf,
} from "./shownInn"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const OWNS = { owns: ["basket"] } as const
const { holds } = CONFIG.shop.basket
const [ANNS, BOBS] = ["room-1", "room-2"].map((room) =>
  innWorld.rooms[room].litter.map(({ id }) => id).slice(0, holds - 1),
)
const held = (by: string) => ({ kind: "carried", by }) as const
const inHands = (by: string, ids: readonly string[]) =>
  Object.fromEntries(ids.map((id) => [id, held(by)]))

/** Ann and Bob in a room, with this in hand, each with a basket or without. */
const inn = (
  change: Partial<GameState>,
  has: Partial<Player> = OWNS,
  bobAt = room1,
): GameState => {
  const state = game({ ann: room1, bob: bobAt })
  return {
    ...{ ...state, ...change },
    players: state.players.map((each) => ({ ...each, ...has })),
    litter: { ...state.litter, ...change.litter },
  }
}
const FULL = {
  litter: { ...inHands("ann", ANNS), ...inHands("bob", BOBS) },
  linen: {
    "linen-1": { ...held("ann"), is: "used" },
    "linen-2": { ...held("bob"), is: "clean" },
  },
} as const

describe("a basket", () => {
  const { scene, show } = sceneOf(inn({}))
  const basketOf = (id: string) => `${id}: basket`
  const boxOf = (name: string) => new Box3().setFromObject(find(scene, name))

  it("is on the arm of each player who has something in it, all of it side by side", () => {
    show(later(still(inn(FULL))), "ann")
    scene.updateMatrixWorld()
    for (const [id, ids] of [
      ["ann", [...ANNS, "linen-1"]],
      ["bob", [...BOBS, "linen-2"]],
    ] as const) {
      expect(shownIn(scene)).toContain(basketOf(id))
      const from = spotOf(scene, basketOf(id)).sub(spotOf(scene, id))
      expect(from.y).toBeGreaterThan(0.2)
      expect(Math.hypot(from.x, from.z)).toBeLessThan(0.7)
      const basket = boxOf(basketOf(id))
      const middles = ids.map((each) => {
        expect(shownIn(scene)).toContain(each)
        return boxOf(each).getCenter(new Vector3())
      })
      for (const [i, middle] of middles.entries()) {
        expect(basket.containsPoint(middle), ids[i]).toBe(true)
        for (const other of middles.slice(i + 1))
          expect(middle.distanceTo(other)).toBeGreaterThan(0.1)
      }
    }
    const [anns, bobs] = ["ann", "bob"].map(
      (id) => (find(scene, basketOf(id)) as Mesh).geometry,
    )
    expect(anns).toBe(bobs)
  })

  it("holds things smaller than they are on a floor", () => {
    const [id] = ANNS
    const widthOf = (state: GameState) => {
      show(later(still(state)), "ann")
      scene.updateMatrixWorld()
      const { max, min } = boxOf(id)
      return max.x - min.x
    }
    const { x, y } = room1
    const lying = { litter: { [id]: { kind: "floor", x, y } } } as const
    const onFloor = widthOf(inn(lying))
    expect(widthOf(inn(FULL))).toBeLessThan(onFloor)
    expect(widthOf(inn(lying))).toBeCloseTo(onFloor)
  })

  it("isn't seen with nothing in it, with a bag in hand, or without having one", () => {
    const [id] = ANNS
    const one = { litter: { [id]: held("ann") } }
    for (const state of [
      inn({}),
      inn({ bags: { "bag-1": held("ann") } }),
      inn(one, {}),
    ]) {
      show(later(still(state)), "ann")
      expect(shownIn(scene)).not.toContain(basketOf("ann"))
    }
    show(later(still(inn(one))), "ann")
    expect(shownIn(scene)).toContain(basketOf("ann"))
  })

  it("is seen only with who has it", () => {
    show(later(still(inn(FULL, OWNS, room3))), "ann")
    expect(shownIn(scene)).toContain(basketOf("ann"))
    expect(shownIn(scene)).not.toContain(basketOf("bob"))
  })

  it("is of a shape that is there from the start, as none is to be made in play", () => {
    const own = ownSceneOf(inn({}))
    const shapes = new Set<unknown>()
    own.scene.traverse((each) => {
      if (each instanceof Mesh) shapes.add(each.geometry)
    })
    own.show(later(still(inn(FULL))), "ann")
    for (const name of [basketOf("ann"), basketOf("bob"), "linen-1"])
      expect(shapes).toContain((find(own.scene, name) as Mesh).geometry)
    own.dispose()
  })
})
