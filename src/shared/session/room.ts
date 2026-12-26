import {
  isFinal,
  type Connection,
  type Problem,
  type Status,
  type Transport,
} from "@/src/shared/net/connection"
import { greet } from "@/src/shared/net/hello"
import {
  joinIn,
  readName,
  readyIn,
  roomIn,
  type BeginsOn,
  type JoinMessage,
  type Moment,
  type ReadyMessage,
  type RoomMessage,
} from "@/src/shared/net/messages"
import { createCode, createToken } from "@/src/shared/net/rooms"
import type { InputSource } from "./devices"
import type { Rules } from "./rules"
import type { AnyState } from "@/src/shared/sim/state"
import type { Game } from "./localGame"
import type { LoopTime } from "./loop"
import {
  createHostGame,
  followHost,
  KEPT_MS,
  PLAYERS,
  type HostGame,
} from "./together"

export type Friend = Readonly<{
  /** Empty if they gave none. */
  name: string
  isReady: boolean
}>

/** Something the host should know while they wait. */
export type RoomNote = Readonly<
  | { kind: "gone"; name: string }
  /** Whoever came has another version of the game. */
  | { kind: "otherVersion" }
>

/** What became of the friend during the game, for the host. */
export type FriendNews = Readonly<
  | {
      /**
       * Nobody is there:
       * - gone: the link was lost, and their place is kept for them
       * - givenUp: they didn't come back in time, so it is for anybody
       * - left: they pressed Leave, so it is for anybody too
       */
      kind: "gone" | "givenUp" | "left"
      /** For them to come back with, or for somebody else. */
      code: string
      isFindable: boolean
    }
  /** They are there again, or somebody who has the code is in their place. */
  | { kind: "back" | "came" }
>

/** Why a room is over, for this window. */
export type RoomProblem =
  | Problem
  | "otherVersion"
  /** The link to the host was there, and didn't come back. */
  | "lost"
  /** The same, in the middle of a game. */
  | "gameLost"
  /** The host has left in the middle of a game, or closed the page. */
  | "gameOver"

/** What there is to show of a room. */
export type RoomView<State = AnyState> = Readonly<
  /** On its way there, or back there after the link was lost. */
  | { kind: "connecting"; isBack: boolean }
  | {
      kind: "lobby"
      code: string
      /** This player's own. */
      name: string
      /** Whether somebody new can come in. */
      isFindable: boolean
      friend: Friend | null
      isReady: boolean
      note: RoomNote | null
      gameId: string
      /** For who joins: how far the host's game was as they last heard. */
      at?: Moment
      /** The day that a new game is to begin on. It is missing for a saved one. */
      begins?: BeginsOn
      /** It is only to try something out, and nobody saves it. */
      isTrial?: true
    }
  | {
      kind: "playing"
      game: Game<State>
      /** Nothing comes from the host. */
      isLost: boolean
      /** The friend's name. */
      friend: string
      /** It is null while there is none, and always for who joined. */
      news: FriendNews | null
      /** The same for both players, from the game's start on. */
      gameId: string
      /** Gives each state as the host has it, to save the game by. */
      watchHost: Game<State>["watch"]
    }
  /** It is over. Another try takes another room. */
  | { kind: "failed"; problem: RoomProblem }
>

/** A room as its player can act in it. Each is made anew, and left once. */
export type Room = Readonly<{
  /** The game starts once both are. */
  setReady: (isReady: boolean) => void
  /** Leaves for good, and tells the other. */
  leave: () => void
}>

type RoomOptions<State> = LoopTime &
  Readonly<{
    rules: Rules<State>
    /** This player's, or nothing. */
    name: string
    controls: InputSource
    openTransport: (code: string) => Transport
    onChange: (view: RoomView<State>) => void
  }>

/** How many codes to try before something else must be wrong. */
const MOST_CODES = 5

/** A game to go on with, and which one it is, if that is known. */
export type SavedGame<State = AnyState> = Readonly<{
  state: State
  game?: string
}>

type HostOptions<State> = RoomOptions<State> &
  Readonly<{
    /** Instead of a new one. Whoever joins is its player 2. */
    from?: SavedGame<State>
    /** A new one begins on the second day. */
    skips?: boolean
    /** Makes the state that a new one begins in, only to try that out: see menu.ts. */
    begin?: (players: readonly string[]) => State
    /** Makes up the seed of the game. */
    seed: () => number
    makeCode?: () => string
  }>

/** How long it is said that a friend is there again. */
const GREETING_MS = 4000

/** The only place there is, once somebody has had it. */
type Place = Readonly<{
  token: string
  name: string
  /** It is null while they are gone. */
  connection: Connection | null
  goneAt: number
}>

