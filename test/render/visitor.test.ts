import { afterAll, describe, expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import type { EndingPart } from "@/src/sim/ending"
import { leaderInBed } from "@/src/sim/morningAfter"
import { visitorAt } from "@/src/sim/visitor"
import { VISITOR } from "@/src/sim/ending"
import { BEHIND_DESK, gameWith, IN_HALLWAY } from "../ui/inn"
import { SERVED, startOf } from "../ending"
import { bookedInn } from "../bookedInn"
import { quietInn as inn } from "../quietInn"
import { at, DAY, HOUR, PILE_UP_OVER } from "../sim/saturday"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const scene = createInnScene(inn)
afterAll(() => scene.dispose())

const stateIn = (part: EndingPart, place = BEHIND_DESK) =>
  gameWith(
    { ann: { place } },
    { ...SERVED, step: startOf(part) + 5, guests: [] },
  )
const shownAt = (...at: Parameters<typeof stateIn>) => {
  const state = stateIn(...at)
  scene.show(still(state), "ann")
  return shownIn(scene.scene)
}

describe("the one who has reserved a room", () => {
  it("is seen from when they come in until they are gone", () => {
    expect(shownAt("headlights")).not.toContain(VISITOR)
    for (const part of ["comesIn", "asks", "getsKids", "goesOut"] as const)
      expect(shownAt(part)).toContain(VISITOR)
    expect(shownAt("quiet")).not.toContain(VISITOR)
  })

  it("isn't seen from another room", () => {
    expect(shownAt("asks", IN_HALLWAY)).not.toContain(VISITOR)
  })

  it("faces the desk while they wait, and talks while they say something", () => {
    const who = { kind: "visitor", id: VISITOR } as const
    const asks = stateIn("asks")
    const { place } = visitorAt(inn, asks, CONFIG)!
    const deed = deedOf(inn, asks, who, CONFIG)
    expect(deed.pose).toBe("stand")
    expect(deed.towards!.y).toBeLessThan(place.y)
    const talk = { guest: VISITOR, line: "hasReservation" as const, since: 0 }
    const host = { ...asks.players[0], talk }
    const served = deedOf(inn, { ...asks, players: [host] }, who, CONFIG)
    expect(served.pose).toBe("talk")
    expect(served.towards).toEqual(host.place)
    expect(deedOf(inn, stateIn("getsKids"), who, CONFIG).pose).toBe("talk")
    expect(deedOf(inn, stateIn("comesIn"), who, CONFIG).pose).toBe("stand")
  })
})

it("has them get out of bed on the morning after without a leap", () => {
  const booked = createInnScene(bookedInn)
  const leaves = DAY + CONFIG.morningAfter.leaves
  const night = {
    ...gameWith({ ann: { place: BEHIND_DESK } }, { ...SERVED, guests: [] }),
    ...PILE_UP_OVER,
  }
  const from = at(night, leaves - HOUR)
  const late = at(night, leaves + HOUR).step
  const bedAt = (step: number) =>
    leaderInBed(bookedInn, { ...from, step }, CONFIG)
  const steps = Array.from({ length: late - from.step }, (_, i) => i)
  const up = steps
    .map((i) => from.step + 1 + i)
    .find((step) => bedAt(step - 1) && !bedAt(step))!
  const bed = bedAt(up - 1)!
  const stateAt = (step: number) => ({
    ...{ ...from, step },
    players: [{ id: "ann", place: bed.place }],
  })
  const seen = [-3, -2, -1, 0, 1, 2].flatMap((i) =>
    [0, 0.25, 0.5, 0.75].map((alpha) => {
      const [previous, current] = [stateAt(up + i - 1), stateAt(up + i)]
      booked.show({ previous, current, alpha }, "ann")
      const joints = (booked.scene.getObjectByName(VISITOR) as SkinnedMesh)
        .skeleton.bones
      booked.scene.updateMatrixWorld(true)
      return joints.map((joint) => joint.getWorldPosition(new Vector3()))
    }),
  )
  booked.dispose()
  const moves = seen
    .slice(1)
    .map((joints, i) =>
      Math.max(...joints.map((joint, j) => joint.distanceTo(seen[i][j]))),
    )
  // In a quarter of a step
  expect(Math.max(...moves)).toBeLessThan(0.2)
})
