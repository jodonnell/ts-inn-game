import { Howler } from "howler"
import type { Broker } from "./net/broker"
import { createPeerTransport } from "./net/peers"
import { createWindowTransport } from "./net/windows"
import { createGameView } from "./render/gameView"
import type { DoorCards } from "./render/innScene"
import { createControls, type Controls } from "./session/controls"
import { createGate, type Gate } from "./session/gate"
import { createGamepad } from "./session/gamepad"
import { createKeyboard } from "./session/keyboard"
import type { Game } from "./session/localGame"
import { createMemory, type Memory, type MusicSetting } from "./session/memory"
import { createMenu } from "./session/menu"
import { createMouse } from "./session/mouse"
import type { FriendNews } from "./session/room"
import { PLAYERS, startSeat, type Seat } from "./session/seat"
import { recordAt } from "./session/records"
import { createEars } from "./session/sounds"
import { createZoom } from "./session/zoom"
import { CONFIG } from "./sim/config"
import { frenzyOf } from "./sim/frenzy"
import { leavingOf, SNORE_SECONDS } from "./sim/morningAfter"
import { innWorld } from "./sim/rooms"
import type { GameState } from "./sim/state"
import { mountUi } from "./ui"
import type { Notice } from "./ui/App"
import type { GameMenuOptions } from "./ui/GameMenu"
import { createJukebox } from "./ui/jukebox"
import { createMorningMood, preloadMorningMood } from "./ui/morningMood"
import { createMusic, preloadMusic } from "./ui/music"
import { createPictures } from "./ui/pictures"
import { createSounds } from "./ui/sounds"
import { createWords, localeOf } from "./ui/words"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __newGameTestApi?: { getState: () => GameState; watch: Game["watch"] }
    /** What introduces two pages of a test, instead of a service outside. */
    __newGameTestBroker?: Broker
  }
}

const searchParams = () => new URLSearchParams(window.location.search)

const isBrowserTest = () =>
  import.meta.env.MODE !== "production" && searchParams().has("e2e")

/** It is missing outside browser tests, for the usual one. */
const testBroker = () =>
  isBrowserTest() ? window.__newGameTestBroker : undefined

/** Vite puts the time in as it builds, see vite.config.ts. */
const timeOfBuild = () => {
  const time: unknown = import.meta.env.VITE_BUILT_AT
  return typeof time === "string" ? new Date(time) : null
}

/** The seat asked for, or null to play alone. */
const seatOf = (text: string | null): Seat | null =>
  text === "1" ? 1 : text === "2" ? 2 : null

/** Window 1 runs the rules for both. */
const roleOf = (seat: Seat) => (seat === 1 ? "host" : "guest")

/** As shares of its usual loudness */
const MUSIC_VOLUMES = {
  ...{ on: 1, quiet: 0.4, off: 0 },
} as const satisfies Record<MusicSetting, number>

const newSeed = () => Math.floor(Math.random() * 2 ** 32)