/** Opens a room that a friend can join, and runs the game for both. */
export const hostRoom = <State extends AnyState>({
  rules,
  name: typedName,
  seed,
  from,
  skips = false,
  begin,
  controls,
  makeCode = createCode,
  openTransport,
  onChange,
  ...time
}: HostOptions<State>): Room => {
  const { now = () => performance.now() } = time
  const name = readName(typedName)
  const gameId = from?.game ?? createToken()
  const tries = from ? undefined : begin
  const about = {
    ...(!from && ({ begins: skips ? 1 : 0 } as const)),
    ...(tries && ({ isTrial: true } as const)),
  }
  let code = ""
  let transport: Transport | null = null
  let isFindable = false
  let place: Place | null = null
  let isReady = false
  let isFriendReady = false
  let note: RoomNote | null = null
  let hosted: HostGame<State> | null = null
  /** Takes what the friend sends in the game. */
  let play: (message: unknown) => void = () => {}
  let hasLeft = false
  /** The name of whoever had the place last. */
  let friendName = ""
  let news: FriendNews["kind"] | null = null
  let nextNews: ReturnType<typeof setTimeout> | undefined

  const show = (view: RoomView<State>) => {
    if (!hasLeft) onChange(view)
  }
  const newsNow = (): FriendNews | null => {
    const kind = news
    if (kind === null) return null
    if (kind === "back" || kind === "came") return { kind }
    return { kind, code, isFindable }
  }
  /** Shows the lobby or the game as it is now. */
  const showNow = () => {
    if (hosted) {
      const { game } = hosted
      return show({
        ...{ kind: "playing", game, isLost: false, friend: friendName },
        ...{ news: newsNow(), gameId, watchHost: game.watch },
      })
    }
    const friend = place?.connection
      ? { name: place.name, isReady: isFriendReady }
      : null
    const lobby = { code, name, isFindable, friend, isReady, note, gameId }
    show({ kind: "lobby", ...lobby, ...about })
  }
  /** Says it for so long, and then the next. It shows with whatever is shown. */
  const setNews = (
    kind: typeof news,
    ms?: number,
    next: typeof news = null,
  ) => {
    clearTimeout(nextNews)
    news = kind
    if (ms === undefined) return
    nextNews = setTimeout(() => {
      news = next
      showNow()
    }, ms)
  }
  /** Tells the friend how it is in the lobby now, and shows it here. */
  const tell = () => {
    const state = hosted?.game.getFrame().current ?? from?.state
    const { step, playFrom } = state ?? { step: 0, playFrom: null }
    place?.connection?.send({
      ...{ kind: "room", name, isReady, areYouReady: isFriendReady },
      ...{ game: gameId, at: { step, playFrom }, ...about },
    } satisfies RoomMessage)
    showNow()
  }
  const later = () =>
    skips
      ? rules.begin({
          ...{ seed: seed(), players: Object.values(PLAYERS), on: 1 },
        })
      : undefined
  /** Starts the game once both are ready. A friend who is back goes on in it. */
  const goOn = () => {
    tell()
    if (!place?.connection || !isReady || !isFriendReady) return
    hosted ??= createHostGame({
      ...{ rules, seed: seed(), scene: true, controls },
      from: from?.state ?? tries?.(Object.values(PLAYERS)) ?? later(),
      ...time,
    })
    play = hosted.admit(place.connection)
    showNow()
  }

  const takesPlace = (connection: Connection, message: unknown) => {
    const asked = joinIn(message)
    if (!asked) return
    // After a while it is for whoever has the code, as the friend may come back
    // in another window.
    const isKept =
      place?.connection || (place && now() - place.goneAt < KEPT_MS)
    if (isKept && asked.token !== place?.token) return connection.close("full")
    const before = place?.connection
    if (hosted && !before)
      setNews(asked.token === place?.token ? "back" : "came", GREETING_MS)
    friendName = asked.name
    place = { ...asked, connection, goneAt: 0 }
    // Their window has reloaded or crashed, and this one hadn't heard of it yet.
    before?.close("replaced")
    note = null
    isReady = isFriendReady = hosted !== null
    connection.onClose((reason) => {
      if (place?.connection !== connection) return
      place =
        reason === "left" ? null : { ...place, connection: null, goneAt: now() }
      note = { kind: "gone", name: asked.name }
      if (hosted && reason === "left") setNews("left")
      else if (hosted) setNews("gone", KEPT_MS, "givenUp")
      isReady = isFriendReady = false
      tell()
    })
    goOn()
  }

  const onConnection = (connection: Connection) =>
    greet(connection, {
      onAgree() {},
      onMismatch() {
        if (hosted || place?.connection) return
        note = { kind: "otherVersion" }
        tell()
      },
      onMessage(message) {
        if (place?.connection !== connection)
          return takesPlace(connection, message)
        const next = readyIn(message)
        if (next === null) return play(message)
        // It can come a moment after the game began.
        if (hosted) return
        isFriendReady = next
        goOn()
      },
    })

  const open = (codesLeft: number) => {
    code = makeCode()
    const onStatus = (status: Status) => {
      if (status.kind === "failed") {
        const { problem } = status
        if (problem === "codeTaken" && codesLeft > 1) return open(codesLeft - 1)
        return show({ kind: "failed", problem })
      }
      const wasOpen = isFindable
      isFindable = status.kind === "open"
      if (isFindable || wasOpen) tell()
    }
    transport = openTransport(code)
    transport.listen(onConnection, onStatus)
  }
  const leave = () => {
    hasLeft = true
    clearTimeout(nextNews)
    window.removeEventListener("pagehide", leave)
    place?.connection?.close("left")
    transport?.close()
  }
  // The room and the game go with the page, so the friend needn't wait for them.
  // The transport listens for this too, and comes later, as it only says "gone".
  window.addEventListener("pagehide", leave)
  show({ kind: "connecting", isBack: false })
  open(MOST_CODES)

  return {
    setReady(next) {
      if (hosted || !place?.connection) return
      isReady = next
      goOn()
    },
    leave,
  }
}

