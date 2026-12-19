import { describe, expect, it } from "vitest"
import { Light, SkinnedMesh, Vector3 } from "three"
import { POSE_NAMES } from "@/src/render/acting"
import { flatten } from "@/src/render/camera"
import { createPoseScene, PAGES, planPoses } from "@/src/render/poseLineUp"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"

const pages = Array.from({ length: PAGES }, (_, page) => planPoses(page + 1))

describe("the line-up of every pose", () => {
  it("has every person in every pose, from the front and from behind", () => {
    for (const who of ["manager 1", "manager 2", "guest"]) {
      for (const pose of [...POSE_NAMES, "key", "walk", "walk with key"]) {
        const same = pages
          .flat()
          .filter(({ name }) => name === `${who}: ${pose}`)
        expect(same).toHaveLength(2)
        expect(same[0].heading).not.toBe(same[1].heading)
      }
    }
  })

  it.each(pages)(
    "has them clear of each other and of furniture",
    (...posers) => {
      const { unitsPerTile } = CONFIG
      posers.forEach(({ x, z }, i) => {
        const spot = { x: x * unitsPerTile, y: z * unitsPerTile }
        expect(isStuck(spot, innWorld.maps.hallway, CONFIG)).toBe(false)
        for (const other of posers.slice(i + 1)) {
          const [one, two] = [
            { x, y: 0, z },
            { ...other, y: 0 },
          ].map(flatten)
          const isBeside = Math.abs(one.x - two.x) > 0.8
          expect(isBeside || Math.abs(one.y - two.y) > 0.6).toBe(true)
        }
      })
    },
  )

  it("gives a key to everyone who is to have one", () => {
    const { scene } = createPoseScene(innWorld, 1)
    const keys: string[] = []
    scene.traverse(({ name }) => {
      if (name.startsWith("key of")) keys.push(name)
    })
    expect(keys).toHaveLength(
      pages[0].filter(({ carrying }) => carrying !== null).length,
    )
  })

  it("is a scene of them all, which moves as time passes", () => {
    const { scene, show, showEverything, dispose } = createPoseScene(
      innWorld,
      1,
    )
    const state = createGame(innWorld, { seed: 1, players: ["p1"] })
    const shapeAt = (step: number) => {
      const now = { ...state, step }
      show({ previous: now, current: now, alpha: 0 }, "p1")
      scene.updateMatrixWorld()
      const found: number[][] = []
      let lights = 0
      scene.traverseVisible((object) => {
        if (object instanceof Light) lights += 1
        if (!(object instanceof SkinnedMesh)) return
        found.push(object.getVertexPosition(2000, new Vector3()).toArray())
      })
      expect(lights).toBeGreaterThan(3)
      return found
    }
    showEverything()
    const before = shapeAt(0)
    expect(before).toHaveLength(pages[0].length)
    expect(shapeAt(5)).not.toEqual(before)
    dispose()
  })
})
