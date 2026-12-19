import type { Connection } from "@/src/net/connection"
import {
  inputIn,
  stateIn,
  type InputMessage,
  type StateMessage,
} from "@/src/net/messages"
import type { GameState } from "@/src/sim/state"
import type { InputSource } from "./controls"
import { createGuestGame, type GuestGame } from "./guestGame"
import { createInputQueue } from "./inputQueue"
import { createLocalGame, type Game } from "./localGame"
import type { LoopTime } from "./loop"

/*
 * One game in two windows. The first runs the rules for both, and the second
 * sends its player's input and shows the states it gets. How the two meet is up
 * to seat.ts, in one browser, and room.ts, on two computers.
 */

/** The id of the player in each window. */
export const PLAYERS = { 1: "p1", 2: "p2" } as const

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

type HostGameOptions = LoopTime &
  Readonly<{
    seed: number
    /** It starts with the opening scene, and not at once with play. */
    scene?: boolean
    controls: InputSource
  }>

/** A game that this window runs for both. */
export const createHostGame = ({
  seed,
  scene,
  controls,
  ...time
}: HostGameOptions) => {
  const inputs = createInputQueue()
  const game = createLocalGame({
    ...{ seed, scene, keepsGoing: true },
    players: { [PLAYERS[1]]: controls, [PLAYERS[2]]: inputs },
    ...time,
  })
  return {
    game,
    /**
     * Has whoever is at the other end of a link play as player 2, until it
     * closes. One at a time. Returns what takes their messages.
     */
    admit(connection: Connection) {
      // It gets the first state here, before the game starts, or any later one.
      let isFirst = true
      const unwatch = game.watch((state) => {
        // Each has everything in it, so the next that is sent makes up for it.
        if (!isFirst && connection.waiting() > MOST_WAITING_BYTES) return
        isFirst = false
        connection.send({
          ...{ kind: "state", state, used: inputs.used() },
        } satisfies StateMessage)
      })
      connection.onClose(() => {
        unwatch()
        inputs.release()
      })
      const refuse = createRefusal()
      let lastNumber = 0
      return (message: unknown) => {
        const sent = inputIn(message)
        if (!sent) return refuse()
        if (sent.number <= lastNumber) return
        lastNumber = sent.number
        inputs.add(sent.input, sent.number)
        // Some systems let the timers of a hidden window wait for up to a quarter
        // of a second. What comes from outside is on time, so it runs what is due.
        game.getFrame()
      }
    },
  }
}
export type HostGame = ReturnType<typeof createHostGame>

type FollowOptions = LoopTime &
  Readonly<{
    controls: InputSource
    /**
     * Called with the game once its first state has come, and each time that the
     * states stop coming, when it is lost, or come again.
     */
    onPlay: (game: Game, isLost: boolean) => void
  }>

/**
 * Shows the game that the window at the other end of a link runs, and plays in
 * it. Returns what takes the messages of that window.
 */
export const followHost = (
  connection: Connection,
  { controls, onPlay, ...time }: FollowOptions,
) => {
  const refuse = createRefusal()
  const isPlayedHere = ({ players }: GameState) =>
    players.some(({ id }) => id === PLAYERS[2])
  let game: GuestGame | null = null

  return (message: unknown) => {
    const answer = stateIn(message)
    if (!answer || !isPlayedHere(answer.state)) return refuse()
    if (game) return game.receive(answer)
    const joined = createGuestGame({
      ...{ first: answer, playerId: PLAYERS[2], controls },
      send: (sent) =>
        connection.send({ kind: "input", ...sent } satisfies InputMessage),
      onLost: (isLost) => onPlay(joined, isLost),
      ...time,
    })
    game = joined
    onPlay(joined, false)
  }
}
