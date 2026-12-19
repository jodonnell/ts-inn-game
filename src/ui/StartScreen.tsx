import { useRef } from "react"
import type { Controls } from "@/src/session/controls"
import type { Menu, MenuView } from "@/src/session/menu"
import type { ReadSave } from "@/src/save/format"
import { clockAt, playStepAt } from "@/src/sim/clock"
import type { GameState } from "@/src/sim/state"
import { FriendScreen, JoinScreen, Sheet } from "./FriendScreens"
import { HowToPlay } from "./HowToPlay"
import { ONE_PRESS, useMenuKeys, useScreenFocus } from "./menuKeys"
import { RoomScreen } from "./RoomScreen"
import type { Words } from "./words"

/** The same in every language. */
const GAME_NAME = "Inn Game"

export type Start = Readonly<{
  view: Exclude<MenuView, { kind: "playing" }>
  menu: Menu
  controls: Controls
}>

/** The day and the time in a saved game. */
const When = ({
  words,
  state,
}: Readonly<{ words: Words; state: GameState }>) => {
  const clock = clockAt(playStepAt(state))
  return (
    <small>
      {words.date(clock)} <time>{words.time(clock)}</time>
    </small>
  )
}

const MainScreen = ({
  words,
  menu,
  view: { save, wentOn },
}: Readonly<{
  words: Words
  menu: Menu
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
      <button type="button" onClick={menu.withFriend}>
        {words.menu("withFriend")}
      </button>
    </div>
    <HowToPlay words={words} />
  </>
)

/** Asks once before the saved game is gone. */
const AnewScreen = ({
  words,
  menu,
  save,
}: Readonly<{ words: Words; menu: Menu; save: ReadSave }>) => (
  <Sheet title={words.menu("newGame")}>
    {!save.ok && <p>{words.saveProblem(save.problem)}</p>}
    <p>{words.menu("takesPlace")}</p>
    {save.ok && (
      <p>
        <When words={words} state={save.state} />
      </p>
    )}
    <button type="button" className="primary" data-focus onClick={menu.goBack}>
      {words.menu("back")}
    </button>
    <button type="button" onClick={menu.startAnew}>
      {words.menu("startAnew")}
    </button>
  </Sheet>
)

const nameOf = (view: Start["view"]) =>
  view.kind === "room" ? `room ${view.room.kind}` : view.kind

/**
 * What comes before a game. Browsers let no sound be heard before the player
 * presses something, and the game opens with nothing but sound.
 */
export const StartScreen = ({
  words,
  start: { view, menu, controls },
}: Readonly<{ words: Words; start: Start }>) => {
  const screen = useRef<HTMLElement>(null)
  useMenuKeys(screen, controls, menu.goBack)
  useScreenFocus(screen, nameOf(view))
  return (
    <main ref={screen} className="start" {...ONE_PRESS}>
      {view.kind === "main" && (
        <MainScreen words={words} menu={menu} view={view} />
      )}
      {view.kind === "anew" && (
        <AnewScreen words={words} menu={menu} save={view.save} />
      )}
      {view.kind === "friend" && <FriendScreen words={words} menu={menu} />}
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
