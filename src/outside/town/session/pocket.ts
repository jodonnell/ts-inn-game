import type { Night } from "@/src/outside/town/sim/state"
import type { PadOptions } from "@/src/outside/combat/session/fightDevices"
import { laidOut, nextTo, type Mark, type Places, type Side } from "./places"
import {
  atCell,
  chestDoes,
  inCells,
  partingOf,
  type Store,
} from "@/src/outside/town/sim/chest"
import { CHEST, THROWS_AFTER } from "@/src/outside/town/sim/numbers"
import {
  placeOf,
  type Pack,
  type Place,
  type Way,
} from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { OWN_PACK } from "@/src/outside/town/sim/searching"

/*
 * What one does with what lies in a cupboard while its window is open: a mark goes over all
 * that can be seen in it and in one's backpack, and moves what it is on to the other side, or
 * turns it and shoves it about in the backpack. That can be opened alone as well.
 * Meanwhile these keys and buttons are for that, and for nothing else.
 */

type Deed = Way | `shove ${Way}` | "move" | "turn" | "all" | "leave" | number

/** What the chest is called among all that one looks into. */
const THE_CHEST = "chest"

/** What opens one's own backpack, and closes any window. */
const OPENS = { keys: ["Tab", "KeyB"], button: 8 }
/** What throws away what is marked, at home alone: held for THROWS_AFTER. By gamepad it is LT. */
const THROWS = { key: "KeyX", button: 6 }
/** While it is held, the directions of the cross shove. */
const SHOVES = 4

const KEYS: ReadonlyMap<string, Deed> = new Map<string, Deed>([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["KeyE", "move"],
  ["Enter", "move"],
  ["NumpadEnter", "move"],
  ["KeyR", "turn"],
  ["KeyF", "all"],
  ...OPENS.keys.map((key) => [key, "leave"] as const),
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
    [2, "turn"],
    [3, "all"],
    [1, "leave"],
    [OPENS.button, "leave"],
  ] as const),
]
const WAYS = [12, 13, 14, 15]

/**
 * Whether the menu or the like is over the game: then all keys and buttons are for that. Not
 * the title that fades out as one begins.
 */
const isInMenu = () =>
  document.querySelector('[aria-modal="true"]:not([inert] *)') !== null

const isWay = (deed: Deed): deed is Way =>
  deed === "up" || deed === "down" || deed === "left" || deed === "right"

export type Pocket = Readonly<{
  /** What it is on, or null if there is nothing to be moved, or no window. */
  mark: () => Mark | null
  /** Where all of it lies, or null if there is no window. It stays the same until that changes. */
  places: () => Places | null
  /** How far what is marked is thrown away, from 0 to 1. */
  throwing: () => number
  /** Calls back when the mark moves, or that goes on. Returns a function that stops it. */
  watch: (listener: () => void) => () => void
  /** Puts it on something, as a mouse over that does. */
  pointAt: (mark: Mark) => void
  /** What a click does: see searching.ts in sim/town. */
  choose: (choice: string) => void
  /** Has what turns call this for as long as the mouse holds something. Returns what ends it. */
  hold: (onTurn: () => void) => () => void
}>

/** What somebody may look into: what they search outside, or the chest at home if they have it open. */
export type Looks = Readonly<{
  id: string
  night?: Night
  chest?: Store | null
  /** Somebody buys what is in the chest and in their backpack. Nothing goes across then. */
  sells?: boolean
  /** What somebody makes for them, by the choice for it and where that is: see BenchWindow in src/game/ui. */
  makes?: readonly Made[] | null
}>
type Made = Readonly<{ choice: string; x: number; y: number }>

/** What they do look into, and what is in it: each at its number, or its cell in the chest. */
type Beside = Readonly<{
  id: string
  spot: string
  store?: Store
  sells?: boolean
  there: readonly (LootId | "covered" | null)[]
  /** The choices instead of things. */
  makes?: readonly string[]
  /** Where each lies, if that is a matter of the rules. */
  at?: readonly Place[]
  pack: Pack
}>

const besideOf = (looks: Looks): Beside | null => {
  const { id, night, chest, sells, makes } = looks
  if (makes)
    return {
      ...{ id, spot: "bench", there: [], pack: [] },
      makes: makes.map(({ choice }) => choice),
      at: makes.map(({ x, y }) => ({ x, y, width: 1, height: 1 })),
    }
  if (chest) {
    const there = inCells(chest.chest)
    const at = there.map((_, cell): Place => {
      const lies = chest.chest[atCell(chest.chest, cell)]
      if (lies) return placeOf(lies)
      const { columns } = CHEST
      const [x, y] = [cell % columns, Math.floor(cell / columns)]
      return { ...{ x, y }, ...{ width: 1, height: 1 } }
    })
    return {
      ...{ id, spot: THE_CHEST, store: chest, sells },
      ...{ there, at, pack: chest.packs[id] ?? [] },
    }
  }
  const search = night?.searches[id]
  if (!night || !search) return null
  const { spot } = search
  const { shown } = night.uncovered[spot] ?? { shown: 0 }
  const there = (night.lies[spot] ?? []).map((what, i) =>
    i < shown ? what : "covered",
  )
  return { id, spot, there, pack: night.packs[id] ?? [] }
}

