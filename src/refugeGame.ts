import { createGamepad } from "@/src/shared/session/gamepad"
import { createGate } from "@/src/shared/session/gate"
import { createKeyboard } from "@/src/shared/session/keyboard"
import { createLocalGame } from "@/src/shared/session/localGame"
import { createMouse } from "@/src/shared/session/mouse"
import { MINUTES_PER_SECOND } from "@/src/outside/town/sim/hours"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import type { StreetState } from "@/src/outside/town/sim/state"
import { showYard } from "@/src/outside/town/ui/showYard"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { folkAt, hasTorch, hearthsAt } from "./game/render/refuge/folk"
import { createStoresExtra } from "./game/render/refuge/stores"
import { LOOKS } from "./game/render/looks"
import { createRefugeControls } from "./game/session/refuge/refugeControls"
import { beginRefuge } from "./game/sim/refuge/begin"
import { BEGINS, LATEST } from "./game/sim/refuge/numbers"
import type { RefugeState } from "./game/sim/refuge/state"
import { talkOf } from "./game/sim/refuge/talk"
import { tickRefuge } from "./game/sim/refuge/tick"
import { nowOf } from "./game/sim/weather"
import { mountRefuge } from "./game/ui/refuge"
import { createControls } from "./session/controls"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __refugeTestApi?: { getState: () => RefugeState }
    /** What a test has it begin as. */
    __refugeTestBegin?: (first: RefugeState) => RefugeState
  }
}

const ID = "p1"

/** The game that is drawn is always this one: the picture of a town knows only of what is out there. */
const asRefuge = (state: StreetState) => state as RefugeState

const minuteOf = (state: StreetState): number => {
  const { phase, since } = asRefuge(state).refuge
  const seconds = (state.step - since) / STEPS_PER_SECOND
  const now = BEGINS[phase] + seconds * MINUTES_PER_SECOND
  // At home it stays the hour that it is.
  return phase === "out" ? Math.min(LATEST, now) : BEGINS[phase]
}

/**
 * `?event=diner`: a few people hold out in the diner, and one goes out for what they need. It is a
 * small game of its own, beside the inn, for one player, and is never saved. Returns what ends it.
 */
export const startRefuge = (reload: () => void, isTest: boolean) => {
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const base = createControls([
    createKeyboard(),
    createMouse(),
    createGamepad(),
  ])
  const fight = createStreetControls(base)
  const seed = Math.floor(Math.random() * 2 ** 32)
  const begun = beginRefuge({ seed, players: [ID] })
  const first = (isTest && window.__refugeTestBegin?.(begun)) || begun
  /** Asking the game itself would have it go on, also in the middle of a step. */
  let current = first
  const state = () => current
  const refuge = createRefugeControls({
    ...{ fight, presses: base },
    talk: () => talkOf(state().refuge),
    isTold: () => state().refuge.phase === "morning",
  })
  const controls = {
    ...{ ...fight, takeInput: refuge.takeInput, live: refuge.live },
    release: refuge.release,
  }
  const gate = createGate(controls)
  const game = createLocalGame<RefugeState>({
    rules: {
      begin: () => first,
      tick: tickRefuge,
      askedOf: () => null,
    },
    ...{ seed, players: { [ID]: gate.game } },
  })
  const unwatch = game.watch((next) => void (current = next))
  const shown = showYard({
    ...{ looks: LOOKS, game, playerId: ID },
    ...{ fight: controls, controls: base, container: stage, locale: "en" },
    ...{ minuteOf, nowOf, forStreet: [ID] },
    folkOf: (now) => folkAt(asRefuge(now)),
    extra: createStoresExtra,
    hasTorch: (now) => hasTorch(asRefuge(now).refuge),
    hearths: (now) => hearthsAt(asRefuge(now)),
    isCalm: (now) => asRefuge(now).refuge.phase !== "out",
  })
  if (isTest) window.__refugeTestApi = { getState: state }
  if (!shown) {
    root.textContent = "This needs WebGL, which this browser doesn't have."
    return () => {}
  }
  shown.setShown(true)
  const unmount = mountRefuge(root, {
    yard: {
      ...shown.playing,
      menu: {
        ...{ role: "alone", onLeave: reload },
        onOpen(isOpen) {
          gate.shut(isOpen)
          shown.setQuiet(isOpen)
          if (isOpen) game.stop()
          else game.start()
        },
      },
    },
    ...{ controls: refuge, now: state, watch: game.watch, again: reload },
  })
  game.start()
  return () => {
    unmount()
    unwatch()
    game.stop()
    shown.dispose()
    refuge.dispose()
    fight.dispose()
    base.dispose()
    root.remove()
    stage.remove()
    delete window.__refugeTestApi
  }
}
