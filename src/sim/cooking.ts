import { stepsIn } from "./clock"
import type { Config } from "./config"
import { keyCarriedBy } from "./keys"
import { withToWash } from "./kitchen"
import { firstFree, heldOf, without } from "./loose"
import type { Cooked, Course, Dish, GameState, Tray } from "./state"
import type { Furniture, Rect, World } from "./world"

/*
 * What is done in the kitchen. Toast and eggs are begun with empty hands, and each takes a
 * while by itself. Once it is done it is put on a tray that somebody has in hand. Toast has
 * popped up by then, and waits. Eggs burn: that can be put on one too, or thrown away.
 *
 * There are so many trays, each with its plate. One takes both hands. The state keeps those
 * that are off their shelf, in hand or lying about, with what is on them. So the shelf has
 * all the others.
 */

type Kitchen = Pick<GameState, "kitchen">
type Trays = Pick<GameState, "trays">
type Keys = Pick<GameState, "keys">

/** Which piece of furniture each is made on. */
export const MADE_ON = {
  toast: "toaster",
  eggs: "cooker",
} as const satisfies Record<Course, Furniture["kind"]>
export type Appliance = (typeof MADE_ON)[Course]
const COURSES = Object.keys(MADE_ON) as readonly Course[]

/** The pieces of a kitchen that something is done at. */
export type KitchenPiece = Appliance | "trays" | "sink" | "trash"

/** What a breakfast is made of. */
export const coursesOf = (what: Dish): readonly Course[] =>
  what === "both" ? COURSES : [what]

/** Whether what is on a tray is still hot. A tray with nothing on it never is. */
export const isHot = ({ since }: Tray, step: number, config: Config): boolean =>
  since !== undefined &&
  step < since + stepsIn(config.breakfast.coldAfter, config)

/** How far something is that has been made since a step, or null if nothing is. */
export const cookedOn = (
  { kitchen, step }: Kitchen & Pick<GameState, "step">,
  course: Course,
  config: Config,
): Cooked | "raw" | null => {
  const since = kitchen?.[course]
  if (since === undefined) return null
  const { takes, burnsAfter } = config.breakfast.cooks[course]
  const cooks = step - since
  if (cooks < stepsIn(takes, config)) return "raw"
  if (burnsAfter === null) return "good"
  return cooks < stepsIn(takes + burnsAfter, config) ? "good" : "burnt"
}

/** The id of each tray that there is. */
export const trayIdsOf = ({ breakfast }: Config): readonly string[] =>
  Array.from({ length: breakfast.trays }, (_, i) => `breakfast-tray-${i + 1}`)

/** How many are on their shelf: all that are nowhere else. */
export const traysLeft = (
  { trays, kitchen }: Trays & Kitchen,
  config: Config,
): number => {
  const { eaten = {}, sink = 0 } = kitchen ?? {}
  const away = Object.keys(trays).length + Object.keys(eaten).length + sink
  return trayIdsOf(config).length - away
}

/** The tray that somebody has in hand, if any, with its id. */
export const trayOf = (
  { trays }: Trays,
  playerId: string,
): readonly [string, Tray] | undefined => heldOf(trays, playerId)

/** Whether somebody has a key in hand: then they have no two hands for a tray. */
export const hasKey = ({ keys }: Keys, playerId: string): boolean =>
  keyCarriedBy(keys, playerId) !== undefined

/** What a tap at a piece of the kitchen does. */
export type KitchenTap =
  /** Begins something, with empty hands, or throws away what has burnt. */
  | Readonly<{ kind: "cook" | "scrape"; course: Course }>
  /** or nothing, as there is nothing left to make it of: see cheese.ts. */
  | Readonly<{ kind: "outOfFood"; course: Course }>
  /** Puts it on the tray that is in hand. */
  | Readonly<{ kind: "plate"; course: Course }>
  | Readonly<{ kind: "takeTray" | "returnTray" }>
  /** Puts a tray in the sink, with whatever is still on it, */
  | Readonly<{ kind: "toWash" }>
  /** or does nothing at the shelf, as it has to be washed up first. */
  | Readonly<{ kind: "notWashed" }>
  /** Tips the food from the tray in hand into the trash can, so that it is as clean as before. */
  | Readonly<{ kind: "tipTray" }>

