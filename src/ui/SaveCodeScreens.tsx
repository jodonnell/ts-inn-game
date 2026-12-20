import { useId, useState } from "react"
import type { MenuView } from "@/src/session/menu"
import { BackButton, Sheet, type ScreenProps } from "./FriendScreens"
import { CopyText } from "./Invite"

/** Gives the code of a saved game, to take to another computer. */
export const CodeScreen = ({
  words,
  menu,
  code,
}: ScreenProps & Readonly<{ code: string | null }>) => (
  <Sheet title={words.menu("takeAway")}>
    {code === null ? (
      <p>{words.codeProblem("unsupported")}</p>
    ) : (
      <>
        <p>{words.menu("aboutCode")}</p>
        <div className="invite">
          <CopyText
            words={words}
            text={code}
            copyId="copyCode"
            copiedId="codeCopied"
            fieldId="saveCode"
          />
        </div>
      </>
    )}
    <BackButton words={words} menu={menu} />
  </Sheet>
)

/** To enter the code of a game that was saved on another computer. */
export const BringInScreen = ({
  words,
  menu,
  view,
}: ScreenProps &
  Readonly<{ view: Extract<MenuView, { kind: "bringIn" }> }>) => {
  const [typed, setTyped] = useState("")
  /** What was shown as the code changed last: its problem is of the one before. */
  const [changedIn, setChangedIn] = useState<typeof view | null>(null)
  const problem = changedIn === view ? undefined : view.problem
  const problemId = useId()
  return (
    <Sheet
      title={words.menu("bringIn")}
      onSubmit={() => void menu.bringIn(typed)}
    >
      <p>{words.menu("whereFrom")}</p>
      <label>
        <span>{words.menu("saveCode")}</span>
        <input
          value={typed}
          data-focus
          autoComplete="off"
          spellCheck={false}
          aria-invalid={problem !== undefined}
          aria-describedby={problemId}
          onChange={({ target }) => {
            setTyped(target.value)
            setChangedIn(view)
          }}
        />
      </label>
      <div id={problemId}>
        {problem && <p role="alert">{words.codeProblem(problem)}</p>}
      </div>
      <button type="submit" className="primary">
        {words.menu("bringItIn")}
      </button>
      <BackButton words={words} menu={menu} />
    </Sheet>
  )
}
