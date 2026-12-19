import { createWindowTransport } from "./net/windows"
import { createGameView } from "./render/gameView"
import { createControls, type Controls } from "./session/controls"
import { createGamepad } from "./session/gamepad"
import { createKeyboard } from "./session/keyboard"
import { createLocalGame, type Game } from "./session/localGame"
import { PLAYERS, startSeat, type Seat } from "./session/seat"
import { createEars } from "./session/sounds"
import { innWorld } from "./sim/rooms"
import type { GameState } from "./sim/state"
import { mountUi } from "./ui"
import type { Notice } from "./ui/App"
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

/** The seat asked for, or null to play alone. */
const seatOf = (text: string | null): Seat | null =>
  text === "1" ? 1 : text === "2" ? 2 : null

const newSeed = () => Math.floor(Math.random() * 2 ** 32)

/** Draws a game, lets it be heard, and starts it, unless it can't be drawn. */
const showGame = (
  game: Game,
  playerId: string,
  controls: Controls,
  container: HTMLElement,
) => {
  const pictures = createPictures()
  const view = createGameView({
    world: innWorld,
    playerId,
    getFrame: game.getFrame,
    container,
    onDraw: pictures.show,
  })
  if (isBrowserTest()) {
    window.__newGameTestApi = { getState: () => game.getFrame().current }
  }
  // A game that can't be drawn doesn't run, so it loads no sounds either.
  const sounds = view && createSounds()
  if (sounds) {
    const { play, hush } = sounds
    game.watch(createEars({ world: innWorld, playerId, play, hush }))
  }
  // Last. Anything that must see the game's first state, like the bell, has to
  // call `game.watch` above, and not in a React effect: that may run later.
  if (view) game.start()

  return {
    game,
    /** What the UI goes by, or null if the game can't be drawn. */
    playing: view && { world: innWorld, playerId, pictures, controls },
    end() {
      game.stop()
      sounds?.dispose()
      view?.dispose()
      delete window.__newGameTestApi
    },
  }
}

/**
 * Shows everybody in every pose, for screenshots. It is loaded only when asked
 * for. Returns a function that ends it.
 */
const showPoses = (page: number) => {
  const stage = document.createElement("div")
  document.body.append(stage)
  let end: (() => void) | undefined = () => {}
  void import("./render/poseLineUp").then((lineUp) => {
    // It may have ended before it began.
    if (end) end = lineUp.showPoses(innWorld, stage, page)?.dispose
  })
  return () => {
    end?.()
    end = undefined
    stage.remove()
  }
}

/** Starts the game in this window. Returns a function that ends it. */
export const startGame = (reload = () => window.location.reload()) => {
  const poses = searchParams().get("poses")
  if (poses !== null) return showPoses(Number(poses) || 1)
  const controls = createControls([createKeyboard(), createGamepad()])
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const locale = localeOf(searchParams().get("locale") ?? navigator.language)
  const ui = mountUi(root, { locale, playing: null, notice: null })
  let shown: ReturnType<typeof showGame> | null = null

  /** Shows this game, if there is one, instead of the one before. */
  const show = (playerId: string, game: Game | null, notice: Notice | null) => {
    if (game !== (shown?.game ?? null)) {
      shown?.end()
      shown = game && showGame(game, playerId, controls, stage)
    }
    const playing = shown?.playing ?? null
    const cannotDraw = shown && !playing
    ui.update({
      locale,
      playing,
      notice: cannotDraw ? { kind: "needsWebGL" } : notice,
    })
  }

  const playAlone = () => {
    // It may be pressed twice before the button is gone.
    if (shown) return
    const players = { p1: controls }
    const game = createLocalGame({ seed: newSeed(), scene: true, players })
    show("p1", game, null)
  }
  /** Asks to play first, as browsers let no sound be heard before a press. */
  const showStart = () => {
    const start = { controls, onPlay: playAlone }
    ui.update({ locale, playing: null, notice: null, start })
  }
  /** Plays with another window of this browser. Returns a function that leaves. */
  const playTogether = (seat: Seat) =>
    startSeat({
      seat,
      seed: newSeed,
      scene: true,
      controls,
      openTransport: createWindowTransport,
      onChange({ status, game }) {
        const notices: Record<typeof status, Notice | null> = {
          taken: { kind: "taken", seat },
          waiting: { kind: "waiting", seat: seat === 1 ? 2 : 1 },
          otherVersion: { kind: "otherVersion" },
          playing: null,
          lost: { kind: "lost" },
        }
        show(PLAYERS[seat], game, notices[status])
      },
    })

  /** A page the browser kept, and shows again, has lost its link for good. */
  const reloadIfKept = ({ persisted }: PageTransitionEvent) => {
    if (persisted) reload()
  }

  const seat = seatOf(searchParams().get("seat"))
  if (seat) window.addEventListener("pageshow", reloadIfKept)
  const leave = seat ? playTogether(seat) : showStart()

  return () => {
    window.removeEventListener("pageshow", reloadIfKept)
    leave?.()
    shown?.end()
    controls.dispose()
    ui.unmount()
    root.remove()
    stage.remove()
  }
}
