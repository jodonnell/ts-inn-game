import { expect, it } from "vitest"
import { createKnown } from "@/src/outside/combat/render/raid/known"
import {
  NEVER_STILL,
  lookOf,
  type Ground,
} from "@/src/outside/combat/sim/raid/sight"

const TILE = 3200
const GROUND: Ground = {
  size: { width: 40 * TILE, height: 30 * TILE },
  things: [{ x: 24 * TILE, y: 10 * TILE, width: TILE, height: 10 * TILE }],
}
const eyes = {
  x: 20 * TILE,
  y: 15 * TILE,
  aim: 0,
  look: lookOf(NEVER_STILL, 0),
}

it("keeps what was seen, but not what is behind a wall or one's back", () => {
  const known = createKnown(GROUND)
  const at = (x: number, y: number) => known.texture.image.data![y * 40 + x]
  expect(at(22, 15)).toBe(0)
  for (let i = 0; i < 40; i += 1) known.look(GROUND, eyes, 0.1)
  expect(at(22, 15)).toBe(255)
  expect(at(28, 15)).toBe(0)
  expect(at(12, 15)).toBe(0)
  const west = { ...eyes, aim: 2048 }
  for (let i = 0; i < 40; i += 1) known.look(GROUND, west, 0.1)
  expect(at(12, 15)).toBe(255)
  expect(at(22, 15)).toBe(255)
})

it("gets to know a place little by little, so that nothing jumps", () => {
  const known = createKnown(GROUND)
  known.look(GROUND, eyes, 0.1)
  const first = known.texture.image.data![15 * 40 + 22]
  expect(first).toBeGreaterThan(0)
  expect(first).toBeLessThan(255)
})
