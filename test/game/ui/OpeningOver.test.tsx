// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import { OpeningOver } from "@/src/game/ui/OpeningOver"
import { openingHudOf } from "@/src/game/ui/openingHud"
import { innWorld } from "@/src/sim/rooms"

afterEach(() => vi.useRealTimers())

const goneOf = () =>
  document
    .querySelector<HTMLElement>(".opening-eyes")!
    .style.getPropertyValue("--gone")

it("has eyes that wait for the game where it is slower than it should be", () => {
  vi.useFakeTimers({ toFake: ["performance"] })
  const state = openingInTown(innWorld, { seed: 5, players: ["ann"] })
  const hud = openingHudOf(innWorld, state, "ann")!
  let since = 0
  const listeners = new Set<() => void>()
  const watch = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  const shown = { watch, now: () => hud, held: () => 0, since: () => since }
  render(<OpeningOver {...{ hud, shown, locale: "en" }} />)
  const second = TOWN_CONFIG.stepsPerSecond
  const goOn = (steps: number) => {
    vi.advanceTimersByTime(1000)
    since += steps
    act(() => listeners.forEach((listener) => listener()))
  }
  goOn(second - 1)
  expect(goneOf()).toBe("0s")
  goOn(0)
  expect(parseFloat(goneOf())).toBeCloseTo(1 + 1 / second)
})

it("has eyes that are as far open as they are awake, though the menu was over them", () => {
  const state = openingInTown(innWorld, { seed: 5, players: ["ann"] })
  const gone = OPENING.wakes / 2
  const hud = openingHudOf(innWorld, state, "ann")!
  const shown = {
    ...{ watch: () => () => {}, now: () => hud, held: () => 0 },
    since: () => gone,
  }
  render(<OpeningOver {...{ hud, shown, locale: "en" }} />)
  expect(goneOf()).toBe(`${-gone / TOWN_CONFIG.stepsPerSecond}s`)
})
