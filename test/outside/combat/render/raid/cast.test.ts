import { Mesh, MeshLambertMaterial, Vector3, type Object3D } from "three"
import { describe, expect, it } from "vitest"
import { createCast } from "@/src/outside/combat/render/yard/cast"
import { createMarks } from "@/src/outside/combat/render/yard/flying"
import { NO_KIT } from "../../sim/raid/having"
import { quietYard, runner } from "../../sim/yard/play"
import { TOY_LOOKS } from "../yard/toyLooks"
import { shadersOf } from "../../../../shared/render/shadersOf"

const isDrawn = (each: Object3D | null): boolean =>
  !each || (each.visible && isDrawn(each.parent))

it("has a body for whoever comes into sight, however many there are in a town", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const foe = runner(3200, 3200)
  const ids = Array.from({ length: 90 }, (_, i) => `foe-${i}`)
  const all = Object.fromEntries(ids.map((id) => [id, foe]))
  for (const id of ids) {
    cast.begin(all)
    for (const other of ids) if (other !== id) cast.hide(other)
    cast.showFoe(id, foe, { x: 1, y: 0, z: 1 }, 1, 0.016, 10, 10, 1)
    cast.end()
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    expect(many).toBe(1)
  }
})

it("draws who fades out in part, with no other shader, and then not at all", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const foe = runner(3200, 3200)
  const at = { x: 1, y: 0, z: 1 }
  const bodies = () => {
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    return many
  }
  const before = bodies()
  const show = (shown: number) => {
    cast.begin({ one: foe })
    if (shown > 0) cast.showFoe("one", foe, at, 1, 0.016, 10, 10, shown)
    else cast.hide("one")
    cast.end()
  }
  show(1)
  expect(bodies()).toBe(before + 1)
  const shaders = shadersOf(cast.group)
  show(0.5)
  expect(bodies()).toBe(before + 1)
  expect(shadersOf(cast.group)).toEqual(shaders)
  show(0)
  expect(bodies()).toBe(before)
})

it("shows just what is in somebody's hands, and a knife goes out as they stab", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const { ann } = quietYard().fighters
  const HELD = ["pistol", "knife", "shotgun", "nailer"] as const
  /** What of that is to be seen, and how far before her. */
  const seen = (hand: (typeof HELD)[number], swings?: number) => {
    const found = { kit: NO_KIT, ...(hand !== "pistol" && { hand }) }
    const fighter = { ...ann, found, ...(swings !== undefined && { swings }) }
    for (let i = 0; i < 40; i += 1)
      cast.showFighter("ann", fighter, { x: 0, y: 0, z: 0 }, 0, 10, 0.05)
    cast.group.updateMatrixWorld(true)
    const all: [string, number][] = []
    cast.group.traverse((each) => {
      if (HELD.some((what) => what === each.name) && isDrawn(each))
        all.push([each.name, each.getWorldPosition(new Vector3()).x])
    })
    return all
  }
  for (const hand of HELD)
    expect(seen(hand).map(([name]) => name)).toEqual([hand])
  // She aims east.
  const [[, held]] = seen("knife")
  const [[, out]] = seen("knife", 8)
  expect(out).toBeGreaterThan(held + 0.1)
})

it("draws nobody who isn't there, once all has been shown to the graphics card", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const bodies = () => {
    let many = 0
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        many += 1
    })
    return many
  }
  cast.showEverything()
  expect(bodies()).toBeGreaterThan(9)
  cast.begin({})
  const { ann } = quietYard().fighters
  cast.showFighter("ann", ann, { x: 0, y: 0, z: 0 }, 0, 0, 0)
  cast.showFreed(undefined, { x: 0, y: 0, z: 0 }, 0, 0)
  cast.end()
  // Only the player
  expect(bodies()).toBe(1)
})

it("shows only the players who are in the fight, with their rings, and them again once they are back", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const players = ["ann", "bob"]
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, players, true] as const),
  )
  const marks = createMarks(players, "ann")
  const { ann } = quietYard().fighters
  const drawnIn = (group: Object3D) => {
    let many = 0
    group.traverse((each) => {
      if (each instanceof Mesh && isDrawn(each)) many += 1
    })
    return many
  }
  const shown = (ids: readonly string[]) => {
    cast.begin({})
    marks.begin()
    for (const id of ids) {
      cast.showFighter(id, ann, { x: 1, y: 0, z: 1 }, 0, 1, 0.016)
      marks.showRing(id, 1, 1, true)
    }
    cast.end()
    return { bodies: drawnIn(cast.group), rings: drawnIn(marks.group) }
  }
  const both = shown(players)
  const one = shown(["ann"])
  expect(one.bodies).toBeLessThan(both.bodies)
  expect(one.rings).toBe(1)
  expect(shown(players)).toEqual(both)
})

