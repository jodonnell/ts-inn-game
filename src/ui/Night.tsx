import type { Hud } from "./hud"
import type { Words } from "./words"

type NightProps = Readonly<{
  hud: Pick<Hud, "clock" | "inBed" | "canGetUp" | "isDim" | "ending">
  words: Words
  /** The other player's name, or nothing. */
  friend: string
}>

/**
 * The dark over the game for who is in bed, with how late it is, and who they wait
 * for. Whoever fell asleep on the floor sees themselves there while they read.
 * It is there by day as well, for it to fade in and out. Under the title of the
 * first day it is dark already, as they are in bed once that is over.
 */
export const Night = ({
  hud: { clock, inBed, canGetUp, isDim, ending },
  words,
  friend,
}: NightProps) => (
  <div
    className="night"
    data-is-dark={inBed !== null || (ending !== null && ending.title !== null)}
    data-is-dim={isDim}
  >
    {inBed && inBed !== "reading" && clock && (
      <div className="in-bed">
        <p className="how-late">
          <time>{words.time(clock)}</time>
        </p>
        {inBed !== "night" && (
          <>
            <p role="status">
              {inBed === "disturbed"
                ? words.bedDisturbed()
                : inBed === "waitingToRead"
                  ? words.bedWaitingToRead(friend)
                  : words.bedWaiting(friend)}
            </p>
            {canGetUp && (
              <p>
                <kbd>E</kbd> {words.getUp()}
              </p>
            )}
          </>
        )}
      </div>
    )}
  </div>
)
