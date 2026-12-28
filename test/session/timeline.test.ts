import { beforeEach, expect, it } from "vitest"
import { createTimeline, type Timeline } from "@/src/shared/session/timeline"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

const STEP_MS = 50
const first = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const stateAt = (step: number): GameState => ({ ...first, step })

let timeline: Timeline<GameState>
beforeEach(() => {
  timeline = createTimeline(first)
})

/** How far the game has got in what is drawn, in steps. */
const drawnAt = (now: number) => {
  const { previous, current, alpha } = timeline.sample(now)
  expect(alpha).toBeGreaterThanOrEqual(0)
  expect(alpha).toBeLessThanOrEqual(1)
  return previous.step + (current.step - previous.step) * alpha
}

it("starts at the first state", () => {
  expect(timeline.sample(0)).toEqual({
    ...{ previous: first, current: first, alpha: 1 },
  })
})

it("takes no state twice", () => {
  expect(timeline.add(stateAt(2))).toBe(true)
  expect(timeline.add(stateAt(2))).toBe(false)
  expect(timeline.latest().step).toBe(2)
})

it("begins anew at a state from before, as after the first trip, and goes on from there", () => {
  drawnAt(0)
  for (let step = 1; step <= 100; step += 1) timeline.add(stateAt(step))
  drawnAt(16)
  expect(timeline.add(stateAt(7))).toBe(true)
  expect(timeline.latest().step).toBe(7)
  expect(drawnAt(32)).toBe(7)
  for (let step = 8; step <= 27; step += 1) {
    timeline.add(stateAt(step))
    const drawn = drawnAt(32 + (step - 7) * STEP_MS)
    expect(drawn).toBeGreaterThanOrEqual(7)
    expect(drawn).toBeLessThanOrEqual(step)
  }
  expect(drawnAt(32 + 21 * STEP_MS)).toBeGreaterThan(24)
})

it("moves evenly, though the states come unevenly", () => {
  /** Each up to 30 ms late, as two windows draw at different moments. */
  const arrivals = Array.from({ length: 200 }, (_, index) => ({
    at: (index + 1) * STEP_MS + ((index * 7) % 4) * 10,
    step: index + 1,
  }))
  const frames: { now: number; drawn: number }[] = []
  for (let now = 0; now < 190 * STEP_MS; now += 16) {
    while (arrivals[0].at <= now) timeline.add(stateAt(arrivals.shift()!.step))
    frames.push({ now, drawn: drawnAt(now) })
  }
  // Once it has settled
  for (let i = 60; i < frames.length; i += 1) {
    const steps = frames[i].drawn - frames[i - 1].drawn
    const speed = (steps * STEP_MS) / (frames[i].now - frames[i - 1].now)
    expect(speed).toBeGreaterThan(0.7)
    expect(speed).toBeLessThan(1.3)
    const behind = frames[i].now / STEP_MS - frames[i].drawn
    expect(behind).toBeGreaterThan(0)
    expect(behind).toBeLessThan(3)
  }
})

it("waits at the last state when no more come, still on the way to it", () => {
  for (let step = 1; step <= 5; step += 1) timeline.add(stateAt(step))
  drawnAt(0)
  drawnAt(1000)
  const { previous, current, alpha } = timeline.sample(5000)
  expect([previous.step, current.step, alpha]).toEqual([4, 5, 1])
})

it("goes straight to a state that is far ahead", () => {
  drawnAt(0)
  for (let step = 1; step <= 100; step += 1) timeline.add(stateAt(step))
  expect(drawnAt(16)).toBeGreaterThan(97)
})
