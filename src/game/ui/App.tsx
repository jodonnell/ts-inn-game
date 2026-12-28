import { useMemo, useState } from "react"
import type { Seat } from "@/src/shared/session/claimSeat"
import { configOf } from "../sim/config"
import { GameHud, type Playing } from "@/src/ui/GameHud"
import { ReportWarmUp } from "@/src/ui/ReportWarmUp"
import { StartScreen, type Start } from "@/src/ui/StartScreen"
import { OpeningOver, useOpening, type OpeningShown } from "./OpeningOver"
import { TownHud } from "./TownHud"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { createWords, type Words } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"

/** Something the player must know, on top of the game or in place of it. */
export type Notice =
  | Readonly<{ kind: "needsWebGL" | "otherVersion" | "lost" }>
  | Readonly<{ kind: "waiting" | "taken"; seat: Seat }>

export type AppProps = Readonly<{
  locale: Locale
  /** The game under the UI, or null while there is none, as the notice says. */
  playing: Playing | null
  /** The fight under the UI, in place of a game at the inn. */
  yard?: StreetPlaying | null
  /** Told as each piece of what was brought home from the town is counted up. */
  onCount?: (piece: "piece" | "all") => void
  /** What one does at the chest of an inn with a town: see pocket.ts. */
  pocket?: Pocket
  /** What there is to see of the opening, in a game that may have one. */
  opening?: OpeningShown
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

export const App = ({
  locale,
  playing,
  yard,
  onCount,
  pocket,
  opening,
  notice,
  start,
  onLeave,
}: AppProps) => {
  const words = useMemo(() => createWords(locale), [locale])
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const opens = useOpening(opening)
  return (
    <div className={opens ? "ui in-opening" : "ui"} lang={locale}>
      {start && <StartScreen words={words} start={start} />}
      {playing && (
        <GameHud
          words={words}
          playing={playing}
          configOf={configOf}
          isLost={notice?.kind === "lost"}
          onMenu={setIsMenuOpen}
        />
      )}
      {playing && !opens && (
        <TownHud
          {...{ locale, world: playing.world, playerId: playing.playerId }}
          pictures={playing.pictures}
          onCount={onCount}
          pocket={pocket}
        />
      )}
      {yard && (
        <StreetYardHud
          {...{ locale, words }}
          playing={yard}
          isLost={notice?.kind === "lost"}
          onMenu={setIsMenuOpen}
        />
      )}
      {opening && opens && !isMenuOpen && (
        <OpeningOver {...{ hud: opens, shown: opening, locale }} />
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
