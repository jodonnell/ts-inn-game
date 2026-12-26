import type { Connection } from "@/src/shared/net/connection"
import { changeOf } from "@/src/shared/net/changes"
import {
  createStateReader,
  inputIn,
  type ChangeMessage,
  type InputMessage,
  type StateMessage,
} from "@/src/shared/net/messages"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { InputSource } from "./devices"
import type { Rules } from "./rules"
import type { AnyState } from "@/src/shared/sim/state"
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
 * as they would only come later and later. What is new in a step takes some 200
 * bytes. A whole state, as the first one is, takes more than all of this.
 */
const MOST_WAITING_BYTES = 2048

/**
 * How long a player whose link was lost has their place, and the key they carry,
 * for them alone. It takes them a moment to reload the page and press Join.
 */
export const KEPT_MS = 60_000

/** Warns once. Else a mistake in the checks would leave no trace. */
const createRefusal = () => {
  let isSaid = false
  return () => {
    if (!isSaid) console.warn("Something the other window sent was refused.")
    isSaid = true
  }
}

type HostGameOptions<State> = LoopTime &
  Readonly<{
    rules: Rules<State>
    seed: number
    /** It starts with the opening scene, and not at once with play. */
    scene?: boolean
    /**
     * A saved game to go on with, instead of a new one. Until somebody is let in,
     * player 2 is as one whose link was lost.
     */
    from?: State
    controls: InputSource
  }>

/** A game that this window runs for both. */
export const createHostGame = <State extends AnyState>({
  rules,
  seed,
  scene,
  from,
  controls,
  ...time
}: HostGameOptions<State>) => {
  const { now = () => performance.now() } = time
  const inputs = createInputQueue(rules.input)
  /** When they are away for good, if nobody comes for player 2 until then. */
  let keptUntil: number | null = from ? now() + KEPT_MS : null
  const takeInput: InputSource["takeInput"] = (told) => {
    if (keptUntil === null) return inputs.takeInput(told)
    return { ...NO_INPUT, away: now() < keptUntil ? "briefly" : "forGood" }
  }
  /** The link to whoever plays as player 2. */
  let friend: Connection | null = null
  const game: Game<State> = {
    ...createLocalGame({
      ...{ rules, seed, scene, from, keepsGoing: true },
      players: {
        [PLAYERS[1]]: controls,
        [PLAYERS[2]]: { ...inputs, takeInput },
      },
      ...time,
    }),
    stillHere: () => friend?.stillHere(),
  }
  return {
    game,
    /**
     * Has whoever is at the other end of a link play as player 2, until it
     * closes. Player 2 is away then, until the next. One at a time. Returns what
     * takes their messages.
     */
    admit(connection: Connection) {
      keptUntil = null
      friend = connection
      // It gets the first state here, before the game starts, or any later one.
      let last: State | null = null
      const unwatch = game.watch((state) => {
        // The next one that is sent has what was new in this one too.
        if (last && connection.waiting() > MOST_WAITING_BYTES) return
        const used = inputs.used()
        connection.send(
          last
            ? ({
                ...{ kind: "change", change: changeOf(last, state), used },
              } satisfies ChangeMessage)
            : ({ kind: "state", state, used } satisfies StateMessage),
        )
        last = state
      })
      connection.onClose((reason) => {
        keptUntil = now() + (reason === "gone" ? KEPT_MS : 0)
        friend = null
        unwatch()
        inputs.release()
      })
      const refuse = createRefusal()
      let lastNumber = 0
      return (message: unknown) => {
        const sent = inputIn(message, rules)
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
export type HostGame<State extends AnyState = AnyState> = ReturnType<
  typeof createHostGame<State>
>

type FollowOptions<State> = LoopTime &
  Readonly<{
    rules: Rules<State>
    controls: InputSource
    /**
     * Called with the game once its first state has come, and each time that the
     * states stop coming, when it is lost, or come again.
     */
    onPlay: (game: GuestGame<State>, isLost: boolean) => void
  }>

/**
 * Shows the game that the window at the other end of a link runs, and plays in
 * it. Returns what takes the messages of that window.
 */
export const followHost = <State extends AnyState>(
  connection: Connection,
  { rules, controls, onPlay, ...time }: FollowOptions<State>,
) => {
  const refuse = createRefusal()
  const read = createStateReader(rules)
  // Their ids are unique, so these are the two of them.
  const isOurs = ({ players }: State) =>
    players.length === 2 &&
    Object.values(PLAYERS).every((each) =>
      players.some(({ id }) => id === each),
    )
  let game: GuestGame<State> | null = null

  return (message: unknown) => {
    const answer = read(message)
    if (!answer || !isOurs(answer.state)) return refuse()
    if (game) return game.receive(answer)
    const joined: GuestGame<State> = createGuestGame({
      ...{ rules, first: answer, playerId: PLAYERS[2], controls },
      send: (sent) =>
        connection.send({ kind: "input", ...sent } satisfies InputMessage),
      onLost: (isLost) => onPlay(joined, isLost),
      stillHere: connection.stillHere,
      ...time,
    })
    game = joined
    onPlay(joined, false)
  }
}