/** The choice that sells what is marked, or throws it away: it says what that is. */
const partingWith = (
  how: "sell" | "trash",
  { there, pack }: Beside,
  { side, i }: Mark,
): string | null => {
  const isThere = side === "there"
  const what = isThere ? there[i] : pack[i]?.what
  return what && what !== "covered" ? partingOf(how, what, i, isThere) : null
}

/** What can be marked on each side: what is uncovered, and all in one's backpack. */
const marksIn = ({
  there,
  pack,
  makes,
}: Beside): Readonly<Record<Side, number[]>> => ({
  there:
    makes?.map((_, i) => i) ??
    there.flatMap((what, i) =>
      what === null || what === "covered" ? [] : [i],
    ),
  pack: pack.map((_, i) => i),
})

const placesIn = (
  { there, at, pack }: Beside,
  before: Places | null,
): Places => ({
  there: at ?? laidOut(there, before?.there),
  pack: pack.map(placeOf),
})

/** A thing in the chest that was in one cell, and will be in another. */
type Goes = Readonly<{ what: LootId; from: number; to: number }>

/** Where what lies in this cell of the chest will be once this is done, if it goes anywhere. */
const goesTo = (
  { id, store }: Beside,
  from: number,
  choice: string,
): Goes | null => {
  if (!store) return null
  const i = atCell(store.chest, from)
  const next = chestDoes(store, id, choice).chest[i]
  if (!next) return null
  const to = next.y * CHEST.columns + next.x
  return to === from ? null : { what: next.what, from, to }
}

