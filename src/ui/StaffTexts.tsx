import type { TextsHud } from "./hud"
import type { TextId, Words } from "./words"

/** Who sent each text, and when. Names are the same in every language. */
export const STAFF_TEXTS: Readonly<
  Record<
    TextId,
    Readonly<{ from: string; at: Readonly<{ hour: number; minute: number }> }>
  >
> = {
  sick: { from: "Nora", at: { hour: 5, minute: 11 } },
  quits: { from: "Hugo", at: { hour: 5, minute: 29 } },
}

type StaffTextsProps = Readonly<{ texts: TextsHud | null; words: Words }>

/**
 * The texts of the staff in the opening scene, as a phone shows them. It is
 * there without any too, or the first one wouldn't be read out.
 */
export const StaffTexts = ({ texts, words }: StaffTextsProps) => (
  <div
    className="texts"
    aria-live="polite"
    data-leaving={texts?.isLeaving ?? false}
  >
    {texts?.come.map((id) => {
      const { from, at } = STAFF_TEXTS[id]
      return (
        <div key={id} className="text">
          <b>{from}</b> <time>{words.time(at)}</time> <p>{words.text(id)}</p>
        </div>
      )
    })}
  </div>
)
