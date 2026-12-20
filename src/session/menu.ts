import type { Transport } from "@/src/net/connection"
import { codeInLink, readCode } from "@/src/net/rooms"
import type { ReadSave } from "@/src/save/format"
import { createSaves } from "@/src/save/storage"
import type { GameState } from "@/src/sim/state"
import { createAutosave, type Autosave } from "./autosave"
import type { Seat } from "./claimSeat"
import type { InputSource } from "./controls"
import { createLocalGame, type Game } from "./localGame"
import type { Memory } from "./memory"
import {
  hostRoom,
  joinRoom,
  type FriendNews,
  type Room,
  type RoomView,
} from "./room"
import { PLAYERS } from "./together"

/** What there is to show in a window without a seat. */
export type MenuView = Readonly<
  /**
   * The first screen, with the game alone that is saved, if there is one.
   * `wentOn` says that the game before ended as another window has gone on.
   */
  | { kind: "main"; save?: ReadSave; wentOn?: true }
  /**
   * Asks before a new game takes the place of the one that is saved, or of what
   * can't be read.
   */
  | { kind: "anew"; save: ReadSave }
  /** To give a name, and to choose between hosting and joining. */
  | { kind: "friend" }
  /** The code is filled in if a link brought it. */
  | { kind: "join"; code: string }
  | {
      kind: "room"
      role: "host" | "guest"
      room: Exclude<RoomView, { kind: "playing" }>
    }
  | {
      kind: "playing"
      seat: Seat
      game: Game
      isLost: boolean
      /** The friend's name, which may be empty, or null when playing alone. */
      friend: string | null
      news: FriendNews | null
      /** Whether it can be gone on with later. So far only a game alone can. */
      isSaved: boolean
    }
>

type MenuOptions = Readonly<{
  controls: InputSource
  /** Makes up the seed of a game. */
  seed: () => number
  memory: Memory
  openTransport: (code: string) => Transport
  reload: () => void
  onChange: (view: MenuView) => void
}>

/** Puts a room's code, or none, into the address: a reload then leads back there. */
const setAddress = (code: string) => {
  const address = new URL(window.location.href)
  address.hash = code ? `room=${code}` : ""
  window.history.replaceState(window.history.state, "", address)
}

/**
 * Everything before a game, and what leads to one: alone, or in a room with a
 * friend. Whatever makes no sense on the screen that is shown does nothing.
 */
