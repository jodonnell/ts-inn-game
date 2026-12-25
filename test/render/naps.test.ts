import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { stepsIn } from "@/src/sim/clock"
import { matsIn, nappersAt } from "@/src/sim/naps"
import type { Nap } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import { builtInn, find, game, lobby } from "./shownInn"
import { still } from "./still"

const { naps: rules } = CONFIG
const step = 5000
const since = step - stepsIn(rules.settles, CONFIG) - 100
const napping = (nap: Partial<Nap> = {}) =>
  game({ ann: lobby }, { step, nap: { since, random: 1, awake: [], ...nap } })

describe("those who nap in the lobby", () => {
  const seen = (state: ReturnType<typeof napping>, seconds = 3) => {
    const inn = builtInn()
    for (let i = 0; i <= seconds * 4; i += 1) {
      const at = state.step + (i * CONFIG.stepsPerSecond) / 4
      inn.show(still({ ...state, step: at }), "ann")
    }
    inn.scene.updateMatrixWorld()
    return inn.scene
  }

  it("lie on the floor on a mat each, and who is awake sits up", () => {
    const awake = [{ who: 1, since: step, by: "door" as const }]
    const scene = seen(napping({ awake }))
    const mats = matsIn(innWorld, CONFIG)
    mats.forEach((_, who) => {
      const napper = find(scene, `napper-${who}`)
      expect(napper.visible).toBe(true)
      expect(find(scene, `napper-${who}: mat`).visible).toBe(true)
      expect(napper.rotation.x).toBeCloseTo(-Math.PI / 2, 1)
    })
  })

  it("walk in before that, and leave nothing behind", () => {
    const early = napping({ since: step - 5 })
    const walking = nappersAt(innWorld, early, CONFIG)
    expect(walking.length).toBeGreaterThan(0)
    const scene = seen(early, 0)
    expect(find(scene, "napper-0").rotation.x).toBe(0)
    expect(find(scene, "napper-0: mat").visible).toBe(false)
    const { nap: _, ...after } = napping()
    void _
    const empty = seen(after, 0)
    expect(empty.getObjectByName("napper-0")).toBeUndefined()
    expect(find(empty, "napper-0: mat").visible).toBe(false)
  })
})
