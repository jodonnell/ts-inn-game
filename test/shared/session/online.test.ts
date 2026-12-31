// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/shared/session/devices"
import { startSeat, type Seat, type SeatView } from "@/src/shared/session/seat"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { createFakeNetwork } from "../net/fakeNetwork"
import { toyRules as rules, type ToyState } from "./toyGame"

/*
 * Two windows play over the real transport for two computers, on a network that
 * the test slows down. They go by the page's own frames and timers, all fake.
 */

let net: ReturnType<typeof createFakeNetwork>
let stops: (() => void)[]
beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  stops = []
})
afterEach(() => {
  stops.forEach((stop) => stop())
  vi.useRealTimers()
})

const pass = async (ms: number) => void (await vi.advanceTimersByTimeAsync(ms))

/** A window that plays as a seat, as src/spotterGame.ts does. */
const openWindow = (seat: Seat) => {
  let view: SeatView<ToyState> | undefined
  let input: PlayerInput = NO_INPUT
  const states: ToyState[] = []
  const controls: InputSource = {
    ...{ update() {}, release() {} },
    takeInput() {
      const taken = input
      input = { ...input, interactPressed: false }
      return taken
    },
  }
  const stop = startSeat({
    ...{ rules, seat, controls, seed: () => 7 },
    claim: async () => () => {},
    openTransport: () => net.openTransport(),
    onChange(next) {
      if (next.game && next.game !== view?.game) {
        next.game.watch((state) => states.push(state))
        next.game.start()
      }
      view = next
    },
  })
  stops.push(() => {
    view?.game?.stop()
    stop()
  })
  return {
    states,
    status: () => view?.status,
    last: () => states.at(-1)!,
    /** How far this window's own player is shown to have counted. */
    drawn: () => view!.game!.getFrame().current.players[seat - 1].count,
    do: (next: Partial<PlayerInput>) => (input = { ...NO_INPUT, ...next }),
  }
}

/** Both windows, linked, as the first state is on its way to window 2. */
const openBoth = async (delayMs: number) => {
  const one = openWindow(1)
  await pass(100)
  net.network.delayMs = delayMs
  const two = openWindow(2)
  while (one.states.length === 0) await pass(10)
  await pass(delayMs + 20)
  return { one, two }
}

it.each([0, 50, 400])(
  "shows both the game from its first step over a link of %i ms",
  async (delayMs) => {
    const { one, two } = await openBoth(delayMs)
    expect(two.states[0]).toEqual(one.states[0])
    expect(two.states[0].step).toBe(0)
  },
)

it("doesn't fall further and further behind on a narrow link", async () => {
  const { one, two } = await openBoth(50)
  // Not enough for what is new in every state
  net.network.bytesPerSecond = 1200
  const { length } = two.states
  const behind = () => one.last().step - two.last().step
  await pass(10_000)
  const early = behind()
  await pass(20_000)
  expect(behind()).toBeLessThan(early + 5)
  // At least every other one of 30 seconds
  expect(two.states.length - length).toBeGreaterThanOrEqual(300)
  expect(two.status()).toBe("playing")
  const steps = two.states.map(({ step }) => step)
  expect(steps).toEqual(steps.toSorted((a, b) => a - b))
})

it("goes on over a link whose delay jumps about", async () => {
  const { one, two } = await openBoth(50)
  for (let i = 0; i < 40; i += 1) {
    net.network.delayMs = [50, 300, 120, 600][i % 4]
    await pass(130)
  }
  net.network.delayMs = 50
  await pass(700)
  expect(one.last().step - two.last().step).toBeLessThan(4)
  expect(two.states.map(({ step }) => step)).toEqual(
    two.states.map((_, index) => index),
  )
})

/** The same, a second later, as the link is no longer new. */
const openPlaying = async (delayMs: number) => {
  const { one, two } = await openBoth(delayMs)
  await pass(2 * delayMs + 1000)
  return { one, two }
}

it("has them stand still once nothing comes any more", async () => {
  const { two } = await openPlaying(50)
  two.do({ moveX: 1 })
  await pass(200)
  net.cutLinks()
  await pass(1500)
  expect(two.status()).toBe("lost")
  // What came last is still drawn to its end.
  for (let time = 0; time < 1000; time += 10) {
    two.drawn()
    await pass(10)
  }
  const count = two.drawn()
  for (let time = 0; time < 1000; time += 10) {
    await pass(10)
    expect(two.drawn()).toBe(count)
  }
})
