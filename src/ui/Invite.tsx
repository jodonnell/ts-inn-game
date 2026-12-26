import { useEffect, useRef, useState } from "react"
import { inviteLink } from "@/src/shared/net/rooms"
import type { MenuId, Words } from "./words"

type InviteProps = Readonly<{ words: Words; code: string }>

/** A room's code, which is read out character by character. */
export const Code = ({ words, code }: InviteProps) => (
  <p
    className="code"
    role="img"
    aria-label={`${words.menu("code")}: ${[...code].join(" ")}`}
  >
    {code}
  </p>
)

/**
 * Copies a text, or shows it where the browser doesn't let it. During a game it
 * never takes the focus, as the keys are the game's.
 */
export const CopyText = ({
  words,
  text,
  copyId,
  copiedId,
  fieldId,
  isInGame = false,
  isSecond = false,
}: Readonly<{
  words: Words
  text: string
  /** What the button says, and what is said once it has copied. */
  copyId: MenuId
  copiedId: MenuId
  /** What the text is, where it is shown. */
  fieldId: MenuId
  isInGame?: boolean
  /** Whether something else on the screen is the better way. */
  isSecond?: boolean
}>) => {
  const [copy, setCopy] = useState<"copied" | "failed" | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isInGame) return
    field.current?.focus()
    field.current?.select()
  }, [copy, isInGame])
  const onCopy = async () => {
    try {
      // Without https there is no clipboard.
      await navigator.clipboard.writeText(text)
      setCopy("copied")
    } catch {
      setCopy("failed")
    }
  }
  return (
    <>
      <button
        type="button"
        className={isSecond ? undefined : "primary"}
        data-focus={isSecond ? undefined : true}
        onMouseDown={(event) => {
          if (isInGame) event.preventDefault()
        }}
        onClick={() => void onCopy()}
      >
        {words.menu(copyId)}
      </button>
      <p className="copied" aria-live="polite">
        {copy && words.menu(copy === "copied" ? copiedId : "notCopied")}
      </p>
      {copy === "failed" && (
        <input
          ref={field}
          readOnly
          value={text}
          aria-label={words.menu(fieldId)}
        />
      )}
    </>
  )
}

/** Copies the link that leads to a room. */
export const CopyLink = ({
  words,
  code,
  isInGame,
}: InviteProps & Readonly<{ isInGame?: boolean }>) => (
  <CopyText
    words={words}
    text={inviteLink(window.location.href, code)}
    copyId="copy"
    copiedId="copied"
    fieldId="link"
    isInGame={isInGame}
  />
)
