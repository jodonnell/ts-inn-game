import { PointLight } from "three"
import { describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { PARTS } from "@/src/render/projectParts"
import { CONFIG } from "@/src/sim/config"
import { stageOf } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { worldOf } from "@/src/sim/wings"
import { shownIn } from "../shared/render/looking"
import { at, cleared, lit, start, WING, wing } from "../sim/handWing"
import { still } from "./still"

/* What is seen of a wing that is won back by hand, by how far it is. */

const { unitsPerTile: TILE } = CONFIG
const inn = createInnScene(innWorld)
const show = (state: GameState) => {
  inn.growTo(worldOf(innWorld, state))
  inn.show(still(state), "ann")
  return shownIn(inn.scene)
}

/** How much of something is drawn, by its triangles, at each part of a stage's work. */
const muchOf = (state: GameState, stage: number, name: string) => {
  const { workSteps } = stageOf(WING, stage, CONFIG)!
  const parts = Array.from({ length: PARTS }, (_, i) => ({
    ...{ stage, work: Math.ceil((i * workSteps) / PARTS), paid: true as const },
  }))
  return [{ stage, work: 0 }, ...parts].map((project) => {
    show(at(state, WING, project))
    let count = 0
    inn.scene.traverseVisible((each) => {
      if (each.name === name && "geometry" in each)
        count = (
          each.geometry as { attributes: { position: { count: number } } }
        ).attributes.position.count
    })
    return count
  })
}

describe("the way into a wing that is to be cleared", () => {
  it("has less and less in it, and then is open", () => {
    const much = muchOf(start(), 0, `in the way of ${WING}`)
    expect(much).toEqual([...new Set(much)].toSorted((a, b) => b - a))
    expect(much).toHaveLength(PARTS + 1)
    expect(show(cleared)).not.toContain(`in the way of ${WING}`)
  })

  it("isn't there where nobody builds by hand", () => {
    const { projects: _, ...usual } = start()
    void _
    expect(show(usual)).not.toContain(`in the way of ${WING}`)
  })
})

describe("the hallway of such a wing", () => {
  /** How many of its lamps are on. */
  const lampsOn = (state: GameState) => {
    const map = worldOf(innWorld, state).rooms[wing.hallway]
    show(state)
    const on: PointLight[] = []
    inn.scene.traverseVisible((each) => {
      if (each instanceof PointLight && each.intensity > 0) on.push(each)
    })
    return map.lamps.filter(({ x, y }) =>
      on.some(
        ({ position }) =>
          Math.hypot(position.x - x / TILE, position.z - y / TILE) < 1,
      ),
    ).length
  }
  const inHallway = at(cleared, WING, { stage: 1, work: 0 })

  it("is dark until its lamps have power, though all else has", () => {
    // In the evening, when lamps are on
    const step = inHallway.step + 8 * 60 * CONFIG.stepsPerSecond
    expect(lampsOn({ ...inHallway, step })).toBe(0)
    const { players } = inHallway
    expect(lampsOn({ ...lit, players, step })).toBeGreaterThan(1)
  })

  it("has more and more of its wires, which nobody sees any more once it is lit", () => {
    const name = `wires in ${WING}`
    const much = muchOf(cleared, 1, name)
    expect(much).toEqual([...new Set(much)].toSorted((a, b) => a - b))
    expect(much).toHaveLength(PARTS + 1)
    expect(show({ ...lit, players: inHallway.players })).not.toContain(name)
  })
})
