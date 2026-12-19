import {
  isFinal,
  type Connection,
  type Problem,
  type Status,
  type Transport,
} from "@/src/net/connection"
import { greet } from "@/src/net/hello"
import {
  joinIn,
  readName,
  readyIn,
  roomIn,
  type JoinMessage,
  type ReadyMessage,
  type RoomMessage,
} from "@/src/net/messages"
import { createCode } from "@/src/net/rooms"
import type { InputSource } from "./controls"
import type { Game } from "./localGame"
import type { LoopTime } from "./loop"
import { createHostGame, followHost, type HostGame } from "./together"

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

/** Why a room is over, for this window. */
export type RoomProblem =
  | Problem
  | "otherVersion"
  /** The link to the host was there, and won't come back. */
  | "lost"

/** What there is to show of a room. */
export type RoomView = Readonly<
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
    }
  /** The friend is there by name. It's lost while nothing comes from the host. */
  | { kind: "playing"; game: Game; isLost: boolean; friend: string }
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

type RoomOptions = LoopTime &
  Readonly<{
    /** This player's, or nothing. */
    name: string
    controls: InputSource
    openTransport: (code: string) => Transport
    onChange: (view: RoomView) => void
  }>

/** How many codes to try before something else must be wrong. */
const MOST_CODES = 5

type HostOptions = RoomOptions &
  Readonly<{
    /** Makes up the seed of the game. */
    seed: () => number
    makeCode?: () => string
  }>

/**
 * How long the place of a friend whose link was lost is kept for them alone. It
 * takes them a moment to reload the page and press Join. After that it's for
 * whoever has the code, as they may come back in another window.
 */
const KEPT_MS = 60_000

/** The only place there is, once somebody has had it. */
type Place = Readonly<{
  token: string
  name: string
  /** It is null while they are gone. */
  connection: Connection | null
  goneAt: number
}>

/** Opens a room that a friend can join, and runs the game for both. */
export const hostRoom = ({
  name: typedName,
  seed,
  controls,
  makeCode = createCode,
  openTransport,
  onChange,
  ...time
}: HostOptions): Room => {
  const { now = () => performance.now() } = time
  const name = readName(typedName)
  let code = ""
  let transport: Transport | null = null
  let isFindable = false
  let place: Place | null = null
  let isReady = false
  let isFriendReady = false
  let note: RoomNote | null = null
  let hosted: HostGame | null = null
  /** Takes what the friend sends in the game. */
  let play: (message: unknown) => void = () => {}
  let hasLeft = false

  const show = (view: RoomView) => {
    if (!hasLeft) onChange(view)
  }
  /** Shows the lobby as it is now, here and to the friend. */
  const tell = () => {
    place?.connection?.send({
      ...{ kind: "room", name, isReady, areYouReady: isFriendReady },
    } satisfies RoomMessage)
    const friend = place?.connection
      ? { name: place.name, isReady: isFriendReady }
      : null
    if (!hosted)
      show({ kind: "lobby", code, name, isFindable, friend, isReady, note })
  }
  /** Starts the game once both are ready. A friend who is back goes on in it. */
  const goOn = () => {
    tell()
    if (!place?.connection || !isReady || !isFriendReady) return
    hosted ??= createHostGame({ seed: seed(), scene: true, controls, ...time })
    play = hosted.admit(place.connection)
    const { game } = hosted
    show({ kind: "playing", game, isLost: false, friend: place.name })
  }

  const takesPlace = (connection: Connection, message: unknown) => {
    const asked = joinIn(message)
    if (!asked) return
    const isKept =
      place?.connection || (place && now() - place.goneAt < KEPT_MS)
    if (isKept && asked.token !== place?.token) return connection.close("full")
    const before = place?.connection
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
  show({ kind: "connecting", isBack: false })
  open(MOST_CODES)

  return {
    setReady(next) {
      if (hosted || !place?.connection) return
      isReady = next
      goOn()
    },
    leave() {
      hasLeft = true
      place?.connection?.close("left")
      transport?.close()
    },
  }
}

type JoinOptions = RoomOptions &
  Readonly<{
    code: string
    /** Gets this window its place back: see `createToken`. */
    token: string
  }>

/** Joins the room that a friend has opened. */
export const joinRoom = ({
  code,
  name: typedName,
  token,
  controls,
  openTransport,
  onChange,
  ...time
}: JoinOptions): Room => {
  const name = readName(typedName)
  const transport = openTransport(code)
  let link: Connection | null = null
  let wasIn = false
  let isOver = false

  const show = (view: RoomView) => {
    if (!isOver) onChange(view)
  }
  const fail = (problem: RoomProblem) => {
    show({ kind: "failed", problem })
    isOver = true
    transport.close()
  }

  const onConnection = (connection: Connection) => {
    let host = ""
    link = connection
    const play = followHost(connection, {
      controls,
      onPlay: (game, isLost) =>
        show({ kind: "playing", game, isLost, friend: host }),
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
        host = room.name
        const { areYouReady, ...friend } = room
        // The game comes right after this.
        if (friend.isReady && areYouReady) return
        show({
          ...{ kind: "lobby", code, name, isFindable: true, friend },
          ...{ isReady: areYouReady, note: null },
        })
      },
    })
    connection.onClose((reason) => {
      // Otherwise it's over, as the status says.
      if (reason === "gone") show({ kind: "connecting", isBack: true })
    })
  }
  show({ kind: "connecting", isBack: false })
  transport.connect(onConnection, (status) => {
    if (status.kind !== "failed") return
    const { problem } = status
    fail(wasIn && !isFinal(problem) ? "lost" : problem)
  })

  return {
    setReady: (isReady) =>
      link?.send({ kind: "ready", isReady } satisfies ReadyMessage),
    leave() {
      isOver = true
      link?.close("left")
      transport.close()
    },
  }
}
