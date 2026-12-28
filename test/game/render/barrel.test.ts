import { Box3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createBarrelView } from "@/src/game/render/barrel"
import { BARREL } from "@/src/game/sim/barrel"
import type { WholeState } from "@/src/game/sim/state"
import { withWeather } from "@/src/game/sim/weather"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, withAt, withTown } from "../sim/days"

/* What is seen of the rain barrel at its tap: how far it is built, and how full it is. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createBarrelView]] as const),
  )
})
afterAll(() => inn.dispose())

const inRoom = withAt(
  withWeather(begun(), "dry"),
  placeOf(innWorld.rooms, { room: "manager-room", marker: "by-desk" }),
)
const built = (portions: number): WholeState => {
  const { barrel: _, ...projects } = inRoom.projects!
  void _
  const left = portions * BARREL.portion
  const barrel = { since: inRoom.step, left }
  return withTown({ ...inRoom, projects }, { barrel })
}
const seen = (state: WholeState) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all = new Map<string, Box3>()
  inn.scene.traverseVisible((each) => {
    if (each.name.includes("barrel"))
      all.set(each.name, new Box3().setFromObject(each))
  })
  return all
}

it("has nothing on it before anything is built, and then more by each stage", () => {
  const { barrel } = inRoom.projects!
  const withStage = (stage: number) => ({
    ...inRoom,
    projects: { ...inRoom.projects!, barrel: { ...barrel, stage } },
  })
  expect(seen(withStage(0)).size).toBe(0)
  expect([...seen(withStage(1)).keys()]).toEqual(["barrel, mended"])
  expect([...seen(built(0)).keys()]).toEqual([
    "barrel, mended",
    "barrel, filter",
  ])
})

it("shows how full it is", () => {
  const heights = [1, BARREL.holds / 2, BARREL.holds].map((portions) => {
    const { min, max } = seen(built(portions)).get("water in the barrel")!
    return max.y - min.y
  })
  const [little, half, full] = heights
  expect(half).toBeCloseTo(full / 2, 5)
  expect(little).toBeCloseTo(full / BARREL.holds, 5)
})
