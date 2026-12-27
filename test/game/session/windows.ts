import { afterEach, beforeEach, vi } from "vitest"
import type { InputSource } from "@/src/shared/session/devices"
import { PLAYERS, startSeat, type Seat } from "@/src/shared/session/seat"
import { gameRules } from "@/src/game/session/rules"
import type { SeatView } from "@/src/shared/session/seat"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import type { WholeState } from "@/src/game/sim/state"
import { createFakeNetwork } from "../../shared/net/fakeNetwork"

/* Two windows play together over a link that takes its time: for tests of what each sees. */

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
export const pass = async (ms: number) =>
  void (await vi.advanceTimersByTimeAsync(ms))

const openWindow = (
  seat: Seat,
  begin: (players: readonly string[]) => WholeState,
) => {
  let view: SeatView<WholeState> | undefined
  let input: FightingInput = NO_INPUT
  const controls: InputSource = {
    ...{ update() {}, release() {} },
    takeInput() {
      const { fight, ...others } = input
      const rest = { ...others, interactPressed: false, choice: null }
      const taken = input
      // A press is only one.
      input = rest
      if (fight) {
        const { rolls: _, fires: __, ...held } = fight
        void [_, __]
        input = { ...rest, fight: held }
      }
      return taken
    },
  }
  const stop = startSeat({
    ...{ rules: gameRules, seat, controls, seed: () => 7, begin },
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
  const state = () => view!.game!.getFrame().current
  const yard = () => state().yard!
  return {
    state,
    yard,
    frame: () => view!.game!.getFrame(),
    isThere: () => Boolean(view?.game),
    own: () => yard().fighters[PLAYERS[seat]],
    do: (next: FightingInput) => (input = next),
  }
}

export const openBoth = async (
  begin: (players: readonly string[]) => WholeState,
) => {
  const one = openWindow(1, begin)
  await pass(100)
  net.network.delayMs = DELAY
  const two = openWindow(2, begin)
  while (!two.isThere()) await pass(10)
  await pass(1000)
  return { one, two }
}
