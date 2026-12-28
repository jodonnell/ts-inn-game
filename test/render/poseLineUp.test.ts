import { describe, expect, it } from "vitest"
import { Light, SkinnedMesh, Vector3 } from "three"
import { POSE_NAMES } from "@/src/render/poses"
import { flatten } from "@/src/shared/render/camera"
import { BODY } from "@/src/shared/render/stance"
import { JOINTS, LID } from "@/src/shared/render/figures"
import { createPoseScene, PAGES, planPoses } from "@/src/render/poseLineUp"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"

import { isStuck } from "@/src/sim/walking"
import { findRoom } from "@/src/sim/world"
import { still } from "./still"
import { busyMorning } from "../sim/busyMorning"

const pages = Array.from({ length: PAGES }, (_, page) =>
  planPoses(innWorld, page + 1),
)

describe("the line-up of every pose", () => {
  it("has every person in every pose, from the front and from behind", () => {
    for (const who of ["manager 1", "manager 2", "guest"]) {
      for (const pose of [
        ...POSE_NAMES,
        ...["key", "walk", "run", "walk with key", "take", "give"],
      ]) {
        const same = pages
          .flat()
          .filter(({ name }) => name === `${who}: ${pose}`)
        expect(same).toHaveLength(2)
        expect(same[0].heading).not.toBe(same[1].heading)
      }
    }
  })

  it("has its last page for numbers past it, and the first for none", () => {
    expect(planPoses(innWorld, PAGES).length).toBeGreaterThan(0)
    expect(planPoses(innWorld, PAGES + 1)).toEqual(planPoses(innWorld, PAGES))
    for (const page of [0, -1, NaN]) {
      expect(planPoses(innWorld, page)).toEqual(planPoses(innWorld, 1))
    }
  })

  it.each(pages.map((posers, i) => ({ page: i + 1, posers })))(
    "has managers with their tools, and all of them alive, on page $page",
    ({ page, posers }) => {
      const { scene, show } = createPoseScene(innWorld, page)
      const state = busyMorning(innWorld, { seed: 1, players: ["p1"] })
      const open = new Map<string, number>()
      const blinked = new Set<string>()
      for (let step = 0; step < 130; step += 1) {
        const now = { ...state, step }
        show(still(now), "p1")
        for (const { name } of posers) {
          const person = scene.getObjectByName(name) as SkinnedMesh
          const lid = person.skeleton.bones[JOINTS.indexOf("leftLid")]
          const eyes = -lid.rotation.x / LID.open
          const widest = Math.max(open.get(name) ?? 0, eyes)
          open.set(name, widest)
          if (eyes < widest / 2) blinked.add(name)
        }
      }
      const names = posers.map(({ name }) => name)
      // Who is asleep has their eyes shut.
      const awake = names.filter((name) => !name.endsWith(": asleep"))
      expect(blinked).toEqual(new Set(awake))

      const tools = new Set<string>()
      scene.traverseVisible(({ name }) => {
        if (/: (mop|plunger|duster|hammer|sledge|log|poker)$/.test(name))
          tools.add(name)
      })
      const needed = posers.flatMap(({ name }) => {
        if (/^manager .: scrub$/.test(name)) return [`${name}: mop`]
        if (/^manager .: plunge(Basin)?$/.test(name))
          return [`${name}: plunger`]
        if (/^manager .: sweep$/.test(name)) return [`${name}: duster`]
        if (/^manager .: repair$/.test(name)) return [`${name}: hammer`]
        if (/^manager .: smash$/.test(name)) return [`${name}: sledge`]
        if (/^manager .: feedFire$/.test(name)) return [`${name}: log`]
        return []
      })
      expect(tools).toEqual(new Set(needed))
    },
  )

  it.each(["take", "give"])(
    "has a hand go out to %s, and come back",
    (name) => {
      const shown = `manager 1: ${name}`
      const page = pages.findIndex((posers) =>
        posers.some((poser) => poser.name === shown),
      )
      const { scene, show } = createPoseScene(innWorld, page + 1)
      const state = busyMorning(innWorld, { seed: 1, players: ["p1"] })
      const aheads = Array.from({ length: 40 }, (_, step) => {
        const now = { ...state, step }
        show(still(now), "p1")
        const person = scene.getObjectByName(shown) as SkinnedMesh
        const { bones } = person.skeleton
        const hand = bones[JOINTS.indexOf("rightForearm")].localToWorld(
          new Vector3(0, -BODY.arm.lower, 0),
        )
        return person.worldToLocal(hand).z
      })
      expect(Math.max(...aheads) - Math.min(...aheads)).toBeGreaterThan(0.2)
    },
  )

  it.each(pages)(
    "has them in the hallway, clear of each other and of furniture",
    (...posers) => {
      const { unitsPerTile } = CONFIG
      posers.forEach(({ x, z }, i) => {
        const spot = { x: x * unitsPerTile, y: z * unitsPerTile }
        expect(findRoom(innWorld, spot)).toBe("hallway")
        expect(isStuck(spot, innWorld.rooms.hallway, CONFIG)).toBe(false)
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

  it("is seen from the hallway, wherever the player is", () => {
    const { show } = createPoseScene(innWorld, 1)
    const state = busyMorning(innWorld, { seed: 1, players: ["p1"] })
    const place = show(still(state), "p1")
    expect(findRoom(innWorld, place!)).toBe("hallway")
  })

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
    const state = busyMorning(innWorld, { seed: 1, players: ["p1"] })
    const shapeAt = (step: number) => {
      const now = { ...state, step }
      show(still(now), "p1")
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
