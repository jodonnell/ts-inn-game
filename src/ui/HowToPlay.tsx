import type { Words } from "./words"

/** The keys of the game, and how a room is cleaned. */
export const HowToPlay = ({ words }: Readonly<{ words: Words }>) => (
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
        {words.hold()} <kbd>Shift</kbd>
      </dt>
      <dd>{words.menu("run")}</dd>
      <dt>
        <kbd>E</kbd>
      </dt>
      <dd>{words.menu("act")}</dd>
      <dt>
        {words.hold()} <kbd>E</kbd>
      </dt>
      <dd>{words.menu("work")}</dd>
      <dt>
        {words.menu("wheel")} {words.menu("or")} <kbd>I</kbd> <kbd>P</kbd>
      </dt>
      <dd>{words.menu("zoom")}</dd>
      <dt>
        <kbd>O</kbd>
      </dt>
      <dd>{words.menu("usualZoom")}</dd>
      <dt>
        <kbd>Esc</kbd>
      </dt>
      <dd>{words.menu("openMenu")}</dd>
    </dl>
    <details>
      <summary>{words.menu("cleanRoom")}</summary>
      <p>{words.menu("cleaning")}</p>
    </details>
  </section>
)
