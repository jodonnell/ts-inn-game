import { useMemo, useState } from "react"
import type { Seat } from "@/src/session/claimSeat"
import { GameHud, type Playing } from "./GameHud"
import { ReportWarmUp } from "./ReportWarmUp"
import { StartScreen, type Start } from "./StartScreen"
import { createWords, type Locale, type Words } from "./words"

/** Something the player must know, on top of the game or in place of it. */
export type Notice =
  | Readonly<{ kind: "needsWebGL" | "otherVersion" | "lost" }>
  | Readonly<{ kind: "waiting" | "taken"; seat: Seat }>

export type AppProps = Readonly<{
  locale: Locale
  /** The game under the UI, or null while there is none, as the notice says. */
  playing: Playing | null
  notice: Notice | null
  /** The menu, while there is no game. */
  start?: Start | null
  /** Leaves a game that can't go on, for the menu. Windows with a seat have none. */
  onLeave?: (() => void) | null
}>

const textOf = (words: Words, notice: Notice) => {
  switch (notice.kind) {
    case "needsWebGL":
      return words.needsWebGL()
    case "otherVersion":
      return words.otherVersion()
    case "lost":
      return words.lost()
    case "waiting":
      return words.waitingFor(notice.seat)
    case "taken":
      return words.taken(notice.seat)
  }
}

export const App = ({ locale, playing, notice, start, onLeave }: AppProps) => {
  const words = useMemo(() => createWords(locale), [locale])
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  return (
    <div className="ui" lang={locale}>
      {start && <StartScreen words={words} start={start} />}
      {playing && (
        <GameHud
          words={words}
          playing={playing}
          isLost={notice?.kind === "lost"}
          onMenu={setIsMenuOpen}
        />
      )}
      {/* The menu over a game says it itself, and has a way out too. */}
      {notice && !isMenuOpen && (
        <div className="message note">
          <p role={notice.kind === "needsWebGL" ? "alert" : "status"}>
            {textOf(words, notice)}
          </p>
          {onLeave && (
            <button type="button" onClick={onLeave}>
              {words.menu("toMain")}
            </button>
          )}
        </div>
      )}
      <ReportWarmUp words={words} />
    </div>
  )
}
