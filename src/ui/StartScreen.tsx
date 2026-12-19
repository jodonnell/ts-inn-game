import { useRef } from "react"
import type { Controls } from "@/src/session/controls"
import type { Menu, MenuView } from "@/src/session/menu"
import { FriendScreen, JoinScreen } from "./FriendScreens"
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

const MainScreen = ({
  words,
  menu,
}: Readonly<{ words: Words; menu: Menu }>) => (
  <>
    <h1 className="title">{GAME_NAME}</h1>
    <div className="ways">
      <button type="button" data-focus onClick={menu.playAlone}>
        {words.menu("playAlone")}
      </button>
      <button type="button" onClick={menu.withFriend}>
        {words.menu("withFriend")}
      </button>
    </div>
    <HowToPlay words={words} />
  </>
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
      {view.kind === "main" && <MainScreen words={words} menu={menu} />}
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
