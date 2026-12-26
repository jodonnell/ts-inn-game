import type { Connection, Transport } from "@/src/shared/net/connection"
import { greet } from "@/src/shared/net/hello"
import type { InputSource } from "./devices"
import type { Rules } from "./rules"
import type { AnyState } from "@/src/shared/sim/state"
import { claimSeat, type Seat } from "./claimSeat"
import type { Game } from "./localGame"
import type { LoopTime } from "./loop"
import { createHostGame, followHost, PLAYERS, type HostGame } from "./together"

/*
 * Two windows of one browser play together: `?seat=1` runs the rules for both,
 * and `?seat=2` joins it.
 */

export { PLAYERS, type Seat }

export type SeatView<State = AnyState> = Readonly<{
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
  game: Game<State> | null
}>

type SeatOptions<State> = LoopTime &
  Readonly<{
    rules: Rules<State>
    seat: Seat
    /** Makes up the seed of a new game. */
    seed: () => number
    /** A new game starts with the opening scene, and not at once with play. */
    scene?: boolean
    /** Makes the state that a new game begins in, if not the usual one. */
    begin?: (players: readonly string[]) => State
    controls: InputSource
    openTransport: () => Transport
    claim?: typeof claimSeat
    onChange: (view: SeatView<State>) => void
  }>

type Playing<State> = Omit<
  SeatOptions<State>,
  "claim" | "openTransport" | "seat"
>

/** Runs the rules, from when the other window first comes. */
const host = <State extends AnyState>(
  transport: Transport,
  { rules, seed, scene, begin, controls, onChange, ...time }: Playing<State>,
) => {
  let hosted: HostGame<State> | null = null
  let guest: Connection | null = null
  /** Links to windows of another version. */
  const strangers = new Set<Connection>()

  const tell = () => {
    const isStrange = !guest && strangers.size > 0
    const status = isStrange ? "otherVersion" : hosted ? "playing" : "waiting"
    onChange({ status, game: hosted?.game ?? null })
  }

  const play = (connection: Connection) => {
    // The one before crashed without a goodbye, or is a second window 2, in a
    // browser without locks: see `claimSeat`.
    guest?.close("replaced")
    guest = connection
    // One that crashed never says that it has gone.
    strangers.clear()
    hosted ??= createHostGame({
      ...{ rules, seed: seed(), scene, controls, ...time },
      from: begin?.(Object.values(PLAYERS)),
    })
    const take = hosted.admit(connection)
    connection.onClose(() => {
      guest = null
      tell()
    })
    tell()
    return take
  }

  transport.listen((connection) => {
    let take: (message: unknown) => void = () => {}
    greet(connection, {
      onAgree: () => (take = play(connection)),
      onMismatch() {
        strangers.add(connection)
        connection.onClose(() => {
          strangers.delete(connection)
          tell()
        })
        tell()
      },
      onMessage: (message) => take(message),
    })
  })
}

/** Shows each game that the other window runs. */
const join = <State extends AnyState>(
  transport: Transport,
  {
    rules,
    controls,
    onChange,
    ...time
  }: Omit<Playing<State>, "seed" | "scene" | "begin">,
) =>
  transport.connect((connection) => {
    greet(connection, {
      // The first state is on its way.
      onAgree() {},
      onMismatch: () => onChange({ status: "otherVersion", game: null }),
      onMessage: followHost(connection, {
        ...{ rules, controls },
        onPlay: (game, isLost) =>
          onChange({ status: isLost ? "lost" : "playing", game }),
        ...time,
      }),
    })
    // The next one is another game: nothing of this one goes on.
    connection.onClose((reason) =>
      onChange({
        status: reason === "replaced" ? "taken" : "waiting",
        game: null,
      }),
    )
  })

/**
 * Plays as one of two windows, and tells what to show. Returns a function that
 * leaves, and gives the seat back.
 */
export const startSeat = <State extends AnyState>({
  seat,
  claim = claimSeat,
  openTransport,
  ...playing
}: SeatOptions<State>): (() => void) => {
  let transport: Transport | null = null
  let giveBack: (() => void) | null = null
  let hasLeft = false
  let last: SeatView<State> | null = null
  const onChange = (view: SeatView<State>) => {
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