/** Draws a game, lets it be heard, and starts it, unless it can't be drawn. */
const showGame = (
  game: Game,
  playerId: string,
  controls: Controls,
  gate: Gate,
  container: HTMLElement,
  doorCards: DoorCards,
  memory: Memory,
) => {
  const pictures = createPictures()
  const zoom = createZoom(controls)
  const view = createGameView({
    world: innWorld,
    playerId,
    getFrame: game.getFrame,
    getZoom: zoom.level,
    ...{ container, doorCards },
    onDraw: pictures.show,
  })
  if (isBrowserTest()) {
    window.__newGameTestApi = {
      getState: () => game.getFrame().current,
      watch: game.watch,
    }
  }
  /** Nobody else waits for a game alone, so it stands still for the menu. */
  const isAlone = game.getFrame().current.players.length === 1
  let hasEnded = false
  const onOpen = (isOpen: boolean) => {
    gate.shut(isOpen)
    if (!isAlone || hasEnded) return
    if (!isOpen) return game.start()
    game.stop()
    quiet()
  }
  // A game that can't be drawn doesn't run, so it loads no sounds either.
  const sounds = view && createSounds()
  // After the sounds, as Howler only then has the context it stays with. It has
  // none in a browser without Web Audio.
  const context = sounds && (Howler.ctx as AudioContext | null)
  const music = context && createMusic({ context })
  const mood = context && createMorningMood({ context })
  const jukebox = context && createJukebox({ context })
  const setVolume = (setting: MusicSetting) => {
    music?.setVolume(MUSIC_VOLUMES[setting])
    mood?.setVolume(MUSIC_VOLUMES[setting])
    jukebox?.setVolume(MUSIC_VOLUMES[setting])
  }
  setVolume(memory.music())
  game.watch((state) => {
    music?.follow(frenzyOf(innWorld, state))
    mood?.follow(leavingOf(innWorld, state, CONFIG))
    jukebox?.follow(recordAt(state))
  })
  if (sounds) {
    // After the music, which has snores of its own, and none is to run on into it.
    const isMusicSnoring = () => mood?.isHeardWithin(SNORE_SECONDS) ?? false
    game.watch(
      createEars({ world: innWorld, playerId, isMusicSnoring, ...sounds }),
    )
  }
  /** For a game that stands still. Its next state has the rain and the phone back. */
  const quiet = () => {
    sounds?.quiet()
    music?.pause()
    mood?.pause()
    jukebox?.pause()
  }
  // Last. Anything that must see the game's first state, like the bell, has to
  // call `game.watch` above, and not in a React effect: that may run later.
  if (view) game.start()

  return {
    game,
    /** What the UI goes by, or null if the game can't be drawn. */
    playing: view && {
      ...{ world: innWorld, playerId, pictures, controls },
      ...{ play: sounds?.play, cut: sounds?.cut },
    },
    /** For the menu over it. */
    onOpen,
    music: music
      ? {
          setting: memory.music,
          set(setting: MusicSetting) {
            memory.keepMusic(setting)
            setVolume(setting)
          },
        }
      : undefined,
    quiet,
    end() {
      hasEnded = true
      game.stop()
      sounds?.dispose()
      music?.dispose()
      mood?.dispose()
      jukebox?.dispose()
      view?.dispose()
      zoom.dispose()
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
  const controls = createControls([
    createKeyboard(),
    createMouse(),
    createGamepad(),
  ])
  const gate = createGate(controls)
  const memory = createMemory()
  // For it to be there as play begins. Without it, a game does without.
  preloadMusic().catch(() => {})
  preloadMorningMood().catch(() => {})
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const locale = localeOf(searchParams().get("locale") ?? navigator.language)
  const words = createWords(locale)
  const doorCards = words.doorCards()
  const ui = mountUi(root, { locale, playing: null, notice: null })
  let shown: ReturnType<typeof showGame> | null = null

  type Shown = Readonly<{
    seat: Seat
    game: Game | null
    notice: Notice | null
    friend?: string | null
    news?: FriendNews | null
    onLeave?: (() => void) | null
    menu: Omit<GameMenuOptions, "onOpen" | "music">
  }>
  /** Shows this game, if there is one, instead of the one before. */
  const show = ({ seat, game, notice, friend, news, onLeave, menu }: Shown) => {
    if (game !== (shown?.game ?? null)) {
      shown?.end()
      shown =
        game &&
        showGame(game, PLAYERS[seat], controls, gate, stage, doorCards, memory)
    }
    if (notice?.kind === "lost") shown?.quiet()
    const playing = shown?.playing
      ? {
          ...{ ...shown.playing, friend, news },
          menu: { ...menu, onOpen: shown.onOpen, music: shown.music },
        }
      : null
    const cannotDraw = shown && !playing
    ui.update({
      ...{ locale, playing, onLeave },
      notice: cannotDraw ? { kind: "needsWebGL" } : notice,
    })
  }

  /** Whether there is a game without a seat, and it is saved. */
  let isSaved = false
  const menu = createMenu({
    ...{ controls: gate.game, seed: newSeed, memory, reload },
    openTransport: (code) =>
      createPeerTransport({ code, broker: testBroker() }),
    onChange(view) {
      isSaved = view.kind === "playing" && view.isSaved
      if (view.kind === "playing") {
        const { friend, isLost, seat } = view
        const isAlone = friend === null
        const role = isAlone ? "alone" : roleOf(seat)
        const onLeave = isAlone ? null : menu.goToMain
        return show({
          ...{ ...view, menu: { role, isSaved, onLeave: menu.goToMain } },
          notice: isLost ? { kind: "lost" } : null,
          onLeave,
        })
      }
      shown?.end()
      shown = null
      const start = { view, menu, controls, builtAt: timeOfBuild() }
      ui.update({ locale, playing: null, notice: null, start })
    },
  })
  /** Plays with another window of this browser. Returns a function that leaves. */
  const playTogether = (seat: Seat) =>
    startSeat({
      seat,
      seed: newSeed,
      scene: true,
      controls: gate.game,
      openTransport: createWindowTransport,
      onChange({ status, game }) {
        const notices: Record<typeof status, Notice | null> = {
          taken: { kind: "taken", seat },
          waiting: { kind: "waiting", seat: seat === 1 ? 2 : 1 },
          otherVersion: { kind: "otherVersion" },
          playing: null,
          lost: { kind: "lost" },
        }
        show({
          ...{ seat, game, notice: notices[status] },
          menu: { role: roleOf(seat), onLeave: null },
        })
      },
    })

  const seat = seatOf(searchParams().get("seat"))
  const leaveSeat = seat && playTogether(seat)
  if (!seat) menu.open()

  /**
   * A page the browser kept, and shows again, has lost its link for good. Its
   * game is an old one too, as another page may have gone on with it since. But
   * a game alone that isn't saved is nowhere else, so it goes on.
   */
  const reloadIfKept = ({ persisted }: PageTransitionEvent) => {
    if (persisted && (seat || menu.isOnline() || isSaved)) reload()
  }
  window.addEventListener("pageshow", reloadIfKept)

  return () => {
    window.removeEventListener("pageshow", reloadIfKept)
    leaveSeat?.()
    menu.dispose()
    shown?.end()
    controls.dispose()
    ui.unmount()
    root.remove()
    stage.remove()
  }
}
