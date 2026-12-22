import { useEffect, useId, useRef } from "react"
import type { Controls } from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import type { ReportHud } from "./hud"
import { ONE_PRESS, useFocusBack, useScreenFocus } from "./menuKeys"
import type { Words } from "./words"

/** Drawn, as a font may have none. Screen readers are told how many. */
const Stars = ({ stars, words }: Readonly<{ stars: number; words: Words }>) => (
  <span className="stars" role="img" aria-label={words.stars(stars)}>
    {Array.from({ length: CONFIG.stars.most }, (_, index) => (
      <i key={index} data-is-given={index < stars} />
    ))}
  </span>
)

type ReportProps = Readonly<{
  report: ReportHud
  words: Words
  controls: Controls
}>

/** How the morning went, in a window over the game. */
export const Report = ({
  report: { toPay, stay, undone, binsLeft },
  words,
  controls: { confirm },
}: ReportProps) => {
  const [title, about] = [useId(), useId()]
  const screen = useRef<HTMLDivElement>(null)
  useFocusBack()
  useScreenFocus(screen, "report")
  // E and the gamepad go through the controls by themselves. Like them, nothing
  // here closes it before it can be: see `askedOf`.
  useEffect(() => {
    const onKeyDown = ({ key, repeat, isComposing }: KeyboardEvent) => {
      if (repeat || isComposing) return
      if (key === "Escape" || key === "Enter") confirm()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [confirm])
  return (
    <div ref={screen} className="report" {...ONE_PRESS}>
      <div
        className="note"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        aria-describedby={about}
      >
        <h2 id={title}>{words.report("title")}</h2>
        <dl id={about}>
          <dt>{words.report("toPay")}</dt>
          <dd className="to-pay">{toPay}</dd>
          <dt>{words.report("stay")}</dt>
          {stay ? (
            <>
              <dd>
                <Stars stars={stay.stars} words={words} />
              </dd>
              {stay.reasons.length === 0 && <dd>{words.report("ready")}</dd>}
              {stay.reasons.map((reason) => (
                <dd key={reason}>{words.reason(reason)}</dd>
              ))}
            </>
          ) : (
            <dd>{words.report("leftWithout")}</dd>
          )}
          {undone.length + binsLeft.length > 0 && (
            <dt>{words.report("undone")}</dt>
          )}
          {undone.map((each) => (
            <dd key={each.room}>{words.notMadeUp(each)}</dd>
          ))}
          {binsLeft.map((each) => (
            <dd key={each.room}>{words.binLeft(each)}</dd>
          ))}
        </dl>
        <button type="button" data-focus onClick={confirm}>
          {words.choice("playOn", null)}
        </button>
      </div>
    </div>
  )
}
