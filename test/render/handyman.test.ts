import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { createMoving } from "@/src/render/moving"
import { toSpace } from "@/src/render/space"
import { CONFIG } from "@/src/sim/config"
import { LYLE } from "@/src/sim/hiring"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { isLyleHere, lyleIn, morning, playDay } from "../sim/lylesDay"
import { HOUR } from "../sim/saturday"
import { shownIn } from "./looking"
import { still } from "./still"

const day = playDay(morning(), 11 * HOUR)
const there = day.filter(isLyleHere)
const deed = (state: GameState) =>
  deedOf(world, state, { kind: "handyman", id: LYLE }, CONFIG)
/** He is at a chore whose id begins so, or on his way to it. */
const isAt = (chore: string, isThere: boolean) => (state: GameState) => {
  const { busy } = lyleIn(state)
  return (busy?.id.startsWith(chore) ?? false) && busy!.steps > 0 === isThere
}

describe("what Lyle is seen doing", () => {
  it.each([
    ["web", "sweep"],
    ["board", "repair"],
  ])("is working on a %s, up to it, with his face to it", (chore, pose) => {
    const all = there.filter(isAt(chore, true)).map((state) => ({
      state,
      deed: deed(state),
    }))
    expect(all.length).toBeGreaterThan(20)
    for (const { state, deed } of all) {
      expect(deed.pose).toBe(pose)
      expect(deed.job).not.toBeNull()
      expect(deed.towards).toEqual(deed.job)
      expect(isStuckIn(world, state.doors, deed.from!, CONFIG)).toBe(false)
    }
  })

  it("is only walking on his way to one", () => {
    expect(deed(there.find(isAt("web", false))!)).toMatchObject({
      ...{ pose: "stand", job: null, holds: null, holdsKey: false },
    })
  })
})

it("draws Lyle as fast as he walks by the rules", () => {
  const { speedOf } = createMoving(world, CONFIG)
  const who = { kind: "handyman", id: LYLE } as const
  const him = { id: LYLE, place: world.desk }
  const { speed } = CONFIG.handyman
  for (const came of [speed, speed - 2, speed / 3])
    expect(speedOf(who, him, came)).toBe(speed)
})

describe("Lyle in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  /** As seen by a player who is in the same room. */
  const show = (state: GameState) => {
    const place = state.handyman?.here?.place ?? world.wayOut!
    const players = [{ ...state.players[0], place }]
    inn.show(still({ ...state, players }), "ann")
    return inn.scene
  }

  it("is where he is, and nowhere before he comes", () => {
    const walks = there.find(isAt("web", false))!
    const mesh = show(walks).getObjectByName(LYLE)!
    const { x, z } = toSpace(lyleIn(walks).place, 0, CONFIG)
    const at = mesh.getWorldPosition(new Vector3())
    expect(at.x).toBeCloseTo(x, 1)
    expect(at.z).toBeCloseTo(z, 1)
    expect(shownIn(show(day[0]))).not.toContain(LYLE)
  })
})
