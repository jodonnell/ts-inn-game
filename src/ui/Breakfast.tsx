import type { Hud } from "./hud"
import type { Words } from "./words"

type BreakfastProps = Readonly<{
  hud: Pick<
    Hud,
    "orders" | "cooking" | "tray" | "needsBothHands" | "hasNoTrays" | "foodLeft"
  >
  words: Words
}>

/**
 * The note at the edge of the screen that says who wants what for breakfast, and when, and
 * in the kitchen how far that is. It says as well whether what one carries is still hot.
 */
export const Breakfast = ({
  hud: { orders, cooking, tray, needsBothHands, hasNoTrays, foodLeft },
  words,
}: BreakfastProps) =>
  (orders.length + cooking.length > 0 ||
    tray ||
    needsBothHands ||
    hasNoTrays) && (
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
        {tray && (
          <li data-how={tray}>
            {`${words.kitchen("onTray")}: ${words.kitchen(tray)}`}
          </li>
        )}
      </ul>
      {foodLeft && <p>{words.foodLeft(foodLeft)}</p>}
      {needsBothHands && <p>{words.kitchen("needsBothHands")}</p>}
      {hasNoTrays && <p>{words.kitchen("noTrays")}</p>}
    </section>
  )
