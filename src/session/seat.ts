import type { Connection, Transport } from "@/src/net/connection"
import {
  inputIn,
  stateIn,
  type InputMessage,
  type StateMessage,
} from "@/src/net/messages"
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
   * - playing
   * - lost: nothing has come from the window that runs the rules for a while
   */
  status: "taken" | "waiting" | "playing" | "lost"
  /** Whoever shows it starts and stops it. It is there while playing or lost. */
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

/** Runs the rules, from when the other window first comes. */
const host = (
  transport: Transport,
  { seed, scene, controls, onChange, ...time }: Playing,
) => {
  const inputs = createInputQueue()
  let game: Game | null = null
  let guest: Connection | null = null

  transport.listen((connection) => {
    // The one before crashed without a goodbye, or is a second window 2, in a
    // browser without locks: see `claimSeat`.
    guest?.close("replaced")
    guest = connection
    const isNew = game === null
    game ??= createLocalGame({
      seed: seed(),
      scene,
      players: { [PLAYERS[1]]: controls, [PLAYERS[2]]: inputs },
      ...time,
    })
    connection.onMessage((message) => {
      const input = inputIn(message)
      if (input) inputs.add(input)
    })
    // It gets the first state here, before the game starts, or any later one.
    const unwatch = game.watch((state) => {
      connection.send({ kind: "state", state } satisfies StateMessage)
    })
    connection.onClose(() => {
      unwatch()
      guest = null
      inputs.release()
    })
    if (isNew) onChange({ status: "playing", game })
  })
}

/** Shows each game that the other window runs. */
const join = (
  transport: Transport,
  { controls, onChange, ...time }: Omit<Playing, "seed" | "scene">,
) => {
  transport.connect((connection) => {
    let game: GuestGame | null = null
    connection.onMessage((message) => {
      const state = stateIn(message)
      if (!state) return
      if (game) return game.receive(state)
      const joined = createGuestGame({
        first: state,
        playerId: PLAYERS[2],
        controls,
        send: (input) =>
          connection.send({ kind: "input", input } satisfies InputMessage),
        onLost: (isLost) =>
          onChange({ status: isLost ? "lost" : "playing", game: joined }),
        ...time,
      })
      game = joined
      onChange({ status: "playing", game })
    })
    connection.onClose((reason) => {
      if (reason === "replaced")
        return onChange({ status: "taken", game: null })
      // The next one is another game: nothing of this one goes on.
      if (game) onChange({ status: "waiting", game: null })
    })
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
  const onChange = (view: SeatView) => {
    if (!hasLeft) playing.onChange(view)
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
