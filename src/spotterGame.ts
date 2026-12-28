import { createPeerTransport } from "@/src/shared/net/peers"
import { createCode, readCode } from "@/src/shared/net/rooms"
import { createWindowTransport } from "@/src/shared/net/windows"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createGate } from "@/src/shared/session/gate"
import { createKeyboard } from "@/src/shared/session/keyboard"
import type { Game } from "@/src/shared/session/localGame"
import { createMouse } from "@/src/shared/session/mouse"
import { PLAYERS, startSeat, type Seat } from "@/src/shared/session/seat"
import { NO_INPUT } from "@/src/shared/sim/input"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import { TILE } from "@/src/outside/town/sim/place"
import type { StreetState } from "@/src/outside/town/sim/state"
import { showYard } from "@/src/outside/town/ui/showYard"
import { LOOKS } from "./game/render/looks"
import { createSpotterExtra } from "./game/render/spotter/extra"
import { spotterRules } from "./game/session/spotter/rules"
import { CAMERAS } from "./game/sim/spotter/cameras"
import type { SpotterState } from "./game/sim/spotter/state"
import { nowOf } from "./game/sim/weather"
import { mountSpotter } from "./game/ui/spotter"
import { createControls } from "./session/controls"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __spotterTestApi?: { getState: () => SpotterState }
  }
}

/** An hour before midnight, all the time */
const LATE = 23 * 60
const WALKER = PLAYERS[1]

/** This page with something else asked for. */
const linkWith = (changes: Readonly<Record<string, string>>) => {
  const link = new URL(window.location.href)
  for (const [key, value] of Object.entries(changes))
    link.searchParams.set(key, value)
  return link.href
}

/**
 * `?event=spotter`: one walks through the town and is hunted, and the other one, in another
 * window or at another computer, sees it through cameras. Seat 1 walks and runs the rules, and
 * seat 2 watches. With `&room=` they find each other over the network. Returns what ends it.
 */
export const startSpotter = (reload: () => void, isTest: boolean) => {
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const screen = mountSpotter(root)
  const asked = new URLSearchParams(window.location.search)
  const seat: Seat | null =
    asked.get("seat") === "1" ? 1 : asked.get("seat") === "2" ? 2 : null
  const end = () => {
    screen.unmount()
    root.remove()
    stage.remove()
  }
  if (!seat) {
    const room = createCode()
    screen.show({
      kind: "start",
      links: {
        here: linkWith({ seat: "1" }),
        walk: linkWith({ seat: "1", room }),
        watch: linkWith({ seat: "2", room }),
      },
    })
    return end
  }

  const code = readCode(asked.get("room") ?? "")
  const base = createControls([
    createKeyboard(),
    createMouse(),
    createGamepad(),
  ])
  const fight = createStreetControls(base)
  const isWalker = seat === 1
  let camera = CAMERAS[0]
  let choice: string | null = null
  const watching = {
    ...{ update() {}, release() {} },
    takeInput() {
      const input = { ...NO_INPUT, choice }
      choice = null
      return input
    },
  }
  const gate = createGate(isWalker ? fight : watching)

  let ends: (() => void) | null = null
  let shownGame: Game<SpotterState> | null = null
  const stop = () => {
    ends?.()
    ends = shownGame = null
  }
  const play = (game: Game<SpotterState>) => {
    if (game === shownGame) return
    stop()
    shownGame = game
    let current = game.getFrame().current
    const unwatch = game.watch((next) => void (current = next))
    const shown = showYard({
      ...{ looks: LOOKS, game, playerId: PLAYERS[seat] },
      ...{ fight, controls: base, container: stage, locale: "en" },
      ...{ minuteOf: () => LATE, nowOf, forStreet: [WALKER] },
      ...{ extra: createSpotterExtra, hasTorch: () => isWalker },
      ...(!isWalker && {
        postcardOf: (_: StreetState) => ({
          middle: { x: camera.at.x / TILE, z: camera.at.y / TILE },
          ...{ zoom: camera.zoom, isCamera: true as const },
        }),
      }),
    })
    if (isTest) window.__spotterTestApi = { getState: () => current }
    if (!shown) return screen.show({ kind: "note", text: "This needs WebGL." })
    if (isWalker) shown.setShown(true)
    screen.show({
      kind: "playing",
      playing: {
        yard: {
          ...shown.playing,
          menu: {
            ...{ role: isWalker ? "host" : "guest", onLeave: reload },
            onOpen: gate.shut,
          },
        },
        ...{ now: () => current, watch: game.watch, again: reload },
        ...(!isWalker && {
          desk: {
            look: (next) => void (camera = next),
            ring: (id) => void (choice = `ring:${id}`),
          },
        }),
      },
    })
    game.start()
    ends = () => {
      unwatch()
      game.stop()
      shown.dispose()
      delete window.__spotterTestApi
    }
  }

  const leave = startSeat({
    ...{ rules: spotterRules, seat, controls: gate.game },
    seed: () => Math.floor(Math.random() * 2 ** 32),
    openTransport: () =>
      code ? createPeerTransport({ code }) : createWindowTransport(),
    onChange({ status, game }) {
      if (game && status === "playing") return play(game)
      stop()
      const texts = {
        ...{ playing: "", lost: "The line is dead." },
        taken: "Somebody sits here already, in another window.",
        otherVersion: "The other one has another version. Reload both.",
        waiting: isWalker
          ? "Nobody is watching yet. Send them this:"
          : "Nobody is out there yet.",
      }
      screen.show({
        ...{ kind: "note", text: texts[status] },
        ...(isWalker &&
          status === "waiting" && { link: linkWith({ seat: "2" }) }),
      })
    },
  })
  return () => {
    leave()
    stop()
    fight.dispose()
    base.dispose()
    end()
  }
}
