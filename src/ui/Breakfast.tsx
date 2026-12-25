import type { OrderHud } from "./hud/kitchen"
import type { Words } from "./words"

type BreakfastProps = Readonly<{ orders: readonly OrderHud[]; words: Words }>

/** The note at the edge of the screen that says who wants what for breakfast, and when. */
export const Breakfast = ({ orders, words }: BreakfastProps) =>
  orders.length > 0 && (
    <section className="breakfast note" aria-label={words.kitchen("breakfast")}>
      <h2>{words.kitchen("breakfast")}</h2>
      <ul>
        {orders.map(({ guest, room, what, by, isLate }) => (
          <li key={guest} data-late={isLate}>
            <time>{words.time(by)}</time>
            <span>{words.roomNumber(room)}</span>
            <span>{words.dish(what)}</span>
            {isLate && <em>{words.kitchen("late")}</em>}
          </li>
        ))}
      </ul>
    </section>
  )
