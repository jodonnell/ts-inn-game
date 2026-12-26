import { describe, expect, it } from "vitest"
import { atEdge, MARK, type Box } from "@/src/outside/town/ui/edge"

const size = { width: 1280, height: 800 }
const middle = { x: size.width / 2, y: size.height / 2 }
const corner: Box = { left: 16, top: 16, right: 210, bottom: 155 }

const covers = (at: Readonly<{ x: number; y: number }>, box: Box) =>
  at.x + MARK.x > box.left &&
  at.x - MARK.x < box.right &&
  at.y + MARK.y > box.top &&
  at.y - MARK.y < box.bottom
const wayFrom = ({ x, y }: Readonly<{ x: number; y: number }>) =>
  Math.atan2(y - middle.y, x - middle.x)

describe("the mark at the edge of the window for what is out of it", () => {
  it("isn't there for what one sees", () => {
    expect(atEdge({ x: 700, y: 300 }, size, [])).toBeNull()
  })

  it("is whole in the window, on the side where that is", () => {
    for (const spot of [
      ...[
        { x: -900, y: 100 },
        { x: 5000, y: 420 },
      ],
      ...[
        { x: 640, y: -300 },
        { x: 900, y: 3000 },
      ],
    ]) {
      const at = atEdge(spot, size, [])!
      expect(wayFrom(at)).toBeCloseTo(wayFrom(spot), 5)
      expect(at.x).toBeGreaterThan(MARK.x - 1)
      expect(at.x).toBeLessThan(size.width - MARK.x + 1)
      expect(at.y).toBeGreaterThan(MARK.y - 1)
      expect(at.y).toBeLessThan(size.height - MARK.y + 1)
    }
  })

  it("is clear of what is written there, from wherever, and still on that side", () => {
    const keys: Box = { left: 290, top: 680, right: 990, bottom: 745 }
    const menu: Box = { left: 1205, top: 12, right: 1268, bottom: 42 }
    const written = [corner, keys, menu]
    for (let i = 0; i < 360; i += 1) {
      const way = (i * Math.PI) / 180
      const spot = {
        x: middle.x + Math.cos(way) * 4000,
        y: middle.y + Math.sin(way) * 4000,
      }
      const at = atEdge(spot, size, written)!
      expect(written.filter((box) => covers(at, box))).toEqual([])
      expect(Math.cos(wayFrom(at) - way)).toBeCloseTo(1, 5)
    }
  })

  it("is there too for what is hidden behind something written", () => {
    const at = atEdge({ x: 100, y: 80 }, size, [corner])!
    expect(covers(at, corner)).toBe(false)
  })
})
