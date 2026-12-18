import { createGameView } from "./render/gameView"
import { createControls } from "./session/controls"
import { createGamepad } from "./session/gamepad"
import { createKeyboard } from "./session/keyboard"
import { createLocalGame } from "./session/localGame"
import { createEars } from "./session/sounds"
import { innWorld } from "./sim/rooms"
import type { GameState } from "./sim/state"
import { mountUi } from "./ui"
import { createPictures } from "./ui/pictures"
import { createSounds } from "./ui/sounds"
import { localeOf } from "./ui/words"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __newGameTestApi?: { getState: () => GameState }
  }
}

const searchParams = () => new URLSearchParams(window.location.search)

const isBrowserTest = () =>
  import.meta.env.MODE !== "production" && searchParams().has("e2e")

/**
 * Starts a game for one player, unless it can't be drawn. Returns a function
 * that ends it.
 */
export const startGame = () => {
  const playerId = "p1"
  const controls = createControls([createKeyboard(), createGamepad()])
  const game = createLocalGame({
    seed: Math.floor(Math.random() * 2 ** 32),
    players: { [playerId]: controls },
  })
  const pictures = createPictures()
  const view = createGameView({
    world: innWorld,
    playerId,
    getFrame: game.getFrame,
    container: document.body,
    onDraw: pictures.show,
  })

  const root = document.createElement("div")
  document.body.append(root)
  const unmountUi = mountUi(root, {
    locale: localeOf(searchParams().get("locale") ?? navigator.language),
    playing: view && { world: innWorld, playerId, pictures, controls },
  })

  if (isBrowserTest()) {
    window.__newGameTestApi = { getState: () => game.getFrame().current }
  }
  // A game that can't be drawn doesn't run, so it loads no sounds either.
  const sounds = view && createSounds()
  if (sounds) {
    game.watch(createEars({ world: innWorld, playerId, play: sounds.play }))
  }
  // Last. Anything that must see the game's first state, like the bell, has to
  // call `game.watch` above, and not in a React effect: that may run later.
  if (view) game.start()

  return () => {
    game.stop()
    sounds?.dispose()
    view?.dispose()
    controls.dispose()
    unmountUi()
    root.remove()
    delete window.__newGameTestApi
  }
}
