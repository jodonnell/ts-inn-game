import { expect, it } from "vitest"
import { NAMES } from "@/src/game/sim/spotter/places"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"
import { arrowTo, saidText } from "@/src/game/ui/spotter/words"

const here = { x: 100_000, y: 100_000 }
const by = (x: number, y: number) => ({ x: here.x + x, y: here.y + y })

it("points to where it is on the screen, which is turned by an eighth", () => {
  expect(arrowTo(here, by(9000, -9000))).toBe("→")
  expect(arrowTo(here, by(9000, 9000))).toBe("↓")
  expect(arrowTo(here, by(-9000, 9000))).toBe("←")
  expect(arrowTo(here, by(-9000, -9000))).toBe("↑")
  expect(arrowTo(here, by(9000, 0))).toBe("↘")
})

it("says what there is, and where", () => {
  const says = { line: "found", what: "medicine", block: 1 } as const
  const text = saidText({ ...says, at: by(9000, -9000) }, here)
  expect(text).toContain("Medicine")
  expect(text).toContain(NAMES.station)
  expect(text).toContain("→")
})

it("calls each place what the pilot's map calls it", () => {
  for (const [block, { id }] of BLOCKS.entries()) {
    const text = saidText({ line: "goes", block }, here)
    expect(text.toUpperCase()).toContain(NAMES[id])
  }
})

it("warns of what only the drone sees", () => {
  for (const line of ["trap", "slow"] as const)
    expect(saidText({ line, at: by(9000, -9000) }, here)).toContain("→")
})

it("says that one is near, but not what they hunt by", () => {
  const text = saidText({ line: "near", at: by(9000, -9000) }, here)
  expect(text).toContain("close")
  expect(text).toContain("→")
  expect(text).not.toMatch(/see|hear|smell|scent|walk|run/i)
})