export const createMenu = ({
  controls,
  seed,
  memory,
  openTransport,
  reload,
  onChange,
}: MenuOptions) => {
  const saves = createSaves("alone", [PLAYERS[1]])
  let view: MenuView = { kind: "main" }
  let room: Room | null = null
  let autosave: Autosave | null = null
  /** The code of the room, as far as it has one yet. */
  let code = ""

  const mainView = (): MenuView => ({
    ...{ kind: "main", save: saves.read() ?? undefined },
  })
  const show = (next: MenuView) => {
    view = next
    onChange(next)
  }
  const showRoom = (role: "host" | "guest") => (next: RoomView) => {
    if (next.kind === "lobby") ({ code } = next)
    if (next.kind === "failed" && next.problem === "full") memory.dropToken()
    if (next.kind !== "playing") return show({ kind: "room", role, room: next })
    show({ ...next, seat: role === "host" ? 1 : 2, isSaved: false })
  }
  const isHosting = () =>
    (view.kind === "room" && view.role === "host") ||
    (view.kind === "playing" && view.seat === 1)
  /** Leaves the game or the room, if there is one. */
  const leave = () => {
    autosave?.stop()
    autosave = null
    room?.leave()
    room = null
  }
  const goTo = (next: MenuView) => {
    const wentOn = autosave !== null && saves.isTaken()
    leave()
    setAddress(next.kind === "join" ? next.code : "")
    if (next.kind !== "main") return show(next)
    // What is saved may be new, as the game before has only just ended.
    show({ ...mainView(), ...(wentOn && { wentOn }) })
  }
  const goToMain = () => goTo({ kind: "main" })

  const playAlone = (from?: GameState) => {
    const players = { [PLAYERS[1]]: controls }
    const game = createLocalGame({ seed: seed(), scene: true, from, players })
    // What it goes on from is this window's at once. Another window that still
    // plays it would save it again before the first step here.
    const isSaved = from !== undefined && saves.keep(from)
    const alone = { isLost: false, friend: null, news: null, isSaved }
    show({ kind: "playing", seat: 1, game, ...alone })
    autosave = createAutosave({
      ...{ game, isSaved, keep: saves.keep, isTaken: saves.isTaken },
      onTaken: goToMain,
      onKept(isSaved) {
        if (view.kind === "playing") show({ ...view, isSaved })
      },
    })
  }
  const startOrAsk = () => {
    const save = saves.read()
    if (save) show({ kind: "anew", save })
    else playAlone()
  }
  const startHosting = () => {
    room?.leave()
    code = ""
    room = hostRoom({
      ...{ name: memory.name(), seed, controls, openTransport },
      onChange: showRoom("host"),
    })
  }
  const startJoining = () => {
    room?.leave()
    setAddress(code)
    room = joinRoom({
      ...{ code, name: memory.name(), token: memory.tokenFor(code) },
      ...{ controls, openTransport, onChange: showRoom("guest") },
    })
  }

  /** A link that is opened in this page doesn't load it anew. */
  const onLink = () => {
    const next = codeInLink(window.location.href)
    if (!next) return
    if (!room || next !== code) return goTo({ kind: "join", code: next })
    // It leads here already. This window's own room is gone after a reload.
    if (isHosting()) setAddress("")
  }

  const onClose = () => {
    if (room && !isHosting()) memory.handOn()
  }

  return {
    /** Shows the first screen: to join, if the page was opened by a link. */
    open() {
      window.addEventListener("hashchange", onLink)
      window.addEventListener("pagehide", onClose)
      const invited = codeInLink(window.location.href)
      show(invited ? { kind: "join", code: invited } : mainView())
    },
    name: memory.name,
    setName: memory.keepName,
    /** Whether a friend is there, or could be. */
    isOnline: () => room !== null,
    playAlone() {
      if (view.kind === "main") startOrAsk()
    },
    /** Says yes to a new game in place of the saved one. */
    startAnew() {
      if (view.kind !== "anew") return
      // The question was about an older one.
      if (saves.isTaken()) return startOrAsk()
      // It ends in any other window now, and stays saved until the new one runs.
      if (view.save.ok) saves.keep(view.save.state)
      else saves.giveUp()
      playAlone()
    },
    /** Goes on with the saved game. */
    continueGame() {
      if (view.kind !== "main") return
      const save = saves.read()
      if (save?.ok) playAlone(save.state)
      else show(mainView())
    },
    withFriend() {
      if (view.kind === "main") show({ kind: "friend" })
    },
    enterCode() {
      if (view.kind === "friend") show({ kind: "join", code: "" })
    },
    host() {
      if (view.kind === "friend") startHosting()
    },
    /** Says whether what was typed can be a code, or is a link with one. */
    join(typed: string): boolean {
      const typedCode = codeInLink(typed) ?? readCode(typed)
      if (view.kind !== "join" || !typedCode) return false
      code = typedCode
      startJoining()
      return true
    },
    setReady: (isReady: boolean) => room?.setReady(isReady),
    /** Does what failed once more. */
    tryAgain() {
      if (view.kind !== "room" || view.room.kind !== "failed") return
      // The page itself may be what is old.
      if (view.room.problem === "otherVersion") return reload()
      if (view.role === "host") startHosting()
      else startJoining()
    },
    /** To the screen before. */
    goBack() {
      if (view.kind === "playing") return
      if (view.kind === "friend" || view.kind === "anew") goToMain()
      else if (view.kind === "join" || isHosting()) goTo({ kind: "friend" })
      else if (view.kind === "room") goTo({ kind: "join", code })
    },
    goToMain,
    dispose() {
      window.removeEventListener("hashchange", onLink)
      window.removeEventListener("pagehide", onClose)
      leave()
    },
  }
}
export type Menu = ReturnType<typeof createMenu>
