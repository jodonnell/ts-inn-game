import { useMemo } from "react"
import type { Seat } from "@/src/session/claimSeat"
import { GameHud, type Playing } from "./GameHud"
import { createWords, type Locale, type Words } from "./words"

/** Something the player must know, on top of the game or in place of it. */
export type Notice =
  | Readonly<{ kind: "needsWebGL" | "lost" }>
  | Readonly<{ kind: "waiting" | "taken"; seat: Seat }>

export type AppProps = Readonly<{
  locale: Locale
  /** The game under the UI, or null while there is none, as the notice says. */
  playing: Playing | null
  notice: Notice | null
}>

const textOf = (words: Words, notice: Notice) => {
  switch (notice.kind) {
    case "needsWebGL":
      return words.needsWebGL()
    case "lost":
      return words.lost()
    case "waiting":
      return words.waitingFor(notice.seat)
    case "taken":
      return words.taken(notice.seat)
  }
}

export const App = ({ locale, playing, notice }: AppProps) => {
  const words = useMemo(() => createWords(locale), [locale])
  return (
    <div className="ui" lang={locale}>
      {playing && <GameHud words={words} playing={playing} />}
      {notice && (
        <p
          className="message note"
          role={notice.kind === "needsWebGL" ? "alert" : "status"}
        >
          {textOf(words, notice)}
        </p>
      )}
    </div>
  )
}
