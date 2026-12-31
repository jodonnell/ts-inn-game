import type { StreetControls } from "@/src/outside/town/session/streetControls"
import type { Action, Presses } from "@/src/shared/session/devices"
import { isGiving, type Said } from "@/src/game/sim/refuge/talk"

/* What a player does in the diner: they walk about, and stand still to answer who talks to them. */

const PICKS: readonly Action[] = ["pick1", "pick2", "pick3", "pick4"]
/** So many steps after a line came nobody can have read it, so E does nothing yet. */
// A quarter of a second
const READS = 5

type Options = Readonly<{
  fight: Pick<StreetControls, "takeInput" | "live" | "release">
  presses: Presses
  /** What is said now, and all that can be answered. */
  talk: () => Said | null
  /** Whether it is told what became of the night, which E ends. */
  isTold: () => boolean
}>

export const createRefugeControls = ({
  fight,
  presses,
  talk,
  isTold,
}: Options) => {
  /** The answer that is marked, by its name: which others there are changes with what a friend does. */
  let marked: string | null = null
  let line = ""
  let age = 0
  let chosen: string | null = null
  const watchers = new Set<() => void>()
  const changed = () => watchers.forEach((watcher) => watcher())
  const mark = (next: string | null) => {
    if (next === marked) return
    marked = next
    changed()
  }

  const unwatch = presses.watchPresses((action) => {
    if (isTold()) {
      if (action === "interact" && age >= READS) chosen = "wake"
      return
    }
    const said = talk()
    if (!said) return
    const { choices } = said
    const picked = choices[PICKS.indexOf(action)]
    // What is given has no number: it is marked, or dragged.
    if (picked && !isGiving(picked)) chosen = picked
    if (action === "interact" && age >= READS) chosen = marked
    // The cards of the workbench lie side by side.
    const isWide = said.with === "bench"
    const isNext =
      action === "down" ||
      action === "answerDown" ||
      (isWide && action === "right")
    const isLast =
      action === "up" || action === "answerUp" || (isWide && action === "left")
    const by = Number(isNext) - Number(isLast)
    if (by === 0) return
    const next = choices.indexOf(marked ?? "") + by
    mark(choices[(next + choices.length) % choices.length])
  })

  /** Begins anew with each thing that is said. */
  const look = () => {
    const said = talk()
    const now = isTold() ? "told" : said ? `${said.with} ${said.line}` : ""
    const choices = said?.choices ?? []
    if (now === line) {
      age += 1
      // Not another in its place, or E pressed twice would do that too.
      if (marked !== null && !choices.includes(marked))
        mark(choices.includes("bye") ? "bye" : (choices[0] ?? null))
      return
    }
    line = now
    age = 0
    chosen = null
    mark(choices[0] ?? null)
  }
  const isAnswering = () => talk() !== null || isTold()

  return {
    takeInput() {
      look()
      const input = fight.takeInput()
      if (!isAnswering()) return input
      const choice = chosen
      chosen = null
      return {
        ...{ ...input, moveX: 0 as const, moveY: 0 as const },
        ...{ interactPressed: false, interactHeld: false, choice },
      }
    },
    live() {
      const input = fight.live()
      return isAnswering()
        ? { ...input, moveX: 0 as const, moveY: 0 as const }
        : input
    },
    /** Also what was picked: a menu over it is worked with the same keys. */
    release() {
      chosen = null
      fight.release()
    },
    /** What E would pick, or null while there is nothing to answer. */
    cursor: () => marked,
    watchCursor(listener: () => void) {
      watchers.add(listener)
      return () => void watchers.delete(listener)
    },
    pointAt(choice: string) {
      if (talk()?.choices.includes(choice)) mark(choice)
    },
    choose(choice: string) {
      chosen = choice
    },
    dispose: unwatch,
  }
}
export type RefugeControls = ReturnType<typeof createRefugeControls>
