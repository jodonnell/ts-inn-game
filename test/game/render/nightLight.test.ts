import { PointLight, type Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createNightLight } from "@/src/game/render/nightLight"
import { OPENING } from "@/src/game/sim/config"
import { atNight, openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { after } from "../sim/days"

/* The night light by the bed, which the opening begins with, and which goes out with the power. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createNightLight]] as const),
  )
})
afterAll(() => inn.dispose())

const opens = openingInTown(innWorld, { seed: 5, players: ["ann"] })
/** How bright all lights in the room are together. */
const lightAt = (state: WholeState, isCalm = false) => {
  const current = atNight(innWorld, state, isCalm)
  inn.show({ previous: current, current, alpha: 0 }, "ann", isCalm)
  let light = 0
  inn.scene.traverseVisible((each: Object3D) => {
    if (each instanceof PointLight) light += each.intensity
  })
  return light
}

it.each([false, true])(
  "is on while they sleep, and goes out with the power (calm: %s)",
  (isCalm) => {
    const before = lightAt(opens, isCalm)
    expect(before).toBeGreaterThan(0)
    expect(lightAt(after(opens, OPENING.fails), isCalm)).toBeCloseTo(before, 0)
    const black = after(opens, OPENING.wakes - 30)
    expect(lightAt(black, isCalm)).toBe(0)
    expect(lightAt(after(opens, OPENING.wakes + 10), isCalm)).toBe(0)
  },
)
