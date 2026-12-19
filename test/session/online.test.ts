// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/session/controls"
import { startSeat, type Seat, type SeatView } from "@/src/session/seat"
import { createEars } from "@/src/session/sounds"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { createFakeNetwork } from "../net/fakeNetwork"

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

/** A window that plays as a seat, as src/newGame.ts does. */
const openWindow = (seat: Seat) => {
  let view: SeatView | undefined
  let input: PlayerInput = NO_INPUT
  const heard: string[] = []
  const states: GameState[] = []
  const controls: InputSource = {
    ...{ update() {}, release() {} },
    takeInput() {
      const taken = input
      input = { ...input, interactPressed: false }
      return taken
    },
  }
  const stop = startSeat({
    ...{ seat, controls, seed: () => 7, scene: true },
    claim: async () => () => {},
    openTransport: () => net.openTransport(),
    onChange(next) {
      if (next.game && next.game !== view?.game) {
        next.game.watch((state) => states.push(state))
        next.game.watch(
          createEars({
            ...{ world: innWorld, playerId: `p${seat}` },
            play: (sound) => heard.push(sound),
            hush: () => heard.push("hush"),
          }),
        )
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
    heard,
    states,
    status: () => view?.status,
    last: () => states.at(-1)!,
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

const SCENE_SOUNDS = [
  ...["bell", "thunderclap", "bell", "bell", "thunderclap"],
  ...["buzz", "buzz", "hush"],
]

it.each([0, 50, 400])(
  "shows both the whole opening scene over a link of %i ms",
  async (delayMs) => {
    const { one, two } = await openBoth(delayMs)
    expect(two.states[0]).toEqual(one.states[0])
    expect(two.states[0]).toMatchObject({ step: 0, playFrom: null })
    await pass(21_000 + delayMs)
    for (const each of [one, two]) {
      expect(each.heard.slice(0, 8)).toEqual(SCENE_SOUNDS)
      expect(each.last().playFrom).toBe(390)
    }
  },
)

it("has both skip the scene, and play, over a link of 400 ms", async () => {
  const { one, two } = await openBoth(400)
  one.do({ interactPressed: true })
  await pass(1000)
  expect(two.last().players[0].skips).toBe(true)
  expect(two.last().playFrom).toBeNull()
  // It holds on, and walks off before it can see that play has begun.
  two.do({ interactPressed: true, interactHeld: true, moveX: 1 })
  await pass(1500)
  for (const each of [one, two]) {
    const { playFrom, players } = each.last()
    expect(playFrom).toBeGreaterThan(0)
    expect(playFrom).toBeLessThan(60)
    const [start, now] = [each.states[0].players[1], players[1]]
    expect(now.place.x).toBeGreaterThan(start.place.x)
    expect(players[0].place).toEqual(each.states[0].players[0].place)
    expect(each.heard).toEqual(["bell", "hush"])
  }
})

it("doesn't fall further and further behind on a narrow link", async () => {
  const { one, two } = await openBoth(50)
  // Two thirds of what every state would take
  const size = JSON.stringify(one.last()).length
  net.network.bytesPerSecond = (size * 20 * 2) / 3
  const { length } = two.states
  await pass(30_000)
  expect(one.last().step - two.last().step).toBeLessThan(15)
  expect(two.states.length - length).toBeGreaterThan(300)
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
  expect(two.heard.slice(0, 2)).toEqual(["bell", "thunderclap"])
})
