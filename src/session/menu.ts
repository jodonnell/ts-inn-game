import type { Transport } from "@/src/shared/net/connection"
import type { Moment } from "@/src/shared/net/messages"
import { codeInLink, readCode } from "@/src/shared/net/rooms"
import {
  readSaveCode,
  writeSaveCode,
  type CodeProblem,
  type ReadCode,
} from "@/src/save/code"
import { readSaveFile } from "@/src/save/file"
import type { ReadSave } from "@/src/save/format"
import { createSaves } from "@/src/save/storage"
import { swapPlayers } from "@/src/save/swap"
import type { InputSource } from "@/src/shared/session/devices"
import type { Rules } from "@/src/shared/session/rules"
import type { GameState } from "@/src/sim/state"
import { createAutosave, type Autosave } from "./autosave"
import type { Seat } from "@/src/shared/session/claimSeat"
import type { Game } from "./game"
import { createLocalGame } from "@/src/shared/session/localGame"
import type { Memory } from "@/src/shared/session/memory"
import {
  hostRoom,
  joinRoom,
  type FriendNews,
  type Room,
  type RoomView as RoomViewOf,
  type SavedGame as SavedGameOf,
} from "@/src/shared/session/room"
import { PLAYERS } from "@/src/shared/session/together"

type RoomView = RoomViewOf<GameState>
type SavedGame = SavedGameOf<GameState>

/** Why a game wasn't brought in: something about its code or file, or this browser. */
export type BringInProblem = CodeProblem | "notKept"

/** What there is to show in a window without a seat. */
export type MenuView = Readonly<
  /**
   * The first screen, with the game alone that is saved, if there is one.
   * `wentOn` says that the game before, of the same kind as the one here, ended
   * as another window has gone on, and `isTrial` that a new one is only to try something out.
   */
  | { kind: "main"; save?: ReadSave; wentOn?: true; isTrial?: true }
  /**
   * Asks before a new game takes the place of the one that is saved, or of what
   * can't be read: of the same kind, alone or with a friend. `hasChanged` says
   * that it asks again, as another window has saved since.
   */
  | { kind: "anew"; save: ReadSave; isTogether?: true; hasChanged?: true }
  /**
   * To give a name, and to choose between hosting and joining, with the game
   * with a friend that is saved, if there is one.
   */
  | { kind: "friend"; save?: ReadSave; wentOn?: true; isTrial?: true }
  /**
   * Asks, in a friend's room, before their game takes the place of another one
   * that is saved, or of what can't be read. Or it is the same one, and the copy
   * here is further on: then `theirs` is how far the friend's is.
   */
  | { kind: "replace"; save: ReadSave; theirs?: Moment }
  /**
   * The code of a saved game, to take to another computer, as it is or as a file. It is
   * null where the browser can't make any. `at` is how far the game is.
   */
  | { kind: "code"; code: string | null; at: Moment; isTogether?: true }
  /**
   * To enter the code of a game that was saved on another computer, or choose the file
   * of it, or to hear what is wrong with the one that was.
   */
  | { kind: "bringIn"; problem?: BringInProblem; isFile?: true }
  /**
   * Asks before the game of a code or a file takes the place of the one that is saved,
   * or of what can't be read. `hasChanged` is as above.
   */
  | {
      kind: "takeOver"
      save: ReadSave
      brought: SavedGame
      isTogether?: true
      isFile?: true
      hasChanged?: true
    }
  /** The code is filled in if a link brought it. */
  | { kind: "join"; code: string }
  | {
      kind: "room"
      role: "host" | "guest"
      room: Exclude<RoomView, { kind: "playing" }>
      /**
       * Once it is over: whether this browser has the game of it saved. It is
       * missing for who never came into the game.
       */
      isSaved?: boolean
    }
  | {
      kind: "playing"
      seat: Seat
      game: Game
      isLost: boolean
      /** The friend's name, which may be empty, or null when playing alone. */
      friend: string | null
      news: FriendNews | null
      /** Whether it can be gone on with later, in this browser. */
      isSaved: boolean
    }
>
/** What a question says that is asked again. */
type Again = Readonly<{ hasChanged?: true }>
type Playing = Extract<MenuView, { kind: "playing" }>
/** Which game is brought in, and what from. */
type Bringing = Readonly<{ isTogether?: true; isFile?: true }>

/** How a game is saved while it is played. */
type HowToSave = Readonly<{
  /** Gives the states to keep, if not the game itself does. */
  watch?: Game["watch"]
  /** Keeps a state, and says whether it could. */
  keep: (state: GameState) => boolean
  /** Whether it is another window's game now, so that it ends in this one. */
  hasMoved: () => boolean
}>

