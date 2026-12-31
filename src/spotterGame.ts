import { createPeerTransport } from "@/src/shared/net/peers"
import { createCode, readCode } from "@/src/shared/net/rooms"
import { createWindowTransport } from "@/src/shared/net/windows"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createGate } from "@/src/shared/session/gate"
import { createKeyboard } from "@/src/shared/session/keyboard"
import { createLocalGame, type Game } from "@/src/shared/session/localGame"
import { createMouse } from "@/src/shared/session/mouse"
import {
  PLAYERS,
  startSeat,
  type Seat,
  type SeatView,
} from "@/src/shared/session/seat"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import type { StreetState } from "@/src/outside/town/sim/state"
import { TILE } from "@/src/outside/town/sim/place"
import { NO_INPUT } from "@/src/shared/sim/input"
import { showYard } from "@/src/outside/town/ui/showYard"
import { LOOKS } from "./game/render/looks"
import { makeFeltPlayers } from "./game/render/refuge/felt"
import { hasTorch, hearthsAt } from "./game/render/refuge/folk"
import { folkFor } from "./game/render/spotter/folk"
import { createSpotterExtra } from "./game/render/spotter/extra"
import { createRefugeControls } from "./game/session/refuge/refugeControls"
import { createRoles } from "./game/session/spotter/roles"
import { createThrowing } from "./game/session/spotter/throwing"
import { createPause } from "./game/session/spotter/pause"
import { createPilot, droneBetween } from "./game/session/spotter/pilot"
import { spotterRules } from "./game/session/spotter/rules"
import { createHelper, withHelper } from "./game/sim/spotter/helper/helper"
import { BEGINS } from "./game/sim/refuge/numbers"
import { talkOf } from "./game/sim/refuge/talk"
import { zoomAt } from "./game/sim/spotter/drone"
import { asOne, isFlying } from "./game/sim/spotter/seats"
import type { SpotterState } from "./game/sim/spotter/state"
import { nowOf } from "./game/sim/weather"
import { mountSpotter } from "./game/ui/spotter"
import { createSounds } from "./game/ui/spotter/sounds"
import { TRIP } from "./game/ui/spotter/trip"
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
/** With a dead line the picture stands still for so long, in milliseconds, before the page says so. */
const PATIENCE = 5000
/** The game that is drawn is always this one. */
const asRound = (state: StreetState) => state as SpotterState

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

/** Another page than this one, such as the inn. Without anything asked for it is the first one. */
const linkTo = (search: string) => {
  const link = new URL(window.location.href)
  link.search = search
  return link.href
}

/** Here the players look like those they live with, unlike at the inn. */
const FELT_LOOKS = { ...LOOKS, managers: makeFeltPlayers }

/**
 * What the page opens by itself, or with `?event=spotter`: two live in the diner. One of them goes out and is hunted, and the other sees
 * it from a drone that they fly from a desk in there. Seat 1 runs the rules, and seat 2 is another window or another
 * computer. With `&room=` they find each other over the network. With `&helper=1` one plays alone, and a helper does
 * the other job. Returns what ends it.
 */
