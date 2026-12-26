import { useId, useState } from "react"
import type { MenuView } from "@/src/session/menu"
import { clockAt, playStepAt } from "@/src/sim/clock"
import { download } from "./download"
import { BackButton, Sheet, type ScreenProps } from "./FriendScreens"
import { GAME_NAME } from "./gameName"
import { CopyText } from "./Invite"

/** Downloads a game as a file, which holds the same as its code. */
const FileButton = ({
  words,
  code,
  at,
}: Readonly<{
  words: ScreenProps["words"]
  code: string
  at: CodeView["at"]
}>) => {
  const [isSaved, setIsSaved] = useState(false)
  const save = () => {
    // Any phone or computer knows what a file with this ending is.
    const day = words.date(clockAt(playStepAt(at)))
    download(`${GAME_NAME}, ${day}.txt`, code)
    setIsSaved(true)
  }
  return (
    <>
      <button type="button" onClick={save}>
        {words.menu("saveFile")}
      </button>
      <p className="copied" aria-live="polite">
        {isSaved && words.menu("fileSaved")}
      </p>
    </>
  )
}

type CodeView = Extract<MenuView, { kind: "code" }>

/** Gives a saved game to take to another computer: as a code, or as a file. */
export const CodeScreen = ({
  words,
  menu,
  view: { code, at },
}: ScreenProps & Readonly<{ view: CodeView }>) => (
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
          <FileButton words={words} code={code} at={at} />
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
