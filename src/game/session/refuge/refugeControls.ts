import type { StreetControls } from "@/src/outside/town/session/streetControls"
import type { Action, Presses } from "@/src/shared/session/devices"
import { isGiving, type Said } from "@/src/game/sim/refuge/talk"

/* What a player does in the diner: they walk about, and stand still to answer who talks to them. */

const PICKS: readonly Action[] = ["pick1", "pick2", "pick3", "pick4"]
/** So many steps after a line came nobody can have read it, so E does nothing yet. */
// A quarter of a second
const READS = 5

type Options = Readonly<{
  fight: Pick<StreetControls, "takeInput" | "live">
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
  let cursor = 0
  let line = ""
  let age = 0
  let chosen: string | null = null
  const watchers = new Set<() => void>()
  const changed = () => watchers.forEach((watcher) => watcher())
  const moveTo = (next: number) => {
    if (next === cursor) return
    cursor = next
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
    if (action === "interact" && age >= READS) chosen = choices[cursor]
    const by =
      Number(action === "down" || action === "answerDown") -
      Number(action === "up" || action === "answerUp")
    if (by !== 0) moveTo((cursor + by + choices.length) % choices.length)
  })

  /** Begins anew with each thing that is said. */
  const look = () => {
    const said = talk()
    const now = isTold() ? "told" : said ? `${said.with} ${said.line}` : ""
    const many = said?.choices.length ?? 0
    if (now === line) {
      age += 1
      if (cursor >= many) moveTo(0)
      return
    }
    line = now
    age = 0
    chosen = null
    moveTo(0)
  }
  const isAnswering = () => talk() !== null || isTold()

  return {
    takeInput(...told: Parameters<StreetControls["takeInput"]>) {
      look()
      const input = fight.takeInput(...told)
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
    /** What E would pick, or null while there is nothing to answer. */
    cursor: () => talk()?.choices[cursor] ?? null,
    watchCursor(listener: () => void) {
      watchers.add(listener)
      return () => void watchers.delete(listener)
    },
    pointAt(choice: string) {
      const at = talk()?.choices.indexOf(choice) ?? -1
      if (at >= 0) moveTo(at)
    },
    choose(choice: string) {
      chosen = choice
    },
    dispose: unwatch,
  }
}
export type RefugeControls = ReturnType<typeof createRefugeControls>