/** Whether a tray can go back on its shelf as it is. */
export const isClean = ({ toast, eggs, used }: Tray): boolean =>
  !toast && !eggs && !used

const applianceTapOf = (
  state: Kitchen & Trays & Pick<GameState, "step">,
  course: Course,
  playerId: string,
  config: Config,
): KitchenTap | null => {
  const how = cookedOn(state, course, config)
  const tray = trayOf(state, playerId)?.[1]
  if (!tray) {
    if (how === null)
      return {
        kind: state.kitchen?.left?.[course] === 0 ? "outOfFood" : "cook",
        course,
      }
    return how === "burnt" ? { kind: "scrape", course } : null
  }
  const isReady = how === "good" || how === "burnt"
  return isReady && !tray[course] && !tray.used
    ? { kind: "plate", course }
    : null
}

type Tapped = Kitchen & Trays & Keys & Pick<GameState, "step">

/**
 * The pieces of a room where a tap does something for a player who has nothing in hand, or
 * only a tray, and what. There are none but in the kitchen.
 */
export const kitchenTapsIn = (
  { rooms, kitchen }: World,
  state: Tapped,
  room: string,
  playerId: string,
  config: Config,
): (Rect & Readonly<{ tap: KitchenTap }>)[] => {
  if (room !== kitchen) return []
  const tray = trayOf(state, playerId)?.[1]
  const tapAt = (kind: Furniture["kind"]): KitchenTap | null => {
    const course = COURSES.find((each) => MADE_ON[each] === kind)
    if (course) return applianceTapOf(state, course, playerId, config)
    if (kind === "sink") return tray ? { kind: "toWash" } : null
    if (kind === "trash")
      return tray?.toast || tray?.eggs ? { kind: "tipTray" } : null
    if (kind !== "trays") return null
    if (tray) return { kind: isClean(tray) ? "returnTray" : "notWashed" }
    return traysLeft(state, config) > 0 && !hasKey(state, playerId)
      ? { kind: "takeTray" }
      : null
  }
  return rooms[room].furniture.flatMap((piece) => {
    const tap = tapAt(piece.kind)
    return tap ? [{ ...piece, tap }] : []
  })
}

/**
 * The state after a player's tap in the kitchen, in the step after this one. It changes
 * nothing if someone settled before them has left it nothing to do.
 */
export const tapKitchen = <T extends Kitchen & Trays & Keys>(
  state: T,
  tap: KitchenTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { kitchen, trays } = state
  if (!kitchen) return state
  const held = trayOf(state, playerId)
  if (tap.kind === "takeTray") {
    const id = firstFree(trayIdsOf(config), { ...trays, ...kitchen.eaten })
    const isAnyLeft = traysLeft(state, config) > 0 && id !== undefined
    if (held || !isAnyLeft || hasKey(state, playerId)) return state
    const tray: Tray = { kind: "carried", by: playerId }
    return { ...state, trays: { ...trays, [id]: tray } }
  }
  if (tap.kind === "returnTray")
    return held ? { ...state, trays: without(trays, held[0]) } : state
  if (tap.kind === "toWash")
    return held
      ? {
          ...{ ...state, trays: without(trays, held[0]) },
          kitchen: withToWash(kitchen),
        }
      : state
  if (tap.kind === "tipTray") {
    if (!held) return state
    const { toast: _, eggs: __, since: ___, ...empty } = held[1]
    void [_, __, ___]
    return { ...state, trays: { ...trays, [held[0]]: empty } }
  }
  if (!("course" in tap)) return state
  // As it was when they pressed, unless somebody has been quicker
  const { course } = tap
  const now = applianceTapOf({ ...state, step }, course, playerId, config)
  if (now?.kind !== tap.kind) return state
  if (tap.kind === "outOfFood") return state
  if (tap.kind === "cook") {
    const { left } = kitchen
    const less = left && { left: { ...left, [course]: left[course] - 1 } }
    return { ...state, kitchen: { ...kitchen, ...less, [course]: step + 1 } }
  }
  const how = cookedOn({ kitchen, step }, course, config)
  const { [course]: _, ...cleared } = kitchen
  void _
  return {
    ...{ ...state, kitchen: cleared },
    ...(tap.kind === "plate" &&
      held && {
        trays: {
          ...trays,
          [held[0]]: {
            ...{ since: step + 1, ...held[1] },
            [course]: how as Cooked,
          },
        },
      }),
  }
}