type MenuOptions = Readonly<{
  rules: Rules<GameState>
  /** Whether a game is only to try something out, so that nobody saves it. */
  isTriedOut?: (state: GameState) => boolean
  controls: InputSource
  /** Makes up the seed of a game. */
  seed: () => number
  /**
   * Makes the state that a new game alone begins in, if not the usual one. Such a game is
   * only to try something out: it is never saved, and leaves the saved one as it is.
   */
  begin?: (players: readonly string[]) => GameState
  /**
   * A new game with a friend begins in it too, and is no more saved than one alone. No
   * saved game is offered then.
   */
  isForTwo?: boolean
  memory: Memory
  openTransport: (code: string) => Transport
  reload: () => void
  onChange: (view: MenuView) => void
}>

const momentOf = (game: Game): Moment => {
  const { step, playFrom } = game.getFrame().current
  return { step, playFrom }
}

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
  rules,
  isTriedOut = () => false,
  controls,
  seed,
  begin,
  isForTwo = false,
  memory,
  openTransport,
  reload,
  onChange,
}: MenuOptions) => {
  const alone = createSaves("alone", [PLAYERS[1]])
  const together = createSaves("together", Object.values(PLAYERS))
  let view: MenuView = { kind: "main" }
  let room: Room | null = null
  /** What saves the game that is played, and whether it could. */
  let saving:
    | (Autosave &
        Readonly<{
          game: Game
          /** Whether the game is another window's now. */
          hasMoved: () => boolean
        }>)
    | null = null
  let isSaved = false
  /** The code of the room, as far as it has one yet. */
  let code = ""
  /** The saved game that the room is for, unless it is for a new one. */
  let from: SavedGame | undefined
  /** Whether the new one of the room is to begin on the second day. */
  let skips = false
  /** The friend's game that this window has come into, once it is in. */
  let joined = ""
  /** What to show once the player lets it take the place of their save. */
  let asked: Extract<RoomView, { gameId: string }> | null = null

  /** What is saved, to be gone on with. A link to try out a fight leads to nothing else. */
  const offered = (saves: typeof alone) =>
    begin && isForTwo ? undefined : (saves.read() ?? undefined)
  const trial = begin && isForTwo ? ({ isTrial: true } as const) : {}
  const mainView = (about: { wentOn?: true } = {}): MenuView => ({
    ...{ kind: "main", save: offered(alone), ...trial, ...about },
  })
  const friendView = (about: { wentOn?: true } = {}): MenuView => ({
    ...{ kind: "friend", save: offered(together), ...trial, ...about },
  })
  const show = (next: MenuView) => {
    view = next
    onChange(next)
  }
  const stopSaving = () => {
    saving?.stop()
    saving = null
  }
  /** Shows a game, and saves it from now on if it is a new one. */
  const play = (
    next: Omit<Playing, "isSaved">,
    { watch, keep, hasMoved }: HowToSave,
  ) => {
    const { game } = next
    const isNew = saving?.game !== game
    show({ ...next, isSaved })
    if (!isNew) return
    const autosave = createAutosave({
      ...{ game: { watch: watch ?? game.watch }, isSaved, keep, isTriedOut },
      ...{ isTaken: hasMoved, onTaken: goToMain },
      onKept(isKept) {
        isSaved = isKept
        if (view.kind === "playing") show({ ...view, isSaved })
      },
    })
    saving = { ...autosave, game, hasMoved }
  }
  /** Whether the save of a game with a friend is of this one. */
  const isOf = (gameId: string) => {
    const save = together.read()
    return save?.ok === true && save.game === gameId
  }
  /** How this window's copy is saved of the game that a friend hosts. */
  const copyOf = (gameId: string, watch: Game["watch"]): HowToSave => ({
    watch,
    keep: (state) =>
      // The host's window saves it then, and would end if this one did.
      memory.isHostedHere(code)
        ? isOf(gameId)
        : together.keep(state, gameId, swapPlayers),
    // The host runs it, so nothing here ends it.
    hasMoved: () => false,
  })
  /** Whether a room is only to try something out, so that nobody saves its game. */
  const isTrial = (room: RoomView) =>
    room.kind === "playing"
      ? isTriedOut(room.game.getFrame().current)
      : room.kind === "lobby" && room.isTrial === true
  const showRoom = (role: "host" | "guest") => (next: RoomView) => {
    if (next.kind === "lobby") ({ code } = next)
    if (next.kind === "lobby" && role === "host") memory.keepHosted(code)
    if (next.kind === "failed" && next.problem === "full") memory.dropToken()
    if (next.kind !== "playing") {
      stopSaving()
      // Before they are in the game, nothing has tried to save it.
      const about = next.kind === "failed" && joined ? { isSaved } : {}
      return show({ kind: "room", role, room: next, ...about })
    }
    const { gameId, watchHost, ...playing } = next
    if (role === "guest")
      return play({ ...playing, seat: 2 }, copyOf(gameId, watchHost))
    play(
      { ...playing, seat: 1 },
      {
        keep: (state) => together.keep(state, gameId),
        hasMoved: isTrial(next) ? () => false : together.isTaken,
      },
    )
  }
  /** The same for who joins, who is asked first about another saved game. */
  const showTheirs = (next: RoomView) => {
    if (isTrial(next)) isSaved = false
    else if ("gameId" in next && next.gameId !== joined) {
      const save = together.read()
      const theirs = next.kind === "lobby" ? next.at : momentOf(next.game)
      const own = save?.ok && save.game === next.gameId ? save.state : null
      const isFurtherOn = own && theirs && own.step > theirs.step
      isSaved = own !== null && !isFurtherOn
      if (save && !isSaved && !memory.isHostedHere(code)) {
        asked = next
        const about = isFurtherOn ? { theirs } : {}
        return show({ kind: "replace", save, ...about })
      }
      joined = next.gameId
    }
    showRoom("guest")(next)
  }
  const isHosting = () =>
    (view.kind === "room" && view.role === "host") ||
    (view.kind === "playing" && view.seat === 1)
  /** Leaves the game or the room, if there is one. */
  const leave = () => {
    stopSaving()
    room?.leave()
    room = null
  }
  const goTo = (next: MenuView) => {
    const wentOn = saving !== null && saving.hasMoved()
    const isOfTwo = room !== null
    leave()
    setAddress(next.kind === "join" ? next.code : "")
    // What is saved may be new, as the game before has only just ended.
    const about = wentOn ? { wentOn } : {}
    if (next.kind === "friend" || (next.kind === "main" && wentOn && isOfTwo))
      show(friendView(about))
    else show(next.kind === "main" ? mainView(about) : next)
  }
  const goToMain = () => goTo({ kind: "main" })

  const playAlone = (from?: GameState, skipsNow = false) => {
    const players = { [PLAYERS[1]]: controls }
    const ids = Object.keys(players)
    const triedOut = from ? undefined : begin?.(ids)
    const later = () =>
      skipsNow ? rules.begin({ seed: seed(), players: ids, on: 1 }) : undefined
    const game = createLocalGame({
      ...{ rules, seed: seed(), scene: true, players },
      from: from ?? triedOut ?? later(),
    })
    // What it goes on from is this window's at once. Another window that still
    // plays it would save it again before the first step here.
    isSaved = from !== undefined && alone.keep(from)
    const nobody = { isLost: false, friend: null, news: null }
    play(
      { kind: "playing", seat: 1, game, ...nobody },
      triedOut
        ? { keep: () => false, hasMoved: () => false }
        : { keep: alone.keep, hasMoved: alone.isTaken },
    )
  }
  const startOrAsk = (skipsNow = false, again: Again = {}) => {
    const save = alone.read()
    if (save && !begin) show({ kind: "anew", save, ...again })
    else playAlone(undefined, skipsNow)
  }
  const startHosting = () => {
    room?.leave()
    code = ""
    // As for a game alone. The friend comes later, and can't know of it.
    isSaved = from !== undefined && together.keep(from.state, from.game)
    room = hostRoom({
      ...{ rules, name: memory.name(), seed, from, skips, controls },
      ...(isForTwo && { begin }),
      ...{ openTransport, onChange: showRoom("host") },
    })
  }
  const hostOrAsk = (skipsNow = false, again: Again = {}) => {
    from = undefined
    skips = skipsNow
    const save = together.read()
    if (save && !(begin && isForTwo))
      show({ kind: "anew", save, isTogether: true, ...again })
    else startHosting()
  }
  const startJoining = () => {
    room?.leave()
    joined = ""
    setAddress(code)
    room = joinRoom({
      ...{ rules, code, name: memory.name(), token: memory.tokenFor(code) },
      ...{ controls, openTransport, onChange: showTheirs },
    })
  }

  /** Saves a game of a code or a file here, and shows where it can be gone on with. */
  const takeIn = (brought: SavedGame, about: Bringing): void => {
    const { isTogether, isFile } = about
    const saves = isTogether ? together : alone
    // The question was about an older one.
    if (saves.isTaken())
      return takeInOrAsk(brought, about, { hasChanged: true })
    saves.giveUp()
    if (!saves.keep(brought.state, brought.game))
      return showProblem("notKept", isFile)
    show(isTogether ? friendView() : mainView())
  }
  const takeInOrAsk = (
    brought: SavedGame,
    about: Bringing,
    again: Again = {},
  ): void => {
    const save = (about.isTogether ? together : alone).read()
    if (!save) return takeIn(brought, about)
    show({ ...{ kind: "takeOver", save, brought }, ...about, ...again })
  }
  const showProblem = (problem: BringInProblem, isFile?: true) =>
    show({ kind: "bringIn", problem, ...(isFile && { isFile }) })
  /** Brings in what was read, if the player still waits for it. */
  const bringInRead = async (reading: Promise<ReadCode>, isFile?: true) => {
    const brought = await reading
    if (view.kind !== "bringIn") return
    if (!brought.ok) return showProblem(brought.problem, isFile)
    const isTogether = together.fits(brought.state)
    if (!isTogether && !alone.fits(brought.state))
      return showProblem("damaged", isFile)
    takeInOrAsk(brought, {
      ...(isTogether && { isTogether }),
      ...(isFile && { isFile }),
    })
  }

  /** Says yes to a new game in place of the saved one. */
  const startAnew = (skipsNow: boolean) => {
    if (view.kind !== "anew") return
    const { save, isTogether } = view
    const saves = isTogether ? together : alone
    // The question was about an older one.
    if (saves.isTaken()) {
      const again = { hasChanged: true } as const
      return (isTogether ? hostOrAsk : startOrAsk)(skipsNow, again)
    }
    // It ends in any other window now, and stays saved until the new one runs.
    if (save.ok) saves.keep(save.state, save.game)
    else saves.giveUp()
    if (!isTogether) return playAlone(undefined, skipsNow)
    skips = skipsNow
    startHosting()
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
    startAnew: () => startAnew(false),
    /**
     * Begins on the second day, wherever a new game can be begun on the first: with the
     * report on that, and what it brought to be spent.
     */
    skipToSaturday() {
      if (view.kind === "main") startOrAsk(true)
      else if (view.kind === "friend") hostOrAsk(true)
      else startAnew(true)
    },
    /** Goes on with the saved game. */
    continueGame() {
      if (view.kind === "friend") {
        const save = together.read()
        if (!save?.ok) return show(friendView())
        from = { state: save.state, game: save.game }
        skips = false
        return startHosting()
      }
      if (view.kind !== "main") return
      const save = alone.read()
      if (save?.ok) playAlone(save.state)
      else show(mainView())
    },
    /** Makes a code of the saved game that is offered here. */
    async getCode() {
      const before = view
      if (before.kind !== "main" && before.kind !== "friend") return
      const isOfTwo = before.kind === "friend"
      const save = (isOfTwo ? together : alone).read()
      if (!save?.ok) return show(isOfTwo ? friendView() : mainView())
      const code = await writeSaveCode(save.state, save.game)
      if (view !== before) return
      const { step, playFrom } = save.state
      const about = isOfTwo ? ({ isTogether: true } as const) : {}
      show({ kind: "code", code, at: { step, playFrom }, ...about })
    },
    enterSaveCode() {
      if (view.kind === "main") show({ kind: "bringIn" })
    },
    /** Saves the game of a code here, to be gone on with. */
    bringIn: (typed: string) => bringInRead(readSaveCode(typed)),
    /** The same with that of a file. */
    bringInFile: (file: Pick<Blob, "size" | "text">) =>
      bringInRead(readSaveFile(file), true),
    /** Lets a friend's game, or a code's, take the place of the saved one. */
    replaceSave() {
      if (view.kind === "takeOver") {
        const { brought, isTogether, isFile } = view
        return takeIn(brought, {
          ...(isTogether && { isTogether }),
          ...(isFile && { isFile }),
        })
      }
      if (view.kind !== "replace" || !asked) return
      together.giveUp()
      joined = asked.gameId
      showTheirs(asked)
    },
    withFriend() {
      if (view.kind === "main") show(friendView())
    },
    enterCode() {
      if (view.kind === "friend") show({ kind: "join", code: "" })
    },
    host() {
      if (view.kind === "friend") hostOrAsk()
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
      const isOfTwo = "isTogether" in view && view.isTogether
      if (view.kind === "join" || isOfTwo || isHosting())
        goTo({ kind: "friend" })
      else if (view.kind === "room" || view.kind === "replace")
        goTo({ kind: "join", code })
      else if (view.kind !== "main") goToMain()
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
