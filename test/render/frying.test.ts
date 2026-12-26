import { describe, expect, it } from "vitest"
import { Color, type Mesh, type ShaderMaterial } from "three"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { find, builtOnce, game } from "./shownInn"
import { quietInn as world } from "../quietInn"
import { still } from "./still"

/*
 * What toast and eggs look like as they are being made: see src/render/frying.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const { recipes } = CONFIG
const READY = stepsIn(recipes.eggs.steps[0].takes, CONFIG)
const BURNT = READY + stepsIn(recipes.eggs.steps[0].burnsAfter!, CONFIG)
const STEP = 5000
const inn = builtOnce()

const shownAfter = (
  course: "toast" | "eggs",
  steps: number,
  isCalm = false,
) => {
  const { scene, show } = inn()
  const kitchen = { opensOn: 0, [course]: STEP - steps }
  const state = game({ ann: entrance }, { kitchen, step: STEP })
  show(still(state), "ann", isCalm)
  return (name: string) => find(scene, name) as Mesh
}

/** How bright the eggs are, from 0 to 1, near their edge and near their middle, and their yolks. */
const eggsAfter = (steps: number, isCalm?: boolean) => {
  const see = shownAfter("eggs", steps, isCalm)
  const { geometry, scale } = see("eggs in the pan")
  const [places, colors] = [
    geometry.getAttribute("position"),
    geometry.getAttribute("color"),
  ]
  const all = Array.from({ length: places.count }, (_, i) => ({
    out: Math.hypot(places.getX(i), places.getZ(i)),
    color: new Color().fromBufferAttribute(colors, i),
  }))
  const widest = Math.max(...all.map(({ out }) => out))
  const meanOf = (from: number, to: number) => {
    const some = all.filter(
      ({ out }) => out >= from * widest && out <= to * widest,
    )
    const sum = some.reduce((mix, { color }) => mix.add(color), new Color(0))
    return sum.multiplyScalar(1 / some.length)
  }
  const light = ({ r, g, b }: Color) => 0.3 * r + 0.59 * g + 0.11 * b
  const yolk = new Color().fromBufferAttribute(
    see("yolks in the pan").geometry.getAttribute("color"),
    0,
  )
  const over = see("over the pan")
  const { uThick, uColor } = (over.material as ShaderMaterial).uniforms
  return {
    ...{ widest, height: scale.y },
    ...{ edge: meanOf(0.75, 1), middle: meanOf(0, 0.4), yolk },
    ...{ edgeLight: light(meanOf(0.75, 1)), light: light(meanOf(0, 0.4)) },
    yolkLight: light(yolk),
    puffs: over.visible ? (uThick.value as number) : 0,
    puffLight: light(uColor.value as Color),
  }
}

describe("eggs in the pan", () => {
  it("turn white from the edge as they spread", () => {
    const [begun, half, ready] = [1, READY / 2, READY + 1].map((steps) =>
      eggsAfter(steps),
    )
    expect(half.edgeLight).toBeGreaterThan(begun.edgeLight + 0.2)
    expect(half.edgeLight).toBeGreaterThan(half.light + 0.1)
    expect(ready.light).toBeGreaterThan(half.light + 0.2)
    expect(half.widest).toBeGreaterThan(begun.widest)
    expect(ready.widest).toBeGreaterThan(half.widest)
  })

  it("have a golden rim, a jiggle and a puff of steam once they are ready", () => {
    const [before, ready] = [eggsAfter(READY - 2), eggsAfter(READY + 4)]
    const goldOf = ({ r, b }: Color) => r - b
    const later = eggsAfter(READY + 3 * CONFIG.stepsPerSecond)
    expect(goldOf(later.edge)).toBeGreaterThan(goldOf(later.middle) + 0.05)
    expect(goldOf(later.yolk)).toBeGreaterThan(0.5)
    expect(before.puffs).toBe(0)
    expect(ready.puffs).toBeGreaterThan(0.5)
    expect(later.puffs).toBeLessThan(ready.puffs)
    const heights = [2, 4, 6, 8].map((steps) => eggsAfter(READY + steps).height)
    expect(new Set(heights).size).toBeGreaterThan(1)
    expect(later.height).toBe(1)
    // With reduced motion nothing jiggles.
    expect(eggsAfter(READY + 4, true).height).toBe(1)
  })

  it("brown from the edge, and smoke before it is too late", () => {
    const half = eggsAfter((READY + BURNT) / 2)
    const ready = eggsAfter(READY + CONFIG.stepsPerSecond)
    expect(half.edgeLight).toBeLessThan(ready.edgeLight - 0.2)
    expect(half.light).toBeGreaterThan(half.edgeLight + 0.2)
    // With time to come from the other end of the kitchen
    const inTime = eggsAfter(BURNT - 4 * CONFIG.stepsPerSecond)
    expect(inTime.puffs).toBeGreaterThan(0.1)
    expect(inTime.puffLight).toBeLessThan(ready.puffLight)
  })

  it("are black under dark smoke once they are burnt", () => {
    const burnt = eggsAfter(BURNT + 1)
    for (const light of [burnt.light, burnt.edgeLight, burnt.yolkLight])
      expect(light).toBeLessThan(0.05)
    const long = eggsAfter(BURNT + 5 * CONFIG.stepsPerSecond)
    expect(long.puffs).toBeGreaterThan(
      eggsAfter(BURNT - 4 * CONFIG.stepsPerSecond).puffs,
    )
    expect(long.puffLight).toBeLessThan(0.1)
  })

  it("change gradually, with no jump in their colors", () => {
    const every = CONFIG.stepsPerSecond / 4
    const all = Array.from({ length: Math.ceil(BURNT / every) }, (_, i) =>
      eggsAfter(1 + i * every),
    )
    all.slice(1).forEach((now, i) => {
      expect(Math.abs(now.light - all[i].light)).toBeLessThan(0.16)
      expect(Math.abs(now.edgeLight - all[i].edgeLight)).toBeLessThan(0.16)
      expect(Math.abs(now.yolkLight - all[i].yolkLight)).toBeLessThan(0.16)
    })
  })

  it("are seen no more once they are out of it", () => {
    const see = shownAfter("toast", 1)
    for (const name of ["eggs in the pan", "yolks in the pan", "over the pan"])
      expect(see(name).visible, name).toBe(false)
  })
})

describe("toast in the toaster", () => {
  const DONE = stepsIn(recipes.toast.steps[0].takes, CONFIG)
  const heightAfter = (steps: number, isCalm?: boolean) =>
    shownAfter("toast", steps, isCalm)("toast: good").position.y

  it("pops up with a little jump, and then waits", () => {
    const see = shownAfter("toast", DONE - 2)
    expect(see("toast: raw").visible).toBe(true)
    expect(see("toast: good").visible).toBe(false)
    const waits = heightAfter(DONE + 100 * CONFIG.stepsPerSecond)
    expect(waits).toBeGreaterThan(see("toast: raw").position.y)
    const highest = Math.max(
      ...[1, 2, 3, 4, 5, 6, 7].map((steps) => heightAfter(DONE + steps)),
    )
    expect(highest).toBeGreaterThan(waits + 0.05)
    expect(heightAfter(DONE + CONFIG.stepsPerSecond)).toBe(waits)
    for (const steps of [1, 3, 5])
      expect(heightAfter(DONE + steps, true)).toBe(waits)
  })
})

it("needs no lamps for any of that", () => {
  const { scene } = inn()
  const names: string[] = []
  scene.traverse(({ name }) => names.push(name))
  expect(names.filter((name) => name.startsWith("eggs: "))).toEqual([])
})
