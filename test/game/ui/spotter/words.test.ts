import { expect, it } from "vitest"
import { NAMES } from "@/src/game/sim/spotter/places"
import { BLOCKS } from "@/src/outside/town/sim/map/twisted"
import { arrowTo, createSaying, saidText } from "@/src/game/ui/spotter/words"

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

it("holds an arrow still for a moment as one walks past, but not a wrong one", () => {
  const arrows = (said: string) => said.match(/[→↘↓↙←↖↑↗]/)![0]
  const saying = createSaying()
  const trap = { line: "trap", at: here } as const
  /** From one side of it to the other in two seconds, some way beside it */
  const shown = Array.from({ length: 41 }, (_, i) =>
    arrows(saying(trap, by((i - 20) * 480, 3200), i)),
  )
  const turns = shown.filter((each, i) => i > 0 && each !== shown[i - 1])
  expect(turns.length).toBeLessThanOrEqual(2)
  expect(shown.at(-1)).not.toBe(shown[0])
  // Whatever is on the other side all at once is shown there at once.
  expect(arrows(saying(trap, by(-9600, 3200), 41))).toBe(
    arrowTo(by(-9600, 3200), here),
  )
  // And something else has an arrow of its own.
  const home = { line: "home", at: by(9000, 0) } as const
  expect(saying(home, here, 42)).toBe(saidText(home, here))
})
