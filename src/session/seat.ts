import type { Connection, Transport } from "@/src/net/connection"
import { greet } from "@/src/net/hello"
import {
  inputIn,
  stateIn,
  type InputMessage,
  type StateMessage,
} from "@/src/net/messages"
import type { PlayerInput } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { claimSeat, type Seat } from "./claimSeat"
import type { InputSource } from "./controls"
import { createGuestGame, type GuestGame } from "./guestGame"
import { createInputQueue } from "./inputQueue"
import { createLocalGame, type Game } from "./localGame"
import type { LoopTime } from "./loop"

/*
 * Two windows of one browser play together: `?seat=1` runs the rules for both,
 * and `?seat=2` sends its player's input and shows the states it gets.
 */

export type { Seat }

/** The id of the player in each seat. */
export const PLAYERS = { 1: "p1", 2: "p2" } as const

export type SeatView = Readonly<{
  /**
   * - taken: another window has this seat
   * - waiting: the other seat's window isn't there
   * - otherVersion: the other seat's window has another version of the game,
   *   until one of them reloads
   * - playing
   * - lost: nothing has come from the window that runs the rules for a while
   */
  status: "taken" | "waiting" | "otherVersion" | "playing" | "lost"
  /**
   * Whoever shows it starts and stops it. It is there while playing or lost, and
   * can be there when player 2 comes back with another version.
   */
  game: Game | null
}>

type SeatOptions = LoopTime &
  Readonly<{
    seat: Seat
    /** Makes up the seed of a new game. */
    seed: () => number
    /** A new game starts with the opening scene, and not at once with play. */
    scene?: boolean
    controls: InputSource
    openTransport: () => Transport
    claim?: typeof claimSeat
    onChange: (view: SeatView) => void
  }>

type Playing = Omit<SeatOptions, "claim" | "openTransport" | "seat">

/**
 * With more than this still waiting for a slow network, new states aren't sent,
 * as they would only come later and later. A state takes about 500 bytes in a
 * new game, and more than all of this with much mud about.
 */
const MOST_WAITING_BYTES = 2048

/** Warns once. Else a mistake in the checks would leave no trace. */
const createRefusal = () => {
  let isSaid = false
  return () => {
    if (!isSaid) console.warn("Something the other window sent was refused.")
    isSaid = true
  }
}

/** Runs the rules, from when the other window first comes. */
const host = (
  transport: Transport,
  { seed, scene, controls, onChange, ...time }: Playing,
) => {
  const inputs = createInputQueue()
  let game: Game | null = null
  let guest: Connection | null = null
  /** Links to windows of another version. */
  const strangers = new Set<Connection>()

  const tell = () => {
    const isStrange = !guest && strangers.size > 0
    const status = isStrange ? "otherVersion" : game ? "playing" : "waiting"
    onChange({ status, game })
  }

  const play = (connection: Connection) => {
    // The one before crashed without a goodbye, or is a second window 2, in a
    // browser without locks: see `claimSeat`.
    guest?.close("replaced")
    guest = connection
    // One that crashed never says that it has gone.
    strangers.clear()
    game ??= createLocalGame({
      seed: seed(),
      scene,
      keepsGoing: true,
      players: { [PLAYERS[1]]: controls, [PLAYERS[2]]: inputs },
      ...time,
    })
    // It gets the first state here, before the game starts, or any later one.
    let isFirst = true
    const unwatch = game.watch((state) => {
      // Each has everything in it, so the next that is sent makes up for it.
      if (!isFirst && connection.waiting() > MOST_WAITING_BYTES) return
      isFirst = false
      connection.send({ kind: "state", state } satisfies StateMessage)
    })
    connection.onClose(() => {
      unwatch()
      guest = null
      inputs.release()
      tell()
    })
    tell()
  }

  transport.listen((connection) => {
    const refuse = createRefusal()
    let lastNumber = 0
    greet(connection, {
      onAgree: () => play(connection),
      onMismatch() {
        strangers.add(connection)
        connection.onClose(() => {
          strangers.delete(connection)
          tell()
        })
        tell()
      },
      onMessage(message) {
        const sent = inputIn(message)
        if (!sent) return refuse()
        if (sent.number <= lastNumber) return
        lastNumber = sent.number
        inputs.add(sent.input)
        // Some systems let the timers of a hidden window wait for up to a quarter
        // of a second. What comes from outside is on time, so it runs what is due.
        game?.getFrame()
      },
    })
  })
}

/** Shows each game that the other window runs. */
const join = (
  transport: Transport,
  { controls, onChange, ...time }: Omit<Playing, "seed" | "scene">,
) => {
  const isPlayedHere = ({ players }: GameState) =>
    players.some(({ id }) => id === PLAYERS[2])

  transport.connect((connection) => {
    const refuse = createRefusal()
    let game: GuestGame | null = null
    let lastNumber = 0
    const send = (input: PlayerInput) => {
      lastNumber += 1
      connection.send({
        ...{ kind: "input", number: lastNumber, input },
      } satisfies InputMessage)
    }
    greet(connection, {
      // The first state is on its way.
      onAgree() {},
      onMismatch: () => onChange({ status: "otherVersion", game: null }),
      onMessage(message) {
        const state = stateIn(message)
        if (!state || !isPlayedHere(state)) return refuse()
        if (game) return game.receive(state)
        const joined = createGuestGame({
          first: state,
          playerId: PLAYERS[2],
          controls,
          send,
          onLost: (isLost) =>
            onChange({ status: isLost ? "lost" : "playing", game: joined }),
          ...time,
        })
        game = joined
        onChange({ status: "playing", game })
      },
    })
    // The next one is another game: nothing of this one goes on.
    connection.onClose((reason) =>
      onChange({
        status: reason === "replaced" ? "taken" : "waiting",
        game: null,
      }),
    )
  })
}

/**
 * Plays as one of two windows, and tells what to show. Returns a function that
 * leaves, and gives the seat back.
 */
export const startSeat = ({
  seat,
  claim = claimSeat,
  openTransport,
  ...playing
}: SeatOptions): (() => void) => {
  let transport: Transport | null = null
  let giveBack: (() => void) | null = null
  let hasLeft = false
  let last: SeatView | null = null
  const onChange = (view: SeatView) => {
    const isNew = view.status !== last?.status || view.game !== last.game
    if (hasLeft || !isNew) return
    last = view
    playing.onChange(view)
  }

  void claim(seat).then((claimed) => {
    if (hasLeft) return claimed?.()
    if (!claimed) return onChange({ status: "taken", game: null })
    giveBack = claimed
    transport = openTransport()
    onChange({ status: "waiting", game: null })
    const start = seat === 1 ? host : join
    start(transport, { ...playing, onChange })
  })

  return () => {
    hasLeft = true
    transport?.close()
    giveBack?.()
  }
}
