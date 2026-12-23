import { TITLE } from "@/src/sim/ending"

/**
 * The title, over the black at the end of the first day: a word at a time, each where it
 * will stand once all have come.
 */
export const Title = ({
  come,
}: Readonly<{
  /** How many of its words have come. */
  come: number
}>) => (
  <p className="ending-title" aria-live="assertive">
    {TITLE.map(({ word }, i) => (
      <span key={word} style={{ visibility: i < come ? "visible" : "hidden" }}>
        {word}
      </span>
    ))}
  </p>
)
