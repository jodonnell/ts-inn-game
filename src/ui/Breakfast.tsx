import type { CookingHud, OrderHud } from "./hud/kitchen"
import type { Words } from "./words"

type BreakfastProps = Readonly<{
  orders: readonly OrderHud[]
  cooking: readonly CookingHud[]
  words: Words
}>

/**
 * The note at the edge of the screen that says who wants what for breakfast, and when, and
 * in the kitchen how far that is.
 */
export const Breakfast = ({ orders, cooking, words }: BreakfastProps) =>
  orders.length + cooking.length > 0 && (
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
        {cooking.map(({ course, how }) => (
          <li key={course} data-how={how}>
            {`${words.dish(course)}: ${words.kitchen(how)}`}
          </li>
        ))}
      </ul>
    </section>
  )
