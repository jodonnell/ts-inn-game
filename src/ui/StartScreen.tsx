import { useRef, type SyntheticEvent } from "react"
import type { Controls } from "@/src/session/controls"
import type { Menu, MenuView } from "@/src/session/menu"
import { FriendScreen, JoinScreen } from "./FriendScreens"
import { useMenuKeys, useScreenFocus } from "./menuKeys"
import { RoomScreen } from "./RoomScreen"
import type { Words } from "./words"

/** The same in every language. */
const GAME_NAME = "Inn Game"

export type Start = Readonly<{
  view: Exclude<MenuView, { kind: "playing" }>
  menu: Menu
  controls: Controls
}>

const HowToPlay = ({ words }: Readonly<{ words: Words }>) => (
  <section className="how-to">
    <h2>{words.menu("howTo")}</h2>
    <dl>
      <dt>
        {[..."WASD"].map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}{" "}
        {words.menu("or")} {words.menu("arrows")}
      </dt>
      <dd>{words.menu("move")}</dd>
      <dt>
        <kbd>E</kbd>
      </dt>
      <dd>{words.menu("act")}</dd>
      <dt>
        {words.hold()} <kbd>E</kbd>
      </dt>
      <dd>{words.menu("work")}</dd>
    </dl>
  </section>
)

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

/**
 * The second click of a double click, or Enter held down, would press whatever
 * the first one brought up in the same place.
 */
const ignore = (event: SyntheticEvent) => {
  event.preventDefault()
  event.stopPropagation()
}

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
    <main
      ref={screen}
      className="start"
      onClickCapture={(event) => {
        if (event.detail > 1) ignore(event)
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" && event.repeat) ignore(event)
      }}
      // So that a click beside a button doesn't take the focus from it.
      onMouseDown={(event) => {
        const isText = (event.target as Element).closest("input, label, .code")
        if (!isText) event.preventDefault()
      }}
    >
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
