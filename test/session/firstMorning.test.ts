// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { startSeat, type Seat, type SeatView } from "@/src/session/seat"
import { createEars, type Sound } from "@/src/session/sounds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { FIRST_GUEST } from "@/src/sim/firstGuest"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { createFakeNetwork } from "../net/fakeNetwork"

/*
 * The first morning in the real inn, in two windows over a slowed down network, as
 * in online.test.ts. There nobody checks out. Nobody comes to the first
 * guest either, whose ringing is left out.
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

/** A window whose player stays in the manager's room. */
const openWindow = (seat: Seat) => {
  let view: SeatView | undefined
  let last: GameState | undefined
  /** What was heard, and in which step. */
  const heard: { sound: Sound; step: number }[] = []
  const stop = startSeat({
    ...{ seat, seed: () => 7, scene: false },
    controls: { update() {}, release() {}, takeInput: () => NO_INPUT },
    claim: async () => () => {},
    openTransport: () => net.openTransport(),
    onChange(next) {
      if (next.game && next.game !== view?.game) {
        next.game.watch((state) => (last = state))
        const listen = createEars({
          ...{ world: innWorld, playerId: `p${seat}` },
          play: (sound) => heard.push({ sound, step: last!.step }),
          ...{
            rain() {},
            ring() {},
            mop() {},
            spark() {},
            flood() {},
            hush() {},
          },
          ...{ air() {}, crickets() {} },
        })
        next.game.watch(({ guests, ...state }) =>
          listen({
            ...state,
            guests: guests.filter(({ id }) => id !== FIRST_GUEST),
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
  return { heard, last: () => last }
}

it("has a guest check out in both windows, and then somebody new come in: with one bell each", async () => {
  const one = openWindow(1)
  await pass(100)
  net.network.delayMs = 150
  const windows = [one, openWindow(2)]
  const isInAll = (isSo: (state: GameState) => boolean) =>
    windows.every((each) => {
      const state = each.last()
      return state !== undefined && isSo(state)
    })
  const passUntil = async (isSo: (state: GameState) => boolean) => {
    // All of them have gone down by then, and somebody new come after it.
    const { until } = CONFIG.checkOut
    const { comes } = CONFIG.arrivals
    const last = Math.max(until, comes.to) + 30
    const most = stepsIn(last - CONFIG.startMinute, CONFIG)
    for (let i = 0; !isInAll(isSo); i += 1) {
      if (i > most) throw new Error("It never came to that")
      await pass(1000 / CONFIG.stepsPerSecond)
    }
  }
  const bells = () =>
    windows.map(({ heard }) => heard.filter(({ sound }) => sound === "bell"))
  await passUntil(({ guests }) =>
    guests.some(({ plan }) => plan === "bringKey"),
  )
  expect(bells()).toEqual([[], []])
  await passUntil(({ guests }) =>
    guests.some(({ plan }) => plan === "checkOut"),
  )
  const [here, there] = bells()
  expect(here).toHaveLength(1)
  expect(there).toEqual(here)

  // Nobody serves them.
  await passUntil(({ payments }) => payments.length > 0)
  const [paid, seen] = windows.map((each) => each.last()!.payments)
  expect(paid).toHaveLength(1)
  expect(seen).toEqual(paid)

  const isNew = ({ cameLater }: Guest) => cameLater === true
  await passUntil(({ guests }) =>
    guests.some((guest) => isNew(guest) && guest.plan === "comeIn"),
  )
  const before = bells()
  expect(before[1]).toEqual(before[0])
  await passUntil(({ guests }) =>
    guests.some((guest) => isNew(guest) && guest.plan === "wait"),
  )
  const after = bells()
  expect(after[0]).toHaveLength(before[0].length + 1)
  expect(after[1]).toEqual(after[0])
  const [theirs, same] = windows.map(({ last }) => last()!.guests.find(isNew)!)
  // It costs them patience in every step, and one window is a few behind.
  expect({ ...same, unanswered: theirs.unanswered }).toEqual(theirs)
})