it("draws whoever of the inn sits out there as they look at the inn", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const stray = {
    ...{ id: "guest-1", x: 3200, y: 3200, sits: { x: 3200, y: 3200 } },
    ...{ way: 0, does: "waits", since: 0, helped: 0 },
  } as const
  const shapeOf = (look: number) => {
    cast.showStray({ ...stray, look }, { x: 1, y: 0, z: 1 }, 1, 0.016)
    let shape: unknown = null
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
        shape = each.geometry
    })
    return shape
  }
  const one = shapeOf(1)
  expect(one).not.toBeNull()
  expect(shapeOf(1)).toBe(one)
  expect(shapeOf(2)).not.toBe(one)
  cast.showStray(undefined, { x: 1, y: 0, z: 1 }, 1, 0.016)
  let many = 0
  cast.group.traverse((each) => {
    if (each instanceof Mesh && each.name === "somebody" && isDrawn(each))
      many += 1
  })
  expect(many).toBe(0)
  cast.dispose()
})

it("shows a gun as it was bettered, and as it was again once another is in hand", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const cast = createCast(
    { makeMaterial, material: makeMaterial() },
    ...([TOY_LOOKS, ["ann"], true] as const),
  )
  const { ann } = quietYard().fighters
  /** The shape of what is in her hands. */
  const shapeOf = (hand: "pistol" | "knife" | "shotgun", steps: number) => {
    const shotgun = { kind: "shotgun", loaded: 1, steps } as const
    const kit = { ...NO_KIT, arms: [shotgun] }
    const fighter = {
      ...ann,
      gear: { ...ann.gear, pistol: steps, knife: steps },
      found: { kit, ...(hand !== "pistol" && { hand }) },
    }
    cast.showFighter("ann", fighter, { x: 0, y: 0, z: 0 }, 0, 10, 0.05)
    const all: string[] = []
    cast.group.traverse((each) => {
      if (each instanceof Mesh && each.name === hand && isDrawn(each))
        all.push(each.geometry.uuid)
    })
    expect(all).toHaveLength(1)
    return all[0]
  }
  for (const [hand, most] of [
    ["pistol", 3],
    ["shotgun", 3],
    ["knife", 1],
  ] as const) {
    const all = Array.from({ length: most + 1 }, (_, i) => shapeOf(hand, i))
    expect(new Set(all).size).toBe(most + 1)
    expect(shapeOf(hand, 0)).toBe(all[0])
  }
})

describe("people who are only there", () => {
  const makeMaterial = () => new MeshLambertMaterial({ vertexColors: true })
  const castOf = () =>
    createCast(
      { makeMaterial, material: makeMaterial() },
      ...([TOY_LOOKS, ["ann"], true] as const),
    )
  const [look] = TOY_LOOKS.strays
  const at = { x: 3, y: 0, z: 4 }
  const drawn = (cast: ReturnType<typeof castOf>) => {
    cast.group.updateMatrixWorld(true)
    const all: Object3D[] = []
    cast.group.traverse((each) => {
      if (each.name === "somebody" && isDrawn(each)) all.push(each)
    })
    return all
  }

  it("are drawn where they are, and gone once they aren't told of", () => {
    const cast = castOf()
    const own = drawn(cast).length
    cast.showFolk([{ id: "one", look, way: 0, does: "stands", at }], 0, 0.05)
    const [one] = drawn(cast).slice(own)
    expect(one.getWorldPosition(new Vector3())).toMatchObject({ x: 3, z: 4 })
    cast.showFolk([], 1, 0.05)
    expect(drawn(cast)).toHaveLength(own)
  })

  it("lie on their backs if they do, and children are smaller", () => {
    const cast = castOf()
    const upOf = (does: "stands" | "lies", size?: number) => {
      const one = { id: "one", look, way: 0, does, at, ...(size && { size }) }
      cast.showFolk([one], 0, 1)
      const [body] = drawn(cast)
      return new Vector3(0, 1, 0).transformDirection(body.matrixWorld).y
    }
    expect(upOf("stands")).toBeGreaterThan(0.9)
    expect(Math.abs(upOf("lies"))).toBeLessThan(0.2)
    upOf("stands", 0.5)
    expect(drawn(cast)[0].getWorldScale(new Vector3()).y).toBeCloseTo(0.5)
  })

  it("aren't aimed at by a player who is at home with them", () => {
    const cast = castOf()
    const { ann } = quietYard().fighters
    const names = () => {
      const all: string[] = []
      cast.group.traverse((each) => {
        if (each.name === "pistol" && isDrawn(each)) all.push(each.name)
      })
      return all
    }
    cast.showFighter("ann", ann, at, 0, 0, 0.05)
    expect(names()).toEqual(["pistol"])
    cast.showFighter("ann", ann, at, 0, 0, 0.05, true)
    expect(names()).toEqual([])
  })
})
