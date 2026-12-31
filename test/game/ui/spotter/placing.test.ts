import { describe, expect, it } from "vitest"
import { laidOut, shownAt } from "@/src/game/ui/spotter/placing"

const size = { width: 1000, height: 600 }
const EDGE = 30
const pad = { x: 0, y: 200, width: 200, height: 300 }
const at = (x: number, y: number, covers = [pad]) =>
  shownAt({ x, y }, size, covers, EDGE)

describe("the mark of the walker", () => {
  it("is over them where they can be seen", () => {
    expect(at(500, 300)).toEqual({ x: 500, y: 300, turn: null })
  })

  it("stays in the window, and points to where they are beyond it", () => {
    const right = at(1500, 300)
    expect(right).toMatchObject({ x: size.width - EDGE, y: 300 })
    expect(right.turn).toBeCloseTo(0)
    expect(at(500, 900).turn).toBeCloseTo(Math.PI / 2)
    expect(at(500, -900).turn).toBeCloseTo(-Math.PI / 2)
  })

  it("comes out from behind what covers them, and points back there", () => {
    const { x, y, turn } = at(150, 350)
    // With room for all of it
    expect(x).toBeGreaterThanOrEqual(pad.width + EDGE)
    expect(y).toBe(350)
    expect(Math.abs(turn!)).toBeCloseTo(Math.PI)
  })

  it("isn't pushed out of the window, nor from one thing under another", () => {
    const paper = { x: 700, y: 0, width: 300, height: 150 }
    const above = { x: 700, y: 150, width: 300, height: 100 }
    const { x, y } = at(990, 100, [paper, above])
    expect(x >= EDGE && x <= size.width - EDGE).toBe(true)
    expect(y >= EDGE && y <= size.height - EDGE).toBe(true)
    for (const each of [paper, above])
      expect(
        x > each.x &&
          x < each.x + each.width &&
          y > each.y &&
          y < each.y + each.height,
      ).toBe(false)
  })
})

describe("what is written on the picture", () => {
  const label = (id: string, x: number, y: number) => ({
    ...{ id, x, y, width: 100, height: 16 },
  })
  const places = (
    labels: readonly ReturnType<typeof label>[],
    marks: Parameters<typeof laidOut>[1] = [],
  ) => laidOut(labels, marks)

  it("stays where it is with room for it", () => {
    const all = places([label("a", 100, 100), label("b", 300, 100)])
    expect([...all.values()]).toEqual([0, 0])
  })

  it("makes way for what matters more", () => {
    const all = places([label("a", 100, 100), label("b", 120, 104)])
    expect(all.get("a")).toBe(0)
    expect(Math.abs(104 + all.get("b")! - 100)).toBeGreaterThanOrEqual(16)
  })

  it("makes way for who is there", () => {
    const mark = { x: 90, y: 90, width: 20, height: 20 }
    const by = places([label("a", 100, 100)], [mark]).get("a")!
    expect(Math.abs(by)).toBeGreaterThanOrEqual(16)
  })

  it("is folded where there is no room near it", () => {
    const many = Array.from({ length: 12 }, (_, i) => label(`${i}`, 100, 100))
    const all = [...places(many).values()]
    expect(all[0]).toBe(0)
    expect(all.at(-1)).toBeNull()
    const open = all.filter((each) => each !== null).toSorted((a, b) => a - b)
    open
      .slice(1)
      .forEach((each, i) => expect(each - open[i]).toBeGreaterThanOrEqual(16))
  })
})
