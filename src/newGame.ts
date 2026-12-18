import { createGameView } from "./render/gameView"
import { createControls } from "./session/controls"
import { createGamepad } from "./session/gamepad"
import { createKeyboard } from "./session/keyboard"
import { createLocalGame } from "./session/localGame"
import { innWorld } from "./sim/rooms"
import type { GameState } from "./sim/state"
import { mountUi } from "./ui"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __newGameTestApi?: { getState: () => GameState }
  }
}

const isBrowserTest = () =>
  import.meta.env.MODE !== "production" &&
  new URLSearchParams(window.location.search).has("e2e")

/**
 * Starts a game for one player, unless it can't be drawn. Returns a function
 * that ends it.
 */
export const startGame = () => {
  const controls = createControls([createKeyboard(), createGamepad()])
  const game = createLocalGame({
    seed: Math.floor(Math.random() * 2 ** 32),
    players: { p1: controls },
  })
  const view = createGameView({
    world: innWorld,
    playerId: "p1",
    getFrame: game.getFrame,
    container: document.body,
  })

  const root = document.createElement("div")
  document.body.append(root)
  const unmountUi = mountUi(root, view !== null)

  if (isBrowserTest()) {
    window.__newGameTestApi = { getState: () => game.getFrame().current }
  }
  // Last. Anything that must see the game's first state, like the bell, has to
  // call `game.watch` above, and not in a React effect: that may run later.
  if (view) game.start()

  return () => {
    game.stop()
    view?.dispose()
    controls.dispose()
    unmountUi()
    root.remove()
    delete window.__newGameTestApi
  }
}