/** How long to try to get back to the host, however long each try takes. */
const MOST_BACK_MS = 120_000

type JoinOptions<State> = RoomOptions<State> &
  Readonly<{
    code: string
    /** Gets this window its place back: see `createToken`. */
    token: string
  }>

/** Joins the room that a friend has opened. */
export const joinRoom = <State extends AnyState>({
  rules,
  code,
  name: typedName,
  token,
  controls,
  openTransport,
  onChange,
  ...time
}: JoinOptions<State>): Room => {
  const name = readName(typedName)
  const transport = openTransport(code)
  let link: Connection | null = null
  let wasIn = false
  let hasPlayed = false
  let isOver = false
  /** Runs out when it has tried to get back for long enough. */
  let patience: ReturnType<typeof setTimeout> | undefined

  const show = (view: RoomView<State>) => {
    if (!isOver) onChange(view)
  }
  const end = () => {
    isOver = true
    clearTimeout(patience)
    transport.close()
  }
  const fail = (problem: RoomProblem) => {
    show({ kind: "failed", problem })
    end()
  }
  const lose = () => fail(hasPlayed ? "gameLost" : "lost")

  const onConnection = (connection: Connection) => {
    let host = ""
    let gameId = ""
    link = connection
    const play = followHost(connection, {
      ...{ rules, controls },
      onPlay(game, isLost) {
        hasPlayed = true
        const { watchHost } = game
        const about = { friend: host, news: null, gameId, watchHost }
        show({ kind: "playing", game, isLost, ...about })
      },
      ...time,
    })
    greet(connection, {
      onAgree: () =>
        connection.send({ kind: "join", token, name } satisfies JoinMessage),
      onMismatch: () => fail("otherVersion"),
      onMessage(message) {
        const room = roomIn(message)
        if (!room) return play(message)
        wasIn = true
        clearTimeout(patience)
        host = room.name
        gameId = room.game
        const {
          areYouReady,
          name: friendName,
          isReady,
          at,
          begins,
          isTrial,
        } = room
        const friend = { name: friendName, isReady }
        // The game comes right after this.
        if (friend.isReady && areYouReady) return
        show({
          ...{ kind: "lobby", code, name, isFindable: true, friend },
          ...{ isReady: areYouReady, note: null, gameId, at },
          ...(begins !== undefined && { begins }),
          ...(isTrial && { isTrial }),
        })
      },
    })
    connection.onClose((reason) => {
      // Otherwise it's over, as the status says.
      if (reason !== "gone" || isOver) return
      clearTimeout(patience)
      patience = setTimeout(lose, MOST_BACK_MS)
      show({ kind: "connecting", isBack: true })
    })
  }
  show({ kind: "connecting", isBack: false })
  transport.connect(onConnection, (status) => {
    if (status.kind !== "failed") return
    const { problem } = status
    if (wasIn && !isFinal(problem)) return lose()
    fail(hasPlayed && problem === "left" ? "gameOver" : problem)
  })

  return {
    setReady: (isReady) =>
      link?.send({ kind: "ready", isReady } satisfies ReadyMessage),
    leave() {
      isOver = true
      link?.close("left")
      end()
    },
  }
}
