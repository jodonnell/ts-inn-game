// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/session/controls"
import {
  PLAYERS,
  startSeat,
  type Seat,
  type SeatView,
} from "@/src/session/seat"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { nightInYard } from "@/src/sim/yard/night"
import { YARD } from "@/src/sim/yard/numbers"
import { createFakeNetwork } from "../../net/fakeNetwork"
import { doing } from "../../sim/yard/play"

/* Two windows fight over a link that takes its time. */

const DELAY = 150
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

const openWindow = (
  seat: Seat,
  begin: (players: readonly string[]) => GameState,
) => {
  let view: SeatView | undefined
  let input: PlayerInput = NO_INPUT
  const controls: InputSource = {
    ...{ update() {}, release() {} },
    takeInput() {
      const { fight, ...rest } = input
      const taken = input
      // A press is only one.
      if (fight) {
        const { rolls: _, ...held } = fight
        void _
        input = { ...rest, fight: held }
      }
      return taken
    },
  }
  const stop = startSeat({
    ...{ seat, controls, seed: () => 7, begin },
    claim: async () => () => {},
    openTransport: () => net.openTransport(),
    onChange(next) {
      if (next.game && next.game !== view?.game) next.game.start()
      view = next
    },
  })
  stops.push(() => {
    view?.game?.stop()
    stop()
  })
  const yard = () => view!.game!.getFrame().current.yard!
  return {
    yard,
    frame: () => view!.game!.getFrame(),
    isThere: () => Boolean(view?.game),
    own: () => yard().fighters[PLAYERS[seat]],
    do: (next: PlayerInput) => (input = next),
  }
}

const openBoth = async (
  change: (state: GameState) => GameState = (state) => state,
) => {
  const begin = (players: readonly string[]) =>
    change(nightInYard(innWorld, { seed: 1, players }))
  const one = openWindow(1, begin)
  await pass(100)
  net.network.delayMs = DELAY
  const two = openWindow(2, begin)
  while (!two.isThere()) await pass(10)
  await pass(1000)
  return { one, two }
}

it("shows a roll and shots at once to who has joined, and later to the host", async () => {
  const { one, two } = await openBoth()
  two.do(doing({ aim: 0, way: 1024, rolls: true, shoots: true }))
  await pass(60)
  expect(two.own().rolls).toBeDefined()
  expect(one.yard().fighters.p2.rolls).toBeUndefined()
  await pass(YARD.roll.steps.length * 50)
  expect(two.own().fired).toBeGreaterThan(0)
  expect(Object.values(two.yard().shots).some(({ by }) => by === "p2")).toBe(
    true,
  )
  two.do(doing({ aim: 0 }))
  await pass(1000)
  const [there, here] = [one, two].map((each) => each.yard().fighters.p2)
  expect(here).toEqual(there)
})

it("never hurts who rolled in time on their own screen, however late that is heard", async () => {
  const acid = (state: GameState): GameState => {
    const yard = state.yard!
    const { x, y } = yard.fighters.p2
    // It sets out once both are there.
    const far = YARD.spit.speed * 25
    const drop = { x: x + far, y, way: 2048, since: state.step + 40 }
    return { ...state, yard: { ...yard, spits: { drop } } }
  }
  const { one, two } = await openBoth(acid)
  const near = () => {
    const drop = two.yard().spits.drop
    const gone =
      Math.max(0, two.frame().current.step - drop.since) * YARD.spit.speed
    return drop.x - gone - two.own().x
  }
  while (near() > YARD.spit.radius + 3 * YARD.fighter.radius) await pass(10)
  two.do(doing({ aim: 0, way: 0, rolls: true }))
  await pass(1500)
  expect(two.own().hearts).toBe(YARD.fighter.hearts)
  expect(one.yard().fighters.p2.hearts).toBe(YARD.fighter.hearts)
})

it("has the friend walk evenly, as they were a moment ago", async () => {
  const { one, two } = await openBoth()
  one.do(doing({ aim: 9, way: 1024 }))
  await pass(500)
  const places: number[] = []
  for (let i = 0; i < 30; i += 1) {
    await pass(16)
    places.push(two.yard().fighters.p1.y)
  }
  const steps = places.slice(1).map((y, i) => y - places[i])
  const most = (YARD.fighter.speed / 50) * 16
  expect(Math.min(...steps)).toBeGreaterThan(0)
  expect(Math.max(...steps)).toBeLessThan(most * 1.6)
})
