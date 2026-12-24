import { afterAll, describe, expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import type { EndingPart } from "@/src/sim/ending"
import { VISITOR, visitorAt } from "@/src/sim/visitor"
import { BEHIND_DESK, gameWith, IN_HALLWAY } from "../ui/inn"
import { SERVED, startOf } from "../ending"
import { quietInn as inn } from "../quietInn"
import { shownIn } from "./looking"

const scene = createInnScene(inn)
afterAll(() => scene.dispose())

const stateIn = (part: EndingPart, place = BEHIND_DESK) =>
  gameWith(
    { ann: { place } },
    { ...SERVED, step: startOf(part) + 5, guests: [] },
  )
const shownAt = (...at: Parameters<typeof stateIn>) => {
  const state = stateIn(...at)
  scene.show({ previous: state, current: state, alpha: 0 }, "ann")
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
