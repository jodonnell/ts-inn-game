import { afterAll, describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { deedOf } from "@/src/render/doing"
import { asSeen } from "@/src/sim/uproar"
import type { GameState, Guest } from "@/src/sim/state"
import { partyAt, ringOf } from "@/src/sim/weddingParty"
import { at } from "../sim/saturday"
import { beforeAsking, HOUR_AT } from "../sim/weddingDay"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())

const before = beforeAsking()
/** So many minutes into the wedding, with this about it. */
const into = (
  minutes: number,
  change: Partial<GameState["wedding"]> = {},
): GameState => ({
  ...at(before, HOUR_AT + minutes),
  players: [{ id: "ann", place: innWorld.desk }],
  wedding: {
    ...{ booked: before.step, hour: HOUR_AT, seats: [null, null, null] },
    ...change,
  },
})
const show = (state: GameState) => {
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const spot = () => inn.scene.getObjectByName("wedding ring")!.position

describe("the ring of a wedding, as it is drawn", () => {
  const { ringFalls, ruinedAfter } = CONFIG.wedding

  it("is there from when it falls until the wedding is over", () => {
    expect(show(into(ringFalls - 1))).not.toContain("wedding ring")
    expect(show(into(ringFalls + 1))).toContain("wedding ring")
    const over = { how: "wed", since: 1 } as const
    expect(show(into(ringFalls + 5, { over }))).not.toContain("wedding ring")
  })

  it("rolls from the two to where it lies, and then is with who has it", () => {
    const { place, from } = ringOf(innWorld, into(ringFalls + 1), CONFIG)!
    show(into(ringFalls + 0.1))
    const start = toSpace(from, 0, CONFIG)
    expect(Math.hypot(spot().x - start.x, spot().z - start.z)).toBeLessThan(1)
    show(into(ruinedAfter - 5))
    const { x, z } = toSpace(place, 0, CONFIG)
    expect(spot().x).toBeCloseTo(x)
    expect(spot().z).toBeCloseTo(z)
    show(into(ruinedAfter - 5, { ringBy: "ann" }))
    const desk = toSpace(innWorld.desk, 0, CONFIG)
    expect(spot().x).toBeCloseTo(desk.x)
    expect(spot().z).toBeCloseTo(desk.z)
  })
})

describe("those who are there for a wedding, as they are drawn", () => {
  const state = asSeen(innWorld, into(-5), CONFIG)
  const [one, other, marries, guest] = partyAt(innWorld, state, CONFIG)
  const towards = ({ id }: Guest) =>
    deedOf(innWorld, state, { kind: "guest", id }, CONFIG).towards

  it("have the two look at each other, and all others at them", () => {
    expect(towards(one)).toEqual(other.place)
    expect(towards(other)).toEqual(one.place)
    const { from } = ringOf(
      innWorld,
      into(CONFIG.wedding.ringFalls + 1),
      CONFIG,
    )!
    expect(towards(marries)).toEqual(from)
    expect(towards(guest)).toEqual(from)
  })

  it("have a veil on one of the two, for as long as they are there", () => {
    expect(show(state)).toContain("veil")
    expect(show(into(-5 * 60))).not.toContain("veil")
    expect(show(state)).toContain("veil")
  })
})
