import { useMemo } from "react"
import { GameHud, type Playing } from "./GameHud"
import { createWords, type Locale } from "./words"

export type AppProps = Readonly<{
  locale: Locale
  /** The game under the UI, or null if it can't be drawn. */
  playing: Playing | null
}>

export const App = ({ locale, playing }: AppProps) => {
  const words = useMemo(() => createWords(locale), [locale])
  return (
    <div className="ui" lang={locale}>
      {playing ? (
        <GameHud words={words} playing={playing} />
      ) : (
        <p className="message note" role="alert">
          {words.needsWebGL()}
        </p>
      )}
    </div>
  )
}
