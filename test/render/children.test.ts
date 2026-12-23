import { afterAll, describe, expect, it } from "vitest"
import { Mesh, SkinnedMesh, Vector3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { createChildren } from "@/src/sim/children"
import { CONFIG } from "@/src/sim/config"
import { endingOverAt, endingStartOf } from "@/src/sim/ending"
import type { GameState } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { BEHIND_DESK, gameWith } from "../ui/inn"

const scene = createInnScene(inn)
afterAll(() => scene.dispose())

const START = endingStartOf("children")
const LAST = START + CONFIG.ending.steps.children - 1
const at = (step: number, place = BEHIND_DESK): GameState =>
  gameWith({ ann: { place } }, { step, guests: [] })
const show = (state: GameState) =>
  scene.show({ previous: state, current: state, alpha: 0 }, "ann")
const childrenSeen = () => {
  const seen: Object3D[] = []
  scene.scene.traverseVisible((object) => {
    if (/^child \d+$/.test(object.name)) seen.push(object)
  })
  return seen
}

describe("the children at the end of the first day, as they are drawn", () => {
  it("are seen where they run, and at no other time", () => {
    show(at(START - 1))
    expect(childrenSeen()).toEqual([])
    const state = at(LAST)
    show(state)
    const seen = childrenSeen()
    const there = createChildren(inn, CONFIG)(state)
    expect(seen).toHaveLength(there.length)
    const { x, z } = toSpace(there[0].place)
    expect(seen[0].position.x).toBeCloseTo(x)
    expect(seen[0].position.z).toBeCloseTo(z)
    show(at(endingOverAt()))
    expect(childrenSeen()).toEqual([])
  })

  it("are smaller than a grown-up, and of several looks that share their shapes", () => {
    show(at(LAST))
    const children = childrenSeen() as SkinnedMesh[]
    const shapes = new Set(children.map(({ geometry }) => geometry))
    expect(shapes.size).toBeGreaterThan(4)
    expect(shapes.size).toBeLessThan(children.length / 2)
    const manager = scene.scene.getObjectByName("ann") as Mesh
    for (const child of children)
      expect(child.scale.y).toBeLessThan(0.8 * manager.scale.y)
  })

  it("never run through a player, who stands still", () => {
    const [child] = createChildren(inn, CONFIG)(at(START + 60))
    const place = {
      x: Math.round(child.place.x) + 100,
      y: Math.round(child.place.y),
    }
    const state = at(START + 60, place)
    show(state)
    const player = toSpace(place)
    const near = childrenSeen().map(({ position }) =>
      position.distanceTo(new Vector3(player.x, 0, player.z)),
    )
    expect(Math.min(...near)).toBeGreaterThan(0.5)
  })

  it("are made before play, for the graphics card to have them", () => {
    const other = createInnScene(inn)
    const count = () => {
      let children = 0
      other.scene.traverse(({ name }) => {
        if (/^child \d+$/.test(name)) children += 1
      })
      return children
    }
    expect(count()).toBe(0)
    other.showEverything()
    expect(count()).toBe(CONFIG.children.count)
    other.dispose()
  })
})