export const createPocket = (
  look: () => Looks | null | undefined,
  {
    gamepads = () => navigator.getGamepads?.() ?? [],
    hasFocus = () => document.hasFocus(),
  }: PadOptions = {},
) => {
  let deeds: Deed[] = []
  let clicked: string | null = null
  let mark: Mark | null = null
  /** What the mark goes along with, once that is where it was shoved to. */
  let goes: Goes | null = null
  let laid: Readonly<{ spot: string; places: Places }> | null = null
  let held: ReadonlySet<number> = new Set()
  /** Their own backpack is to be opened in the next step. */
  let opens = false
  let turnsHeld: (() => void) | null = null
  /** What is held to throw what is marked away, and for how many steps by now. */
  let throws: Readonly<{
    by: "key" | "pad"
    steps: number
    /** The choice that it began with: what it is, and where. */
    choice?: string
  }> | null = null
  /** It was let go of on the gamepad, which is told in the next step. */
  let isLetGo = false
  const watchers = new Set<() => void>()

  const seen = () => {
    const all = look()
    return all ? besideOf(all) : null
  }
  const places = (): Places | null => {
    const open = seen()
    if (!open) {
      laid = null
      return null
    }
    const { spot } = open
    const before = laid?.spot === spot ? laid.places : null
    const next = placesIn(open, before)
    if (!before || JSON.stringify(next) !== JSON.stringify(before))
      laid = { spot, places: next }
    return laid!.places
  }
  const tell = () => watchers.forEach((watcher) => watcher())
  const put = (next: Mark | null) => {
    if (next?.side === mark?.side && next?.i === mark?.i) return
    mark = next
    tell()
  }
  const throwBy = (by: "key" | "pad") => {
    if (turnsHeld) return
    throws = { by, steps: 0 }
    isLetGo = false
  }
  const letGo = () => {
    isLetGo = false
    if (!throws) return
    throws = null
    tell()
  }
  /** One more step of holding it, and what is thrown away by that. It is let go of before another. */
  const throwOn = (): string | null => {
    const open = seen()
    if (!throws || !open) return null
    const choice = open.store && mark && partingWith("trash", open, mark)
    // A friend may have taken it, and something else lies there or is marked now.
    if (!choice || (throws.choice ?? choice) !== choice) {
      letGo()
      return null
    }
    throws = { ...throws, choice, steps: throws.steps + 1 }
    if (throws.steps < THROWS_AFTER) {
      tell()
      return null
    }
    letGo()
    return choice
  }
  /** Has the mark on something that is there: on the next one, if it was taken. */
  const settle = () => {
    const open = seen()
    if (!open) return put(null)
    if (goes && open.there[goes.from] === null) {
      const { what, from, to } = goes
      goes = null
      const isOnIt = mark?.side === "there" && mark.i === from
      if (isOnIt && open.there[to] === what)
        return put({ side: "there", i: to })
    }
    const all = marksIn(open)
    // One comes to the chest to put things away, if one has any.
    const isPack =
      open.spot === OWN_PACK ||
      (open.spot === THE_CHEST && open.pack.length > 0)
    const first = isPack ? "pack" : "there"
    const side = mark && all[mark.side].length > 0 ? mark.side : first
    const marks = all[side]
    const at = mark?.side === side ? mark.i : 0
    const next = marks.find((i) => i >= at) ?? marks.at(-1)
    put(next === undefined ? null : { side, i: next })
  }
  const begin = (deed: Deed, isShoved: boolean) => {
    if (deed === "turn" && turnsHeld) turnsHeld()
    else deeds.push(isShoved && isWay(deed) ? `shove ${deed}` : deed)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === THROWS.key && seen()?.store && !isInMenu()) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) throwBy("key")
      return
    }
    const deed = KEYS.get(event.code)
    if (deed === undefined) return
    if (event.ctrlKey || event.metaKey || event.altKey || isInMenu()) return
    // The focus would go to a button on the screen, and out of the game in the end.
    if (event.code === "Tab" && (look()?.night || seen()))
      event.preventDefault()
    if (!seen()) {
      if (OPENS.keys.includes(event.code) && !event.repeat) opens = true
      return
    }
    event.preventDefault()
    // Neither for the fight nor for the inn.
    event.stopImmediatePropagation()
    if (!event.repeat) begin(deed, event.shiftKey)
  }
  const onKeyUp = ({ code }: KeyboardEvent) => {
    if (code === THROWS.key && throws?.by === "key") letGo()
  }
  window.addEventListener("keydown", onKeyDown, { capture: true })
  window.addEventListener("keyup", onKeyUp, { capture: true })
  window.addEventListener("blur", letGo)

  const step = (deed: Deed): string | null => {
    const open = seen()
    if (!open) return null
    const all = marksIn(open)
    const isChest = open.spot === THE_CHEST
    if (open.makes) {
      if (deed === "leave") return deed
      if (deed === "move") return open.makes[mark?.i ?? -1] ?? null
      if (typeof deed === "number") return open.makes[deed] ?? null
      if (!isWay(deed)) return null
    }
    if (open.sells && (typeof deed === "number" || deed === "all")) return null
    if (typeof deed === "number") {
      const i = isChest ? all.there[deed] : deed
      return i === undefined ? null : `take ${i}`
    }
    if (deed === "all" || deed === "leave") return deed
    if (deed === "move") {
      if (!mark) return null
      if (open.sells) return partingWith("sell", open, mark)
      return `${mark.side === "there" ? "take" : "drop"} ${mark.i}`
    }
    if (!isWay(deed)) {
      const isThere = isChest && mark?.side === "there"
      if (!mark || (mark.side !== "pack" && !isThere)) return null
      const [does, way] = deed.split(" ")
      const choice = [
        ...[does, mark.i, ...(way ? [way] : [])],
        ...(isThere ? ["there"] : []),
      ].join(" ")
      if (isThere) goes = goesTo(open, mark.i, choice)
      return choice
    }
    if (mark) {
      const columns = isChest ? CHEST.columns : undefined
      put(nextTo(places()!, all, mark, deed, columns) ?? mark)
    }
    // Nothing is left of what was found.
    else if (all.pack.length > 0) put({ side: "pack", i: all.pack[0] })
    return null
  }

  const pocket: Pocket = {
    mark: () => mark,
    places,
    throwing: () => (throws ? throws.steps / THROWS_AFTER : 0),
    watch(listener) {
      watchers.add(listener)
      return () => watchers.delete(listener)
    },
    pointAt: put,
    choose: (choice) => void (clicked = choice),
    hold(onTurn) {
      letGo()
      turnsHeld = onTurn
      return () => {
        if (turnsHeld === onTurn) turnsHeld = null
      }
    },
  }
  return {
    ...pocket,
    /** Looks at the gamepads again. The game isn't asked for anything now: it is about to go on. */
    update() {
      const down = new Set<number>()
      if (hasFocus())
        for (const pad of gamepads())
          pad?.buttons.forEach(({ pressed }, i) => pressed && down.add(i))
      for (const [button, deed] of BUTTONS) {
        if (!down.has(button) || held.has(button) || isInMenu()) continue
        begin(deed, down.has(SHOVES))
        // Whether it opens or closes is known only in the next step.
        if (button === OPENS.button) opens = true
      }
      const isDown = down.has(THROWS.button)
      if (isDown && !held.has(THROWS.button) && !isInMenu()) throwBy("pad")
      if (!isDown && throws?.by === "pad") isLetGo = true
      held = down
    },
    /**
     * What is done in the next step, one thing at a time, or null while there is no window and
     * none is to be opened.
     * `isWay` says that the directions of a gamepad's cross are held, which walk elsewhere.
     */
    take(): Readonly<{ choice: string | null; isWay: boolean }> | null {
      if (!seen()) {
        deeds = []
        clicked = null
        letGo()
        put(null)
        const isAsked = opens && look()?.night !== undefined
        opens = false
        return isAsked ? { choice: OWN_PACK, isWay: false } : null
      }
      opens = false
      if (isLetGo) letGo()
      settle()
      let choice = clicked
      clicked = null
      while (choice === null && deeds.length > 0) choice = step(deeds.shift()!)
      choice ??= throwOn()
      return { choice, isWay: WAYS.some((button) => held.has(button)) }
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown, { capture: true })
      window.removeEventListener("keyup", onKeyUp, { capture: true })
      window.removeEventListener("blur", letGo)
    },
  }
}