export const startSpotter = (reload: () => void, isTest: boolean) => {
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const screen = mountSpotter(root)
  const asked = new URLSearchParams(window.location.search)
  const isAlone = asked.has("helper")
  const seat: Seat | null = isAlone
    ? 1
    : asked.get("seat") === "1"
      ? 1
      : asked.get("seat") === "2"
        ? 2
        : null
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
        alone: linkWith({ helper: "1" }),
        here: linkWith({ seat: "1" }),
        walk: linkWith({ seat: "1", room }),
        inn: linkTo("?new"),
      },
    })
    return end
  }

  const code = readCode(asked.get("room") ?? "")
  const gamepad = createGamepad()
  const base = createControls([createKeyboard(), createMouse(), gamepad])
  const fight = createStreetControls(base)
  const isHost = seat === 1
  const me = PLAYERS[seat]
  const pause = createPause()
  const pilot = createPilot(base, gamepad, window, pause.isOn)
  const helper = isAlone ? createHelper(PLAYERS[2]) : null
  /** The game as it is now, once there is one. */
  let round: SpotterState | null = null
  const answers = createRefugeControls({
    ...{ fight, presses: base },
    talk: () => round && talkOf(asOne(round, me).refuge),
    isTold: () => round?.refuge.phase === "morning",
  })
  const { takeInput, live, release } = answers
  const walks = { ...fight, takeInput, live, release }
  const flies = () => round !== null && isFlying(round, me)
  const throwing = createThrowing(walks)
  const gate = createGate(createRoles(throwing, pilot, flies))

  /** Has a helper who walks go to where the drone is, or home. */
  const send = (to: "here" | "home") => {
    if (!helper || !round || !flies()) return
    const { x, y } = round.hunt.drone
    helper.send(to === "home" ? to : { x, y }, round)
  }
  const onKey = ({ code, repeat }: KeyboardEvent) => {
    if (repeat) return
    if (code === "KeyQ") send("here")
    if (code === "KeyH") send("home")
  }
  if (helper) window.addEventListener("keydown", onKey)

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
    /** The step before that. */
    let before = current
    round = current
    const sounds = createSounds()
    let shown: ReturnType<typeof showYard> = null
    const look = FELT_LOOKS.managers()[seat - 1]
    const unwatch = game.watch((next) => {
      before = current
      current = round = next
      pause.follow(next)
      // Whoever flies has no cross to aim with.
      shown?.setShown(!flies())
      const ear = next.yard.fighters[me] ?? next.hunt.drone
      sounds.follow(next, ear, next.refuge.phase === "out" && !flies())
    })
    shown = showYard({
      ...{ looks: FELT_LOOKS, game, playerId: me },
      ...{ fight: walks, controls: base, container: stage, locale: "en" },
      ...{ minuteOf, nowOf, forStreet: Object.values(PLAYERS) },
      ...{ extra: createSpotterExtra(me) },
      hasTorch: (state) =>
        hasTorch(asRound(state).refuge) && !isFlying(asRound(state), me),
      folkOf: (state) => folkFor(asRound(state), me, look),
      hearths: (state) => hearthsAt(asRound(state)),
      isCalm: (state) => asRound(state).refuge.phase !== "out",
      postcardOf: (state, alpha) => {
        if (!isFlying(asRound(state), me)) return null
        const { drone } = asRound(state).hunt
        // For a guest it is between two steps already: see droneForesight.ts.
        const { x, y, up } = isHost
          ? droneBetween(before.hunt.drone, drone, alpha)
          : drone
        return {
          middle: { x: x / TILE, z: y / TILE },
          ...{ zoom: zoomAt(up), isCamera: true as const },
        }
      },
    })
    if (isTest) window.__spotterTestApi = { getState: () => current }
    if (!shown)
      return screen.show({ kind: "note", note: "undrawn", first: linkTo("") })
    shown.setShown(!flies())
    screen.show({
      kind: "playing",
      playing: {
        yard: {
          ...shown.playing,
          ...{ isHomeUnmarked: true, trip: TRIP },
          menu: {
            ...{ role: isHost ? "host" : "guest", onLeave: reload },
            onOpen: gate.shut,
          },
        },
        ...{ now: () => current, watch: game.watch, again: reload },
        ...{
          setOff: pilot.ring,
          isHeld: pause.isOn,
          say: pilot.say,
          controls: answers,
        },
        ...(helper && { helper: { says: helper.says, send } }),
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
  const seed = () => Math.floor(Math.random() * 2 ** 32)
  /** Alone it is all in this window, and the helper is a player like any other. */
  const playAlone = (other: NonNullable<typeof helper>) => {
    const game = createLocalGame<SpotterState>({
      rules: {
        ...rules,
        tick: (state, inputs) =>
          withHelper(rules.tick(state, inputs), other.id),
      },
      seed: seed(),
      players: {
        [me]: gate.game,
        [other.id]: {
          ...{ update() {}, release() {} },
          takeInput: () => (round ? other.input(round) : NO_INPUT),
        },
      },
    })
    play(game)
    return () => {}
  }
  /** Says why there is no game, in place of it. */
  const tell = (status: SeatView["status"]) => {
    stop()
    screen.show({
      ...{ kind: "note", first: linkTo("") },
      note:
        status === "playing" || (status === "waiting" && !isHost)
          ? "knocking"
          : status,
      ...(isHost &&
        status === "waiting" && {
          link: linkWith({ seat: "2" }),
          alone: linkWith({ helper: "1" }),
        }),
    })
  }
  /** Runs out if the line stays dead. */
  let patience: ReturnType<typeof setTimeout> | undefined
  const joinSeat = () => {
    const leaveSeat = startSeat({
      ...{ rules, seat, controls: gate.game },
      seed,
      openTransport: () =>
        code ? createPeerTransport({ code }) : createWindowTransport(),
      onChange({ status, game }) {
        clearTimeout(patience)
        if (game && status === "playing") return play(game)
        // It mostly comes back in a moment, and to build all of it anew takes longer.
        if (status === "lost" && shownGame)
          patience = setTimeout(() => tell(status), PATIENCE)
        else tell(status)
      },
    })
    return () => {
      clearTimeout(patience)
      leaveSeat()
    }
  }
  const leave = helper ? playAlone(helper) : joinSeat()
  return () => {
    window.removeEventListener("keydown", onKey)
    leave()
    stop()
    pilot.dispose()
    throwing.dispose()
    answers.dispose()
    fight.dispose()
    base.dispose()
    end()
  }
}
