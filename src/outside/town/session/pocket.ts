import type { Night } from "@/src/outside/town/sim/state"
import type { PadOptions } from "@/src/outside/combat/session/fightDevices"
import {
  laidOut,
  nextTo,
  packed,
  type Mark,
  type Places,
  type Side,
  type Way,
} from "./places"

/*
 * What one does with what lies in a cupboard while its window is open: a mark goes over all
 * that can be seen in it and in one's backpack, and moves what it is on to the other side.
 * Meanwhile these keys and buttons are for that, and for nothing else.
 */

type Deed = Way | "move" | "all" | "leave" | number

const KEYS: ReadonlyMap<string, Deed> = new Map<string, Deed>([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["KeyE", "move"],
  ["Enter", "move"],
  ["NumpadEnter", "move"],
  ["KeyF", "all"],
  ["KeyQ", "leave"],
  ["Escape", "leave"],
  ...Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, i] as const),
  ...Array.from({ length: 9 }, (_, i) => [`Numpad${i + 1}`, i] as const),
])
const BUTTONS: readonly (readonly [number, Deed])[] = [
  ...([
    [12, "up"],
    [13, "down"],
    [14, "left"],
    [15, "right"],
  ] as const),
  // A, X, Y and B
  ...([
    [0, "move"],
    [2, "move"],
    [3, "all"],
    [1, "leave"],
  ] as const),
]
const WAYS = [12, 13, 14, 15]

export type Pocket = Readonly<{
  /** What it is on, or null if there is nothing to be moved, or no window. */
  mark: () => Mark | null
  /** Where all of it lies, or null if there is no window. It stays the same until that changes. */
  places: () => Places | null
  /** Calls back when the mark moves. Returns a function that stops it. */
  watch: (listener: () => void) => () => void
  /** Puts it on something, as a mouse over that does. */
  pointAt: (mark: Mark) => void
  /** What a click does: see searching.ts in sim/town. */
  choose: (choice: string) => void
}>

/** What can be marked on each side: what is uncovered, and all in one's backpack. */
const marksIn = (
  night: Night,
  id: string,
): Readonly<Record<Side, number[]>> => {
  const { spot } = night.searches[id]
  const { shown } = night.uncovered[spot] ?? { shown: 0 }
  const there = (night.lies[spot] ?? [])
    .slice(0, shown)
    .flatMap((what, i) => (what === null ? [] : [i]))
  return { there, pack: (night.packs[id] ?? []).map((_, i) => i) }
}

const placesIn = (night: Night, id: string, before: Places | null): Places => {
  const { spot } = night.searches[id]
  const { shown } = night.uncovered[spot] ?? { shown: 0 }
  const there = (night.lies[spot] ?? []).map((what, i) =>
    i < shown ? what : "covered",
  )
  return {
    there: laidOut(there, before?.there),
    pack: packed(night.packs[id] ?? [], night.places),
  }
}

export const createPocket = (
  look: () => Readonly<{ id: string; night?: Night }> | null | undefined,
  {
    gamepads = () => navigator.getGamepads?.() ?? [],
    hasFocus = () => document.hasFocus(),
  }: PadOptions = {},
) => {
  let deeds: Deed[] = []
  let clicked: string | null = null
  let mark: Mark | null = null
  let laid: Readonly<{ spot: string; places: Places }> | null = null
  let held: ReadonlySet<number> = new Set()
  const watchers = new Set<() => void>()

  const seen = () => {
    const all = look()
    return all?.night?.searches[all.id]
      ? { id: all.id, night: all.night }
      : null
  }
  const places = (): Places | null => {
    const open = seen()
    if (!open) {
      laid = null
      return null
    }
    const { spot } = open.night.searches[open.id]
    const before = laid?.spot === spot ? laid.places : null
    const next = placesIn(open.night, open.id, before)
    if (!before || JSON.stringify(next) !== JSON.stringify(before))
      laid = { spot, places: next }
    return laid!.places
  }
  const put = (next: Mark | null) => {
    if (next?.side === mark?.side && next?.i === mark?.i) return
    mark = next
    watchers.forEach((watcher) => watcher())
  }
  /** Has the mark on something that is there: on the next one, if it was taken. */
  const settle = () => {
    const open = seen()
    if (!open) return put(null)
    const all = marksIn(open.night, open.id)
    const side = mark && all[mark.side].length > 0 ? mark.side : "there"
    const marks = all[side]
    const at = mark?.side === side ? mark.i : 0
    const next = marks.find((i) => i >= at) ?? marks.at(-1)
    put(next === undefined ? null : { side, i: next })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const deed = KEYS.get(event.code)
    if (deed === undefined || !seen()) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    // Neither for the fight nor for the inn.
    event.stopImmediatePropagation()
    if (!event.repeat) deeds.push(deed)
  }
  window.addEventListener("keydown", onKeyDown, { capture: true })

  const step = (deed: Deed): string | null => {
    const open = seen()
    if (!open) return null
    const all = marksIn(open.night, open.id)
    if (typeof deed === "number") return `take ${deed}`
    if (deed === "all" || deed === "leave") return deed
    if (deed === "move") {
      if (!mark) return null
      return `${mark.side === "there" ? "take" : "drop"} ${mark.i}`
    }
    if (mark) put(nextTo(places()!, all, mark, deed) ?? mark)
    // Nothing is left of what was found.
    else if (all.pack.length > 0) put({ side: "pack", i: all.pack[0] })
    return null
  }

  const pocket: Pocket = {
    mark: () => mark,
    places,
    watch(listener) {
      watchers.add(listener)
      return () => watchers.delete(listener)
    },
    pointAt: put,
    choose: (choice) => void (clicked = choice),
  }
  return {
    ...pocket,
    /** Looks at the gamepads again. The game isn't asked for anything now: it is about to go on. */
    update() {
      const down = new Set<number>()
      if (hasFocus())
        for (const pad of gamepads())
          pad?.buttons.forEach(({ pressed }, i) => pressed && down.add(i))
      for (const [button, deed] of BUTTONS)
        if (down.has(button) && !held.has(button)) deeds.push(deed)
      held = down
    },
    /**
     * What is done in the next step, one thing at a time, or null while there is no window.
     * `isWay` says that the directions of a gamepad's cross are held, which walk elsewhere.
     */
    take(): Readonly<{ choice: string | null; isWay: boolean }> | null {
      if (!seen()) {
        deeds = []
        clicked = null
        put(null)
        return null
      }
      settle()
      let choice = clicked
      clicked = null
      while (choice === null && deeds.length > 0) choice = step(deeds.shift()!)
      return { choice, isWay: WAYS.some((button) => held.has(button)) }
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown, { capture: true })
    },
  }
}
