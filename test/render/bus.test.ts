import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { createMoving } from "@/src/render/moving"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Rider } from "@/src/sim/state"
import { DAY, HOUR } from "../sim/saturday"
import { emptyInn } from "../sim/sallysDay"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const { x, y } = world.desk
/** An inn with somebody from the bus by the desk, and a player beside them. */
const withRider = (does: Rider["does"]): GameState => {
  const now = emptyInn(2, 12 * HOUR)
  const rider = {
    ...{ id: "rider-1", look: 1, place: world.desk, does, since: now.step },
    ...(does === "strays" && { room: "room-1" }),
  }
  const place = { x: x + 2 * CONFIG.unitsPerTile, y }
  return {
    ...{ ...now, players: [{ ...now.players[0], place }] },
    bus: { random: 1, came: 2 * DAY, riders: [rider], blocked: {} },
  }
}

describe("who comes by bus, in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())

  it("is where they are, and nowhere once the bus is gone", () => {
    const here = withRider("waits")
    inn.show(still(here), "ann")
    const at = inn.scene
      .getObjectByName("rider-1")!
      .getWorldPosition(new Vector3())
    const there = toSpace(world.desk, 0, CONFIG)
    expect(at.x).toBeCloseTo(there.x, 1)
    expect(at.z).toBeCloseTo(there.z, 1)
    inn.show(still({ ...here, bus: null }), "ann")
    expect(shownIn(inn.scene)).not.toContain("rider-1")
  })

  it("squirms in line, and only stands there where they have strayed to", () => {
    const poseOf = (does: Rider["does"]) =>
      deedOf(world, withRider(does), { kind: "rider", id: "rider-1" }, CONFIG)
        .pose
    expect(poseOf("waits")).toBe("shiver")
    expect(poseOf("strays")).toBe("stand")
  })

  it("steps as fast as they walk by the rules", () => {
    const { speedOf } = createMoving({ world }, CONFIG)
    const [rider] = withRider("waits").bus!.riders
    const { speed } = CONFIG.troubles.bus
    const who = { kind: "rider", id: rider.id } as const
    expect(speedOf(who, rider, speed - 2)).toBe(speed)
  })
})
