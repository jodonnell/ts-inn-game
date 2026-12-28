import { describe, expect, it } from "vitest"
import { doing } from "../../combat/sim/yard/play"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import {
  STRAY,
  strayAt,
  strayPlace,
  withStray,
} from "@/src/outside/town/sim/stray"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { Street } from "@/src/outside/town/sim/stepStreet"
import { FIELD, street, withFighter, withFoe, withNight } from "./field"

/* A guest of the inn who sits out there. */

const holding = { ann: doing({}, { interactHeld: true }) }
const sits = { ...FIELD.people.baker }
const stray = strayAt(sits, { id: "guest-1", look: 3 }, 0)
const beside = withNight(
  withFighter(street(), { x: sits.x - TILE, y: sits.y }),
  {
    stray,
  },
)
const played = (from: Street, steps: number, inputs = {}, first = 1) => {
  let now = from
  for (let i = 0; i < steps; i += 1)
    now = withStray(FIELD, now, inputs, first + i)
  return now
}
const follows = played(beside, STRAY.helped, holding)

describe("a stray", () => {
  it("sits in the open near the inn, wherever it is drawn", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const far = farBetween(strayPlace(TOWN, seed), TOWN.home.starts[0]) / TILE
      expect(far).toBeGreaterThanOrEqual(STRAY.from)
      expect(far).toBeLessThanOrEqual(STRAY.to)
    }
  })

  it("is on their feet once somebody has held E for a while, and still who they were", () => {
    expect(played(beside, STRAY.helped - 1, holding).night.stray!.does).toBe(
      "waits",
    )
    expect(follows.night.stray).toMatchObject({
      ...{ does: "follows", id: "guest-1", look: 3, sits },
    })
  })

  it("stands still again where they stop", () => {
    const { x, y } = follows.yard.fighters.ann
    const off = withFighter(follows, { x: x - 6 * TILE, y })
    expect(played(off, 1).night.stray!.goes).toBe(true)
    expect(played(off, 400).night.stray).not.toHaveProperty("goes")
  })

  it("runs back after a second scare, and hides where they sat", () => {
    const { x, y } = follows.yard.fighters.ann
    const led = played(withFighter(follows, { x: x - 6 * TILE, y }), 400)
    const at = led.night.stray!
    const scared = played(withFoe(led, { x: at.x, y: at.y }), 200)
    expect(scared.night.stray!.does).toBe("hides")
    expect(farBetween(scared.night.stray!, sits)).toBeLessThan(TILE)
  })
})
