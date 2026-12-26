import { useSyncExternalStore } from "react"
import type { MenuWords } from "@/src/shared/ui/menuWords"

/** Browsers tell of a gamepad once one of its buttons is pressed. */
const watchGamepads = (listener: () => void) => {
  window.addEventListener("gamepadconnected", listener)
  window.addEventListener("gamepaddisconnected", listener)
  return () => {
    window.removeEventListener("gamepadconnected", listener)
    window.removeEventListener("gamepaddisconnected", listener)
  }
}
const hasGamepad = () =>
  (navigator.getGamepads?.() ?? []).some((pad) => pad !== null)

/** The keys of the game, what a gamepad does if there is one, and how a room is cleaned. */
export const HowToPlay = ({ words }: Readonly<{ words: MenuWords }>) => (
  <section className="how-to">
    <h2>{words.menu("howTo")}</h2>
    <dl>
      <dt>
        {[..."WASD"].map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}{" "}
        {words.menu("or")} {words.menu("arrows")}
      </dt>
      <dd>{words.menu("move")}</dd>
      <dt>
        {words.hold()} <kbd>Shift</kbd> {words.menu("or")} {words.menu("click")}
      </dt>
      <dd>{words.menu("run")}</dd>
      <dt>
        <kbd>E</kbd> {words.menu("or")} <kbd>Enter</kbd>
      </dt>
      <dd>{words.menu("act")}</dd>
      <dt>
        {words.hold()} <kbd>E</kbd> {words.menu("or")} <kbd>Enter</kbd>
      </dt>
      <dd>{words.menu("work")}</dd>
      <dt>
        {[..."IOP"].map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </dt>
      <dd>{words.menu("zoom")}</dd>
      <dt>
        <kbd>Esc</kbd>
      </dt>
      <dd>{words.menu("openMenu")}</dd>
    </dl>
    {useSyncExternalStore(watchGamepads, hasGamepad) && (
      <p className="gamepad">{words.menu("gamepad")}</p>
    )}
    <details>
      <summary>{words.menu("cleanRoom")}</summary>
      <p>{words.menu("cleaning")}</p>
    </details>
  </section>
)
