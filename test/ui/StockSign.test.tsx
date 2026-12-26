// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Stock } from "@/src/sim/junk"
import { StockSign } from "@/src/ui/StockSign"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const mount = (stock: Stock) => {
  const signOf = (stock: Stock) => (
    <svg>
      <StockSign stock={stock} />
    </svg>
  )
  const { container, rerender } = render(signOf(stock))
  return {
    show: (stock: Stock) => rerender(signOf(stock)),
    numbers: () =>
      [...container.querySelectorAll("text")].map((each) =>
        Number(each.textContent),
      ),
    /** Whether the picture of each jumps. */
    jumps: () =>
      [...container.querySelectorAll(".picture")].map((each) =>
        each.classList.contains("jumps"),
      ),
  }
}
const TICK = 10
/** In small steps, as nothing is drawn anew before the end of each. */
const wait = (ms: number) => {
  for (let gone = 0; gone < ms; gone += TICK)
    act(() => vi.advanceTimersByTime(TICK))
}
/** Longer than any change takes. */
const LONG = 5000

describe("the wood and metal on their sign", () => {
  it("are there at once as it comes, and nothing moves", () => {
    const { numbers, jumps } = mount({ wood: 20, metal: 4 })
    expect(numbers()).toEqual([20, 4])
    expect(jumps()).toEqual([false, false])
  })

  it.each([
    ["up", 20, 44],
    ["down", 44, 20],
  ])(
    "count %s one after another, with a jump of the picture",
    (_, from, to) => {
      const { show, numbers, jumps } = mount({ wood: from, metal: 4 })
      show({ wood: to, metal: 4 })
      expect(numbers()).toEqual([from, 4])
      expect(jumps()).toEqual([true, false])
      const seen = Array.from({ length: LONG / TICK }, () => {
        wait(TICK)
        return numbers()[0]
      })
      const inOrder = seen.toSorted((a, b) => (to - from) * (a - b))
      expect(seen).toEqual(inOrder)
      expect(new Set(seen).size).toBeGreaterThan(5)
      expect(numbers()).toEqual([to, 4])
    },
  )

  it("go on to what there is by then, if it changes meanwhile", () => {
    const { show, numbers } = mount({ wood: 0, metal: 0 })
    show({ wood: 40, metal: 0 })
    wait(200)
    show({ wood: 2, metal: 2 })
    wait(LONG)
    expect(numbers()).toEqual([2, 2])
  })

  it("change at once and without a jump for who asked for less motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
    }))
    const { show, numbers, jumps } = mount({ wood: 20, metal: 4 })
    show({ wood: 44, metal: 4 })
    expect(numbers()).toEqual([44, 4])
    expect(jumps()).toEqual([false, false])
  })
})
