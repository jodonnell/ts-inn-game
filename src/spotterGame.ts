import { createPeerTransport } from "@/src/shared/net/peers"
import { createCode, readCode } from "@/src/shared/net/rooms"
import { createWindowTransport } from "@/src/shared/net/windows"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createGate } from "@/src/shared/session/gate"
import { createKeyboard } from "@/src/shared/session/keyboard"
import type { Game } from "@/src/shared/session/localGame"
import { createMouse } from "@/src/shared/session/mouse"
import { PLAYERS, startSeat, type Seat } from "@/src/shared/session/seat"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import type { StreetState } from "@/src/outside/town/sim/state"
import { TILE } from "@/src/outside/town/sim/place"
import { showYard } from "@/src/outside/town/ui/showYard"
import { LOOKS } from "./game/render/looks"
import { folkAt, hasTorch, hearthsAt } from "./game/render/refuge/folk"
import { createSpotterExtra } from "./game/render/spotter/extra"
import { createRefugeControls } from "./game/session/refuge/refugeControls"
import { createPilot } from "./game/session/spotter/pilot"
import { spotterRules } from "./game/session/spotter/rules"
import { BEGINS } from "./game/sim/refuge/numbers"
import { talkOf } from "./game/sim/refuge/talk"
import { zoomAt } from "./game/sim/spotter/drone"
import type { SpotterState } from "./game/sim/spotter/state"
import { nowOf } from "./game/sim/weather"
import { mountSpotter } from "./game/ui/spotter"
import { createSounds } from "./game/ui/spotter/sounds"
import { createControls } from "./session/controls"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __spotterTestApi?: { getState: () => SpotterState }
    /** What a test has it begin as. */
    __spotterTestBegin?: (first: SpotterState) => SpotterState
  }
}

/** An hour before midnight, all the time */
const LATE = 23 * 60
/** The game that is drawn is always this one. */
const asRound = (state: StreetState) => state as SpotterState
const WALKER = PLAYERS[1]

const minuteOf = (state: StreetState) => {
  const { phase } = asRound(state).refuge
  return phase === "out" ? LATE : BEGINS[phase]
}

/** This page with something else asked for. */
const linkWith = (changes: Readonly<Record<string, string>>) => {
  const link = new URL(window.location.href)
  for (const [key, value] of Object.entries(changes))
    link.searchParams.set(key, value)
  return link.href
}

/**
 * `?event=spotter`: one walks through the town and is hunted, and the other one, in another
 * window or at another computer, sees it from a drone that they fly. Seat 1 walks and runs the rules, and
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
  const gamepad = createGamepad()
  const base = createControls([createKeyboard(), createMouse(), gamepad])
  const fight = createStreetControls(base)
  const isWalker = seat === 1
  const pilot = isWalker ? null : createPilot(base, gamepad)
  /** The walker's game as it is now, once there is one. */
  let round: SpotterState | null = null
  const answers = isWalker
    ? createRefugeControls({
        ...{ fight, presses: base },
        talk: () => round && talkOf(round.refuge),
        isTold: () => round?.refuge.phase === "morning",
      })
    : null
  const walks = answers
    ? { ...fight, takeInput: answers.takeInput, live: answers.live }
    : fight
  const gate = createGate(pilot ?? walks)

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
    round = current
    const sounds = createSounds()
    const unwatch = game.watch((next) => {
      current = round = next
      sounds.follow(
        next,
        isWalker ? next.yard.fighters[WALKER] : next.hunt.drone,
      )
    })
    const shown = showYard({
      ...{ looks: LOOKS, game, playerId: PLAYERS[seat] },
      ...{ fight: walks, controls: base, container: stage, locale: "en" },
      ...{ minuteOf, nowOf, forStreet: [WALKER] },
      ...{ extra: createSpotterExtra(isWalker) },
      hasTorch: (state) => isWalker && hasTorch(asRound(state).refuge),
      folkOf: (state) => folkAt(asRound(state)),
      hearths: (state) => hearthsAt(asRound(state)),
      isCalm: (state) => isWalker && asRound(state).refuge.phase !== "out",
      ...(!isWalker && {
        postcardOf: (state) => {
          const { x, y, up } = asRound(state).hunt.drone
          return {
            middle: { x: x / TILE, z: y / TILE },
            ...{ zoom: zoomAt(up), isCamera: true as const },
          }
        },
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
        ...(pilot && { setOff: pilot.ring }),
        ...(answers && { controls: answers }),
      },
    })
    game.start()
    ends = () => {
      unwatch()
      sounds.dispose()
      game.stop()
      shown.dispose()
      delete window.__spotterTestApi
    }
  }

  const { begin } = spotterRules
  const rules: typeof spotterRules = {
    ...spotterRules,
    begin(options) {
      const first = begin(options)
      return (isTest && window.__spotterTestBegin?.(first)) || first
    },
  }
  const leave = startSeat({
    ...{ rules, seat, controls: gate.game },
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
    pilot?.dispose()
    answers?.dispose()
    fight.dispose()
    base.dispose()
    end()
  }
}
