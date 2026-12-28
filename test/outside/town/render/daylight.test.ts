// @vitest-environment jsdom
import { DirectionalLight, Light, Mesh, MeshBasicMaterial } from "three"
import { expect, it } from "vitest"
import { createTownScene } from "@/src/outside/town/render/townScene"
import { townOn } from "@/src/outside/town/sim/map/town"

/* What changes in the picture of the town with the time of day, and what mustn't. */

const town = createTownScene(townOn(0), "en")
const showAt = (hour: number, air = { rain: 0, flash: 0 }) =>
  town.show({
    ...{ time: 1, passed: 0.05, minute: hour * 60, ...air },
    ...{ middle: { x: 20, z: 60 }, own: null, players: [], foes: [] },
  })
const lights = () => {
  const all: Light[] = []
  town.group.traverse((each) => {
    if (each instanceof Light) all.push(each)
  })
  return all
}
const moon = lights().find((each) => each instanceof DirectionalLight)!
/** How bright what lies on the ground about lamps is. */
const poolsAt = (hour: number) => {
  showAt(hour)
  return ["pools of light", "light of the diner and the pumps"].map((name) => {
    const { material } = town.group.getObjectByName(name) as Mesh
    return (material as MeshBasicMaterial).color.r
  })
}

it("has the light that lies about lamps get weaker by day, and still there to be found", () => {
  expect(poolsAt(22)).toEqual([1, 1])
  for (const bright of poolsAt(12)) {
    expect(bright).toBeGreaterThan(0.2)
    expect(bright).toBeLessThan(0.6)
  }
})

it("has lamps and neon pale by day, and shadows get faint in rain", () => {
  showAt(22)
  expect(town.uniforms.uLit.value.toArray()).toEqual([1, 1, 1])
  expect(moon.shadow.intensity).toBe(1)
  showAt(12)
  const [lamps, glow] = town.uniforms.uLit.value.toArray()
  expect(lamps).toBeLessThan(glow)
  expect(glow).toBeLessThan(1)
  showAt(12, { rain: 0.5, flash: 0 })
  expect(moon.shadow.intensity).toBeLessThan(0.5)
})

const drawnWith = (name: string) =>
  (town.group.getObjectByName(name) as Mesh).material as MeshBasicMaterial

it.each(["mist", "smoke"])(
  "has the %s blue at night, and grey by day",
  (of) => {
    /** How far its colour is from any grey, as a share of it. */
    const tintAt = (hour: number) => {
      showAt(hour)
      const { r, g, b } = drawnWith(of).color
      return (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b)
    }
    const night = tintAt(22)
    expect(night).toBeGreaterThan(0.3)
    expect(tintAt(12)).toBeLessThan(0.15)
    expect(tintAt(23)).toBe(night)
  },
)

it("has no sun gleam in chrome, though the moon does, and what dawns as well", () => {
  const gleamAt = (hour: number) => {
    showAt(hour)
    return town.uniforms.uLit.value.toArray()[2]
  }
  expect([22, 2, 3.8].map(gleamAt)).toEqual([1, 1, 1])
  expect(gleamAt(12)).toBe(0)
})

it("says how long to expose the picture, and how light it is where nobody looks", () => {
  expect(showAt(22)).toMatchObject({ exposure: 1, day: 0 })
  const { exposure, day } = showAt(12)
  expect(exposure).toBeGreaterThan(1)
  expect(day).toBe(1)
})

it("rains as hard as it is told, and stops as it is told", () => {
  const rainOf = (rain: number) => {
    showAt(22, { rain, flash: 0 })
    const { visible } = town.group.getObjectByName("rain")!
    return { visible, puddles: town.uniforms.uFlick.value.w }
  }
  expect(rainOf(0.4)).toEqual({ visible: true, puddles: 0.4 })
  expect(rainOf(0)).toEqual({ visible: false, puddles: 0 })
})

it("needs the same shaders all day long: by them lights are counted, and who makes shadows", () => {
  const known = () => lights().map((each) => [each.type, each.castShadow])
  showAt(22)
  const before = known()
  for (const hour of [4, 6, 12, 19]) {
    showAt(hour)
    expect(known()).toEqual(before)
  }
})
