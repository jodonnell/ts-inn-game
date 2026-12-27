import { useRef } from "react"
import type { Moment } from "@/src/shared/net/messages"
import type { Controls } from "@/src/session/controls"
import type { Menu, MenuView } from "@/src/session/menu"
import { FriendScreen, JoinScreen, Sheet } from "./FriendScreens"
import { FullScreen } from "@/src/shared/ui/FullScreen"
import { GAME_NAME } from "./gameName"
import { HowToPlay } from "@/src/shared/ui/HowToPlay"
import {
  ONE_PRESS,
  useMenuKeys,
  useScreenFocus,
} from "@/src/shared/ui/menuKeys"
import { RoomScreen } from "./RoomScreen"
import { BringInScreen, CodeScreen } from "./SaveCodeScreens"
import { When } from "./When"
import type { MenuId, Words } from "./words"

export type Start = Readonly<{
  view: Exclude<MenuView, { kind: "playing" }>
  menu: Menu
  controls: Controls
  /** When this version was built, or null for one that is still worked on. */
  builtAt: Date | null
}>

const MainScreen = ({
  words,
  menu,
  view: { save, wentOn, isTrial },
  builtAt,
}: Readonly<{
  words: Words
  menu: Menu
  builtAt: Date | null
  view: Extract<MenuView, { kind: "main" }>
}>) => (
  <>
    <h1 className="title">{GAME_NAME}</h1>
    {wentOn && (
      <p className="about-save note" role="status">
        {words.menu("wentOn")}
      </p>
    )}
    {save && !save.ok && (
      <p className="about-save note" role="status">
        {words.saveProblem(save.problem)}
      </p>
    )}
    <div className="ways">
      {save?.ok && (
        <button type="button" data-focus onClick={menu.continueGame}>
          {words.menu("continue")} <When words={words} state={save.state} />
        </button>
      )}
      <button
        type="button"
        data-focus={save?.ok ? undefined : true}
        onClick={menu.playAlone}
      >
        {words.menu("playAlone")}
      </button>
      {/* With a saved game, it is chosen where that is to give way: see below. */}
      {!save && !isTrial && (
        <button
          type="button"
          className="later-day"
          onClick={menu.skipToSaturday}
        >
          {words.menu("skipToSaturday")}
        </button>
      )}
      <button type="button" onClick={menu.withFriend}>
        {words.menu("withFriend")}
      </button>
    </div>
    <div className="moves">
      {save?.ok && (
        <button type="button" onClick={menu.getCode}>
          {words.menu("takeAway")}
        </button>
      )}
      <button type="button" onClick={menu.enterSaveCode}>
        {words.menu("bringIn")}
      </button>
    </div>
    <FullScreen words={words} inCorner />
    <HowToPlay words={words} />
    {builtAt && <small className="built-at">{words.builtAt(builtAt)}</small>}
  </>
)

type GiveWayView = Extract<MenuView, { kind: "anew" | "replace" | "takeOver" }>
type Question = Readonly<{
  title: MenuId
  text: MenuId
  /** On the button that says yes. */
  yes: MenuId
  /** How far the other game is, with what to call the two, if that matters. */
  times?: Readonly<{ here: MenuId; there: MenuId; other: Moment }>
}>
const questionOf = (view: GiveWayView): Question => {
  if (view.kind === "anew")
    return { title: "newGame", text: "takesPlace", yes: "startOnFriday" }
  if (view.kind === "takeOver") {
    const other = view.brought.state
    const text = view.isTogether ? "theirsTakesPlace" : "codeTakesPlace"
    return {
      ...{ title: "bringThisIn", text, yes: "bringItIn" },
      times: {
        here: "savedHere",
        there: view.isFile ? "inFile" : "inCode",
        other,
      },
    }
  }
  const { theirs: other } = view
  const text = other ? "yoursIsFurther" : "theirsTakesPlace"
  const times = other && ({ here: "yours", there: "theirs", other } as const)
  return { title: "joinTheirs", text, yes: "join", times }
}

/** Asks once before the saved game is gone, for any other one. */
const GiveWayScreen = ({
  words,
  menu,
  view,
}: Readonly<{ words: Words; menu: Menu; view: GiveWayView }>) => {
  const { save } = view
  const { title, text, yes, times } = questionOf(view)
  return (
    <Sheet title={words.menu(title)}>
      {"hasChanged" in view && <p role="alert">{words.menu("hasChanged")}</p>}
      {!save.ok && <p>{words.saveProblem(save.problem)}</p>}
      <p>{words.menu(text)}</p>
      {save.ok && (
        <p>
          {times && `${words.menu(times.here)}: `}
          <When words={words} state={save.state} />
        </p>
      )}
      {times && (
        <p>
          {words.menu(times.there)}: <When words={words} state={times.other} />
        </p>
      )}
      <button
        type="button"
        className="primary"
        data-focus
        onClick={menu.goBack}
      >
        {words.menu("back")}
      </button>
      <button
        type="button"
        onClick={view.kind === "anew" ? menu.startAnew : menu.replaceSave}
      >
        {words.menu(yes)}
      </button>
      {view.kind === "anew" && (
        <button type="button" onClick={menu.skipToSaturday}>
          {words.menu("skipToSaturday")}
        </button>
      )}
    </Sheet>
  )
}

const nameOf = (view: Start["view"]) =>
  view.kind === "room" ? `room ${view.room.kind}` : view.kind

/**
 * What comes before a game. Browsers let no sound be heard before the player
 * presses something, and the game opens with nothing but sound.
 */
export const StartScreen = ({
  words,
  start: { view, menu, controls, builtAt },
}: Readonly<{ words: Words; start: Start }>) => {
  const screen = useRef<HTMLElement>(null)
  useMenuKeys(screen, controls, menu.goBack)
  useScreenFocus(screen, nameOf(view))
  return (
    <main ref={screen} className="start" {...ONE_PRESS}>
      {view.kind === "main" && (
        <MainScreen words={words} menu={menu} view={view} builtAt={builtAt} />
      )}
      {(view.kind === "anew" ||
        view.kind === "replace" ||
        view.kind === "takeOver") && (
        <GiveWayScreen words={words} menu={menu} view={view} />
      )}
      {view.kind === "code" && (
        <CodeScreen words={words} menu={menu} view={view} />
      )}
      {view.kind === "bringIn" && (
        <BringInScreen words={words} menu={menu} view={view} />
      )}
      {view.kind === "friend" && (
        <FriendScreen words={words} menu={menu} view={view} />
      )}
      {view.kind === "join" && (
        // Its own for each link that is opened
        <JoinScreen
          key={view.code}
          words={words}
          menu={menu}
          code={view.code}
        />
      )}
      {view.kind === "room" && (
        <RoomScreen words={words} menu={menu} view={view} />
      )}
    </main>
  )
}
