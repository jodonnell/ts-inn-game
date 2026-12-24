import type { CSSProperties } from "react"
import { TITLE } from "@/src/sim/ending"

/** How many sparks fly off each word, and off the last. */
const SPARKS = { few: 12, many: 34 }

/** Each its own way and as far as it gets, the same every time. */
const sparksOf = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const far = 0.45 + 0.55 * ((i * 0.618) % 1)
    return {
      "--turn": `${(360 * i) / count + 23 * far}deg`,
      "--far": far,
    } as CSSProperties
  })

/**
 * The title, over the black at the end of the first day: a word at a time, each where it
 * will stand once all have come. Each is slammed down with a flash and sparks, and shakes
 * all that is there already. The last goes insane, a letter at a time.
 */
export const Title = ({
  come,
}: Readonly<{
  /** How many of its words have come. */
  come: number
}>) => {
  const isAll = come === TITLE.length
  return (
    <div className="ending-title" data-come={come}>
      {isAll && <div className="rays" />}
      <p aria-live="assertive">
        {TITLE.map(({ word }, i) => (
          <span
            key={word}
            style={{ visibility: i < come ? "visible" : "hidden" }}
          >
            {i === come - 1 && (
              <i className="burst">
                {sparksOf(isAll ? SPARKS.many : SPARKS.few).map((style, at) => (
                  <i key={at} style={style} />
                ))}
              </i>
            )}
            <em>
              {i < TITLE.length - 1
                ? word
                : [...word].map((letter, at) => <b key={at}>{letter}</b>)}
            </em>
          </span>
        ))}
      </p>
    </div>
  )
}
