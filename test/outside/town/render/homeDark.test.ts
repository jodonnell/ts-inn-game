// @vitest-environment jsdom
import {
  Box3,
  DataUtils,
  Mesh,
  Vector3,
  type DataTexture,
  type MeshBasicMaterial,
} from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { FINE, type Lamp } from "@/src/outside/town/render/lampMap"
import { CHANNELS } from "@/src/outside/town/render/mason"
import { createTownScene } from "@/src/outside/town/render/townScene"
import { FRONT_DOOR } from "@/src/outside/town/sim/map/lakeside"
import { townOn } from "@/src/outside/town/sim/map/town"

/* What of the inn shines goes out with its power, and nothing else does. */

const { things, plan } = townOn(0)
const town = createTownScene(townOn(0), "en")
const run = (steps: Generator<void, void> | undefined) => {
  if (steps) for (const each of steps) void each
}
const showAt = (hour: number) =>
  town.show({
    ...{ time: 1, passed: 0.05, minute: hour * 60, rain: 0, flash: 0 },
    ...{ middle: { x: 20, z: 60 }, own: null, players: [], foes: [] },
  })
type Spot = Readonly<Pick<Lamp, "x" | "z">>
const partOf = (texture: DataTexture, { x, z }: Spot, map = 0) => {
  const { data, width } = texture.image
  const row = Math.floor(z * FINE) + map * plan.size.depth * FINE
  return DataUtils.fromHalfFloat(
    data![(row * width + Math.floor(x * FINE)) * 4],
  )
}
/** How light it is on the ground there, but for what dies: that is of cars. */
const lightAt = (at: Spot) =>
  [CHANNELS.steady, CHANNELS.neon]
    .map((map) => partOf(town.uniforms.uLamps.value, at, map))
    .reduce((sum, each) => sum + each)
/** What is seen there in a puddle */
const mirroredAt = (at: Spot) => partOf(town.uniforms.uSeen.value, at)

const middleOf = (kind: string): Spot => {
  const { x, y, width, depth } = things.find((each) => each.kind === kind)!
  return { x: x + width / 2, z: y + depth / 2 }
}
const lotLamp = middleOf("lotLamp")
const sign = middleOf("neonSign")
const door = {
  x: plan.lakeside.x + FRONT_DOOR.x + FRONT_DOOR.width / 2,
  z: plan.lakeside.y + FRONT_DOOR.y - 1,
}
const poolsAt = (hour: number, name: string) => {
  showAt(hour)
  const { material } = town.group.getObjectByName(name) as Mesh
  return (material as MeshBasicMaterial).color.r
}

describe("the inn out there, without power", () => {
  const diner = plan.houses.find(({ id }) => id === "diner")!
  const atDiner = {
    x: diner.x + diner.width / 2,
    z: diner.y + diner.depth + 1,
  }
  let before: number
  beforeAll(() => {
    town.power(false)
    run(town.build())
    before = lightAt(atDiner)
  })
  const turn = (isDark: boolean) => run(town.power(isDark)?.())

  it("throws no light any more, and nothing of it is in puddles", () => {
    for (const at of [lotLamp, sign, door])
      expect(lightAt(at)).toBeGreaterThan(0)
    expect(mirroredAt(lotLamp)).toBeGreaterThan(0)
    turn(true)
    expect([lotLamp, sign, door].map(lightAt)).toEqual([0, 0, 0])
    expect(mirroredAt(lotLamp)).toBe(0)
    turn(false)
    expect(lightAt(lotLamp)).toBeGreaterThan(0)
  })

  it("leaves the lamps of the others as they are", () => {
    turn(true)
    expect(before).toBeGreaterThan(0)
    expect(lightAt(atDiner)).toBeCloseTo(before)
    expect(poolsAt(22, "light of the diner and the pumps")).toBe(1)
    expect(town.uniforms.uLit.value.y).toBe(1)
  })

  it("has no light lie before its door, by night or by day", () => {
    turn(true)
    for (const hour of [22, 12]) expect(poolsAt(hour, "pools of light")).toBe(0)
    turn(false)
    expect(poolsAt(22, "pools of light")).toBe(1)
  })

  it("goes out all at once, when its light has been worked out", () => {
    turn(false)
    const steps = town.power(true)!()
    steps.next()
    expect([town.isDark(), poolsAt(22, "pools of light")]).toEqual([false, 1])
    run(steps)
    expect([town.isDark(), poolsAt(22, "pools of light")]).toEqual([true, 0])
  })

  it("has a van before its door only while it fetches somebody, that drives off by a free way", () => {
    const boxAt = (gone: number | null) => {
      town.fetch(gone)
      const van = town.group.getObjectByName("van that fetches somebody")!
      return van.visible ? new Box3().setFromObject(van) : null
    }
    expect(boxAt(null)).toBeNull()
    const near = boxAt(0)!
    const { x, z } = near.getCenter(new Vector3())
    expect(Math.hypot(x - door.x, z - door.z)).toBeLessThan(9)
    for (const gone of [0, 0.2, 0.4, 0.6]) {
      const { min, max } = boxAt(gone)!
      const hit = things.filter(
        (each) =>
          // Boughs go over the way, and wires.
          !["pine", "woods"].includes(each.kind) &&
          each.x < max.x &&
          each.x + each.width > min.x &&
          each.y < max.z &&
          each.y + each.depth > min.z,
      )
      expect(hit.map(({ kind }) => kind)).toEqual([])
    }
    const off = boxAt(1)!.getCenter(new Vector3())
    expect(Math.hypot(off.x - x, off.z - z)).toBeGreaterThan(12)
    town.fetch(null)
  })

  it("has a pipe to the old barrel beside its door once that is built, and water in it by how full it is", () => {
    const boxAt = (name: string) => {
      const each = town.group.getObjectByName(name)!
      return each.visible ? new Box3().setFromObject(each) : null
    }
    const old = things.find(({ kind }) => kind === "rainBarrel")!
    expect(Math.hypot(old.x - door.x, old.y - door.z)).toBeLessThan(4)
    town.barrel(null)
    expect(boxAt("pipe to the barrel")).toBeNull()
    expect(boxAt("water in the barrel")).toBeNull()
    const waterAt = (level: number) => {
      town.barrel(level)
      expect(boxAt("pipe to the barrel")).not.toBeNull()
      return boxAt("water in the barrel")!
    }
    const [low, high] = [waterAt(0.2), waterAt(1)]
    expect(high.max.y).toBeGreaterThan(low.max.y)
    for (const { min, max } of [low, high]) {
      expect(min.x).toBeGreaterThan(old.x)
      expect(max.x).toBeLessThan(old.x + old.width)
      expect(min.z).toBeGreaterThan(old.y)
      expect(max.z).toBeLessThan(old.y + old.depth)
    }
    town.barrel(0)
    expect(boxAt("pipe to the barrel")).not.toBeNull()
    expect(boxAt("water in the barrel")).toBeNull()
    town.barrel(null)
  })

  it("has nothing worked out again as long as that is as it was", () => {
    turn(true)
    expect(town.power(true)).toBeNull()
    expect(town.power(false)).not.toBeNull()
    turn(false)
  })
})
