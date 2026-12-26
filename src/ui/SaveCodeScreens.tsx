import { useCallback, useId, useRef, useState } from "react"
import type { MenuView } from "@/src/session/menu"
import { clockAt, playStepAt } from "@/src/sim/clock"
import { download } from "./download"
import { BackButton, Sheet, type ScreenProps } from "./FriendScreens"
import { useDroppedFile } from "./dropped"
import { GAME_NAME } from "./gameName"
import { CopyText } from "./Invite"

type CodeView = Extract<MenuView, { kind: "code" }>
type GivenCode = Readonly<{
  words: ScreenProps["words"]
  code: string
  at: CodeView["at"]
}>

/** In characters. Many a chat app takes no more in a message. */
const LONGEST_MESSAGE = 2000

/** Downloads a game as a file, which holds the same as its code. */
const FileButton = ({
  words,
  code,
  at,
  note,
}: GivenCode &
  Readonly<{
    /** The id of what says that the file is the better way, if it is. */
    note?: string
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
      <button
        type="button"
        className={note && "primary"}
        data-focus={note && true}
        aria-describedby={note}
        onClick={save}
      >
        {words.menu("saveFile")}
      </button>
      <p className="copied" aria-live="polite">
        {isSaved && words.menu("fileSaved")}
      </p>
    </>
  )
}

/** The two ways to take a game along, with the one that fits it best first. */
const WaysToTake = ({ words, code, at }: GivenCode) => {
  const note = useId()
  const isLong = code.length > LONGEST_MESSAGE
  const copy = (
    <CopyText
      words={words}
      text={code}
      copyId="copyCode"
      copiedId="codeCopied"
      fieldId="saveCode"
      isSecond={isLong}
    />
  )
  return (
    <div className="invite">
      {isLong && <p id={note}>{words.menu("longCode")}</p>}
      {!isLong && copy}
      <FileButton
        words={words}
        code={code}
        at={at}
        note={isLong ? note : undefined}
      />
      {isLong && copy}
    </div>
  )
}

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
        <WaysToTake words={words} code={code} at={at} />
      </>
    )}
    <BackButton words={words} menu={menu} />
  </Sheet>
)

/** To choose a file, or to drop one, which can be done anywhere on the page. */
const FileChoice = ({
  words,
  onFile,
}: Readonly<{
  words: ScreenProps["words"]
  onFile: (file: File) => void
}>) => {
  const input = useRef<HTMLInputElement>(null)
  const isOver = useDroppedFile(onFile)
  return (
    <div className={isOver ? "drop is-over" : "drop"}>
      <button type="button" onClick={() => input.current?.click()}>
        {words.menu("chooseFile")}
      </button>
      <small>{words.menu("dropFile")}</small>
      <input
        ref={input}
        type="file"
        accept=".txt"
        hidden
        onChange={({ target }) => {
          const file = target.files?.[0]
          // Else the browser doesn't tell if the same one is chosen again.
          target.value = ""
          if (file) onFile(file)
        }}
      />
    </div>
  )
}

/** To enter the code of a game that was saved on another computer, or choose its file. */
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
  const isOfCode = problem !== undefined && !view.isFile
  const problemId = useId()
  const takeFile = useCallback(
    (file: File) => {
      setChangedIn(view)
      void menu.bringInFile(file)
    },
    [menu, view],
  )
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
          aria-invalid={isOfCode}
          aria-describedby={view.isFile ? undefined : problemId}
          onChange={({ target }) => {
            setTyped(target.value)
            setChangedIn(view)
          }}
        />
      </label>
      <div id={problemId}>
        {problem && (
          <p role="alert">
            {view.isFile
              ? words.fileProblem(problem)
              : words.codeProblem(problem)}
          </p>
        )}
      </div>
      <button type="submit" className="primary">
        {words.menu("bringItIn")}
      </button>
      <FileChoice words={words} onFile={takeFile} />
      <BackButton words={words} menu={menu} />
    </Sheet>
  )
}
