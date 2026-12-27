import { useId, useState, type ReactNode, type SubmitEvent } from "react"
import { LONGEST_NAME } from "@/src/shared/net/messages"
import type { Menu, MenuView } from "@/src/session/menu"
import { allowSound } from "./sounds"
import { When } from "./When"
import type { Words } from "./words"

export type ScreenProps = Readonly<{ words: Words; menu: Menu }>

/** A sheet of paper for each screen on the way to a game with a friend. */
export const Sheet = ({
  title,
  onSubmit,
  children,
}: Readonly<{
  title: string
  onSubmit?: () => void
  children: ReactNode
}>) => (
  <form
    className="sheet note"
    noValidate
    // Enter and Space click a button too.
    onClick={allowSound}
    onSubmit={(event: SubmitEvent) => {
      event.preventDefault()
      onSubmit?.()
    }}
  >
    <h1 tabIndex={-1}>{title}</h1>
    {children}
  </form>
)

const NameField = ({ words, menu }: ScreenProps) => {
  const [name, setName] = useState(menu.name)
  return (
    <label>
      <span>
        {words.menu("yourName")} <small>({words.menu("optional")})</small>
      </span>
      <input
        value={name}
        maxLength={LONGEST_NAME}
        autoComplete="off"
        spellCheck={false}
        onChange={({ target }) => {
          setName(target.value)
          menu.setName(target.value)
        }}
      />
    </label>
  )
}

export const BackButton = ({ words, menu }: ScreenProps) => (
  <button type="button" className="quiet" onClick={menu.goBack}>
    {words.menu("back")}
  </button>
)

/**
 * To give a name, and to choose between going on with the saved game, hosting a
 * new one, and joining.
 */
export const FriendScreen = ({
  words,
  menu,
  view: { save, wentOn, isTrial },
}: ScreenProps & Readonly<{ view: Extract<MenuView, { kind: "friend" }> }>) => (
  <Sheet
    title={words.menu("withFriend")}
    onSubmit={save?.ok ? menu.continueGame : menu.host}
  >
    {wentOn && <p role="status">{words.menu("wentOn")}</p>}
    {save && !save.ok && <p role="status">{words.saveProblem(save.problem)}</p>}
    <NameField words={words} menu={menu} />
    <button type="submit" className="primary" data-focus>
      {save?.ok ? (
        <>
          {words.menu("continue")} <When words={words} state={save.state} />
        </>
      ) : (
        words.menu("host")
      )}
    </button>
    {!save && !isTrial && (
      <button type="button" onClick={menu.skipToSaturday}>
        {words.menu("skipToSaturday")}
      </button>
    )}
    {save?.ok && (
      <button type="button" onClick={menu.host}>
        {words.menu("hostNew")}
      </button>
    )}
    <button type="button" onClick={menu.enterCode}>
      {words.menu("enterCode")}
    </button>
    {save?.ok && (
      <button type="button" onClick={menu.getCode}>
        {words.menu("takeAway")}
      </button>
    )}
    <BackButton words={words} menu={menu} />
  </Sheet>
)

/** To type a code, or to say yes to the one of a link. */
export const JoinScreen = ({
  words,
  menu,
  code,
}: ScreenProps & Readonly<{ code: string }>) => {
  const [typed, setTyped] = useState(code)
  const [isWrong, setIsWrong] = useState(false)
  const problem = useId()
  return (
    <Sheet
      title={words.menu("enterCode")}
      onSubmit={() => setIsWrong(!menu.join(typed))}
    >
      <label>
        <span>{words.menu("code")}</span>
        <input
          className="code"
          value={typed}
          data-focus={code ? undefined : true}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={isWrong}
          aria-describedby={problem}
          onChange={({ target }) => {
            setTyped(target.value)
            setIsWrong(false)
          }}
        />
      </label>
      <div id={problem}>
        {isWrong && <p role="alert">{words.menu("badCode")}</p>}
      </div>
      <NameField words={words} menu={menu} />
      <button
        type="submit"
        className="primary"
        data-focus={code ? true : undefined}
      >
        {words.menu("join")}
      </button>
      <BackButton words={words} menu={menu} />
    </Sheet>
  )
}
