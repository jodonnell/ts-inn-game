import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  type Color,
  type Mesh,
  type Object3D,
  type ShaderMaterial,
} from "three"
import { createInnScene } from "@/src/render/innScene"
import { signOutFront } from "@/src/render/neonSign"
import { toSpace } from "@/src/shared/render/space"
import { openingOf } from "@/src/render/windowsAndLamps"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { at } from "../sim/saturday"
import { still } from "./still"

/*
 * The neon sign out front, its switch, and its glow in the manager's window: see
 * neonSign.ts.
 */

const inn = createInnScene(world)
afterAll(() => inn.dispose())

const { sign, switch: button } = world.vacancy!
const managers = roomAt(world, middleOf(button))
const [window] = world.rooms[managers].windows

const NIGHT = MINUTES_PER_DAY - 60
const game = (changes: Partial<GameState> = {}, minutes = NIGHT) => {
  const state = createGame(world, { seed: 1, players: ["ann"] })
  const begun = { ...state, guests: [], mud: [] }
  return { ...at(begun, minutes), ...changes }
}
const find = (name: string): Object3D => {
  const found = inn.scene.getObjectByName(name)
  if (!found) throw new Error(`There is no ${name}`)
  return found
}
const lightOf = (name: string) => {
  const { uniforms } = (find(name) as Mesh).material as ShaderMaterial
  return (uniforms.uLight.value as Color).clone()
}
const strengthOf = ({ r, g, b }: Color) => r + g + b
/** How much of each shines in a state. */
const shiningIn = (state: GameState) => {
  inn.show(still(state), "ann")
  const names = {
    ...{ vacancy: "neon vacancy", no: "neon no" },
    ...{ window: "neon in window", street: "neon in street" },
  }
  return Object.fromEntries(
    Object.entries(names).map(([key, name]) => [key, lightOf(name)]),
  ) as Record<keyof typeof names, Color>
}

describe("the neon sign", () => {
  it("shines red while there are rooms, out front and in the manager's window", () => {
    const { vacancy, no, window, street } = shiningIn(game())
    expect(strengthOf(no)).toBe(0)
    for (const { r, g, b } of [vacancy, window, street]) {
      expect(r).toBeGreaterThan(0)
      expect(r).toBeGreaterThan(3 * Math.max(g, b))
    }
  })

  it("has only its NO lit once it is switched off, with no glow of it anywhere", () => {
    const { vacancy, no, window, street } = shiningIn(game({ noVacancy: true }))
    expect(strengthOf(no)).toBeGreaterThan(0)
    for (const dark of [vacancy, window, street])
      expect(strengthOf(dark)).toBe(0)
  })

  it.each([{}, { noVacancy: true as const }])(
    "is dark while the power is out, %o",
    (changes) => {
      const state = game(changes)
      const out = state.step - 60 * CONFIG.stepsPerSecond
      const all = shiningIn({ ...state, power: { out, work: 0 } })
      for (const dark of Object.values(all)) expect(strengthOf(dark)).toBe(0)
    },
  )

  it("glows less in the window by day than by night", () => {
    const night = strengthOf(shiningIn(game()).window)
    // Once the storm of the first day is over
    const noon = shiningIn(game({}, 2.5 * MINUTES_PER_DAY)).window
    expect(strengthOf(noon)).toBeLessThan(night)
  })

  it("stands where the world has it, and glows on the glass of the window", () => {
    const boxOf = (name: string) => new Box3().setFromObject(find(name))
    const [from, to] = [
      toSpace(sign),
      toSpace({ x: sign.x + sign.width, y: sign.y + sign.height }),
    ]
    for (const name of ["neon vacancy", "neon no"]) {
      const { min, max } = boxOf(name)
      expect(min.x).toBeGreaterThan(from.x)
      expect(max.x).toBeLessThan(to.x)
    }
    const glass = openingOf(window)
    const glow = boxOf("neon in window")
    expect(glow.min.x).toBeCloseTo(glass.from)
    expect(glow.max.x).toBeCloseTo(glass.to)
    expect(glow.min.y).toBeCloseTo(glass.bottom)
    expect(glow.max.y).toBeCloseTo(glass.top)
    const { x } = boxOf("sign switch").getCenter(boxOf("sign switch").min)
    expect(x).toBeCloseTo(toSpace(middleOf(button)).x, 1)
  })
})

describe("the same sign for who shows it from elsewhere", () => {
  it("stands on the ground, as wide as here, with its tubes before its board", () => {
    const { board, no, vacancy } = signOutFront(world)
    const [all, off, ...letters] = [board, no, ...vacancy].map((shape) => {
      shape.computeBoundingBox()
      return shape.boundingBox!
    })
    // To be lit one after the other, as they are read
    expect(letters).toHaveLength("VACANCY".length)
    const from = letters.map(({ min }) => min.x)
    expect(from).toEqual(from.toSorted((one, other) => one - other))
    const on = letters.reduce((sum, each) => sum.union(each), new Box3())
    expect(all.min.y).toBeCloseTo(0)
    expect(all.max.x - all.min.x).toBeCloseTo(sign.width / CONFIG.unitsPerTile)
    expect((all.max.x + all.min.x) / 2).toBeCloseTo(0)
    for (const tubes of [off, on]) {
      expect(tubes.max.z).toBeGreaterThan(all.max.z)
      expect(tubes.min.x).toBeGreaterThan(all.min.x)
      expect(tubes.max.x).toBeLessThan(all.max.x)
    }
    expect(off.min.y).toBeGreaterThan(on.min.y)
  })
})
