import { MeshBasicMaterial, type Object3D } from "three"
import { afterAll, describe, expect, it } from "vitest"
import { createLeftThings } from "@/src/outside/town/render/leftThings"
import { createStreetScene } from "@/src/outside/town/render/streetScene"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { TOY_LOOKS } from "../../combat/render/yard/toyLooks"
import type { Bag, Night } from "@/src/outside/town/sim/state"

const TOWN = mapOf("old")
const material = new MeshBasicMaterial()
const scene = createStreetScene(TOWN, material)
const left = createLeftThings(material, TOY_LOOKS)
afterAll(() => {
  scene.dispose()
  left.dispose()
})

it("is as large as its map, whatever kinds of things stand there", () => {
  expect(scene.size.width * TILE).toBe(TOWN.size.width)
  const strange = createStreetScene(
    {
      ...TOWN,
      things: [{ kind: "nobody knows", x: 0, y: 0, width: TILE, height: TILE }],
    },
    material,
  )
  expect(strange.group.children.length).toBe(scene.group.children.length)
  strange.dispose()
})

describe("what was left out there", () => {
  const bag: Bag = {
    ...{ x: 9 * TILE, y: 4 * TILE, owner: "ann" },
    ...{ what: ["wood"], foes: [] },
  }
  const night = {
    bags: [bag],
    hats: { foe: "ann" },
  } satisfies Pick<Night, "bags" | "hats">
  const seen = () => {
    const all: Object3D[] = []
    left.group.traverseVisible((each) => void all.push(each))
    return all
  }
  const named = (name: string) => seen().filter((each) => each.name === name)

  it("shows the bag where it lies, and the hat on who has it on", () => {
    left.show(night, () => ({ x: 3, z: 2 }), 0)
    expect(named("bag")).toHaveLength(1)
    expect(named("bag")[0].parent!.position).toMatchObject({ x: 9, z: 4 })
    expect(named("hat")).toHaveLength(1)
    expect(named("hat")[0].position).toMatchObject({ x: 3, z: 2 })
  })

  it("shows neither once they are gone", () => {
    left.show(night, () => ({ x: 3, z: 2 }), 0)
    left.show({ bags: [], hats: night.hats }, () => undefined, 1)
    expect([...named("bag"), ...named("hat")]).toEqual([])
  })
})
