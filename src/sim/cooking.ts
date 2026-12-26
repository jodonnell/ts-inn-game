import { stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { keyCarriedBy } from "./keys"
import { withoutWashed, withToWash } from "./kitchen"
import { firstFree, heldOf, without } from "./loose"
import { hasOnMenu } from "./menu"
import { COURSES } from "./recipes"
import type { Cooked, Course, GameState, Tray } from "./state"
import type { Furniture, Rect, World } from "./world"

/*
 * What is done in the kitchen, by the table of recipes. Toast and eggs are begun with empty hands, and each takes a
 * while by itself. Once it is done it is put on a tray that somebody has in hand. Toast has
 * popped up by then, and waits. Eggs burn. They can be put on one all the same, or carried
 * to the trash can in their pan. That takes both hands as well, and there is only one: no eggs
 * are made until it is back on the cooker. While it is away from there the state has it among
 * the trays.
 *
 * There are so many trays, each with its plate. One takes both hands. The state keeps those
 * that are off their shelf, in hand or lying about, with what is on them. So the shelf has
 * all the others, but for those in the sink and on the rack beside it.
 */

type Kitchen = Pick<GameState, "kitchen">
type Trays = Pick<GameState, "trays">
type Keys = Pick<GameState, "keys">

type Appliance = Config["recipes"][Course]["madeOn"]

/** The pieces of a kitchen that something is done at. */
export type KitchenPiece = Appliance | "trays" | "sink" | "rack" | "trash"

/** The id that the pan has among the trays, while it isn't on the cooker. */
export const PAN = "pan"

/** Whether there is anything on a tray that is had hot. */
const isAnyWarm = (tray: Tray, { recipes }: Config): boolean =>
  COURSES.some((course) => tray[course] !== undefined && recipes[course].isHot)

/** Whether what is on a tray is still hot. A tray with nothing on it that can be never is. */
export const isHot = (tray: Tray, step: number, config: Config): boolean =>
  tray.since !== undefined &&
  isAnyWarm(tray, config) &&
  step < tray.since + stepsIn(config.breakfast.coldAfter, config)

/** How far something is that has been made since a step, or null if nothing is. */
export const cookedOn = (
  { kitchen, step }: Kitchen & Pick<GameState, "step">,
  course: Course,
  config: Config,
): Cooked | "raw" | null => {
  const since = kitchen?.[course]
  if (since === undefined) return null
  const [{ takes, burnsAfter }] = config.recipes[course].steps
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
  const { eaten = {}, sink = 0, rack = 0 } = kitchen ?? {}
  const about = Object.keys(trays).filter((id) => id !== PAN)
  const away = about.length + Object.keys(eaten).length + sink + rack
  return trayIdsOf(config).length - away
}

/** The tray that somebody has in hand, if any, with its id. */
export const trayOf = (
  { trays }: Trays,
  playerId: string,
): readonly [string, Tray] | undefined => {
  const held = heldOf(trays, playerId)
  return held?.[0] === PAN ? undefined : held
}

/** The pan, if somebody has it in hand: with burnt eggs in it, or empty. */
export const panOf = ({ trays }: Trays, playerId: string): Tray | undefined => {
  const held = heldOf(trays, playerId)
  return held?.[0] === PAN ? held[1] : undefined
}

/** Whether somebody has a tray or the pan in hand, which takes both. */
export const areHandsFull = ({ trays }: Trays, playerId: string): boolean =>
  heldOf(trays, playerId) !== undefined

/** Whether somebody has a key in hand: then they have no two hands for a tray. */
export const hasKey = ({ keys }: Keys, playerId: string): boolean =>
  keyCarriedBy(keys, playerId) !== undefined

/** What a tap at a piece of the kitchen does. */
export type KitchenTap =
  /** Begins something, with empty hands, */
  | Readonly<{ kind: "cook"; course: Course }>
  /** or nothing, as there is nothing left to make it of: see cheese.ts. */
  | Readonly<{ kind: "outOfFood"; course: Course }>
  /** Puts it on the tray that is in hand. */
  | Readonly<{ kind: "plate"; course: Course }>
  | Readonly<{ kind: "takeTray" | "returnTray" }>
  /** Puts a tray in the sink, with whatever is still on it, */
  | Readonly<{ kind: "toWash" }>
  /** or does nothing at the shelf, as it has to be washed up first. */
  | Readonly<{ kind: "notWashed" }>
  /** Takes one that was washed up from the rack beside the sink. */
  | Readonly<{ kind: "takeWashed" }>
  /** Tips the food from the tray in hand into the trash can, so that it is as clean as before. */
  | Readonly<{ kind: "tipTray" }>
  /**
   * Takes the pan from the cooker with burnt eggs in it, tips them into the trash can, and
   * puts it back.
   */
  | Readonly<{ kind: "liftPan" | "tipPan" | "returnPan" }>
  /** Does nothing at the cooker, as they are still in there, or as it is away. */
  | Readonly<{ kind: "panFull" | "noPan" }>

  /** Only says that there is no clean tray on the shelf, or that a key is in one hand. */
  | Readonly<{ kind: "noTrays" }>
  | Readonly<{ kind: "keyInHand"; at: "trays" | "rack" | "cooker" }>

/** The piece of furniture that each is done at. */
export const placeOfTap = (
  tap: KitchenTap,
  { recipes }: Pick<Config, "recipes">,
): KitchenPiece => {
  switch (tap.kind) {
    case "cook":
    case "outOfFood":
    case "plate":
      return recipes[tap.course].madeOn
    case "takeTray":
    case "returnTray":
    case "notWashed":
    case "noTrays":
      return "trays"
    case "toWash":
      return "sink"
    case "takeWashed":
      return "rack"
    case "tipTray":
    case "tipPan":
      return "trash"
    case "liftPan":
    case "returnPan":
    case "panFull":
    case "noPan":
      return "cooker"
    case "keyInHand":
      return tap.at
  }
}

/** Whether there is any food on a tray or in the pan. */
export const isAnyOn = (tray: Tray): boolean =>
  COURSES.some((course) => tray[course] !== undefined)

/** Whether a tray can go back on its shelf as it is. */
export const isClean = (tray: Tray): boolean => !isAnyOn(tray) && !tray.used

/** What is made on a piece of the kitchen, if anything is. */
const madeOn = (kind: KitchenPiece, { recipes }: Config): Course | undefined =>
  COURSES.find((each) => recipes[each].madeOn === kind)

/** Whether something burns in a pan that is carried to the trash can with it. */
const isInPan = (course: Course, { recipes }: Config): boolean =>
  recipes[course].vessel === PAN

type Tapped = Kitchen & Trays & Keys & Pick<GameState, "step">

/** What it does for who has nothing in hand but maybe a key. */
const emptyHandedTapAt = (
  state: Tapped,
  kind: KitchenPiece,
  playerId: string,
  config: Config,
): KitchenTap | null => {
  const withBothHands = (
    at: "trays" | "rack" | "cooker",
    tap: KitchenTap,
  ): KitchenTap => (hasKey(state, playerId) ? { kind: "keyInHand", at } : tap)
  if (kind === "trays")
    return traysLeft(state, config) > 0
      ? withBothHands(kind, { kind: "takeTray" })
      : { kind: "noTrays" }
  if (kind === "rack")
    return state.kitchen?.rack
      ? withBothHands(kind, { kind: "takeWashed" })
      : null
  const course = madeOn(kind, config)
  if (!course) return null
  const { onMenu, begins } = config.recipes[course]
  if (!hasOnMenu(state.kitchen ?? {}, onMenu) || begins !== "tap") return null
  if (isInPan(course, config) && Object.hasOwn(state.trays, PAN))
    return { kind: "noPan" }
  const how = cookedOn(state, course, config)
  if (how === null) {
    const isOut = state.kitchen?.left?.[course] === 0
    return { kind: isOut ? "outOfFood" : "cook", course }
  }
  return how === "burnt" ? withBothHands("cooker", { kind: "liftPan" }) : null
}

const trayTapAt = (
  state: Tapped,
  kind: KitchenPiece,
  tray: Tray,
  config: Config,
): KitchenTap | null => {
  if (kind === "sink") return { kind: "toWash" }
  if (kind === "trays")
    return { kind: isClean(tray) ? "returnTray" : "notWashed" }
  if (kind === "trash") return isAnyOn(tray) ? { kind: "tipTray" } : null
  const course = madeOn(kind, config)
  if (!course) return null
  const how = cookedOn(state, course, config)
  const isReady = how === "good" || how === "burnt"
  return isReady && !tray[course] && !tray.used
    ? { kind: "plate", course }
    : null
}

const panTapAt = (kind: KitchenPiece, pan: Tray): KitchenTap | null => {
  if (kind === "cooker") return { kind: isAnyOn(pan) ? "panFull" : "returnPan" }
  return kind === "trash" && isAnyOn(pan) ? { kind: "tipPan" } : null
}

const tapAt = (
  state: Tapped,
  kind: KitchenPiece,
  playerId: string,
  config: Config,
): KitchenTap | null => {
  const pan = panOf(state, playerId)
  if (pan) return panTapAt(kind, pan)
  const tray = trayOf(state, playerId)?.[1]
  return tray
    ? trayTapAt(state, kind, tray, config)
    : emptyHandedTapAt(state, kind, playerId, config)
}

const PIECES: readonly KitchenPiece[] = [
  ...(["trays", "sink", "rack", "trash"] as const),
  ...COURSES.map((course) => CONFIG.recipes[course].madeOn),
]
const isPiece = (kind: Furniture["kind"]): kind is KitchenPiece =>
  PIECES.some((each) => each === kind)

/**
 * The pieces of a room where a tap does something for a player who has nothing in hand, or
 * only a tray or the pan, and what. There are none but in the kitchen.
 */
export const kitchenTapsIn = (
  { rooms, kitchen }: World,
  state: Tapped,
  room: string,
  playerId: string,
  config: Config,
): (Rect & Readonly<{ tap: KitchenTap }>)[] => {
  if (room !== kitchen) return []
  return rooms[room].furniture.flatMap(({ kind, ...piece }) => {
    const tap = isPiece(kind) ? tapAt(state, kind, playerId, config) : null
    return tap ? [{ ...piece, tap }] : []
  })
}

/** A tray or the pan without the food that is on it. */
const emptied = ({ since: _, ...tray }: Tray): Tray => {
  void _
  return withoutCourses(tray, COURSES)
}

/** The same without some of what is made, or is on it. */
const withoutCourses = <T extends Partial<Record<Course, unknown>>>(
  from: T,
  courses: readonly Course[],
): T =>
  Object.fromEntries(
    Object.entries(from).filter(
      ([key]) => !courses.some((course) => course === key),
    ),
  ) as T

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
  // As it was when they pressed, unless somebody has been quicker
  const now = tapAt(
    { ...state, step },
    placeOfTap(tap, config),
    playerId,
    config,
  )
  if (!kitchen || now?.kind !== tap.kind) return state
  const inHand = { kind: "carried", by: playerId } as const
  const held = trayOf(state, playerId)
  switch (tap.kind) {
    case "outOfFood":
    case "notWashed":
    case "panFull":
    case "noPan":
    case "noTrays":
    case "keyInHand":
      return state
    case "cook": {
      const { left } = kitchen
      const { course } = tap
      const of = left?.[course]
      const less = of !== undefined && { left: { ...left, [course]: of - 1 } }
      return { ...state, kitchen: { ...kitchen, ...less, [course]: step + 1 } }
    }
    case "plate": {
      const how = cookedOn({ kitchen, step }, tap.course, config) as Cooked
      const cleared = withoutCourses(kitchen, [tap.course])
      const [id, tray] = held!
      // It gets cold from the first on that is had hot.
      const since = isAnyWarm(tray, config) ? tray.since : step + 1
      const filled = { ...tray, since, [tap.course]: how }
      return { ...state, kitchen: cleared, trays: { ...trays, [id]: filled } }
    }
    case "takeTray":
    case "takeWashed": {
      const id = firstFree(trayIdsOf(config), { ...trays, ...kitchen.eaten })
      if (id === undefined) return state
      const taken = { ...state, trays: { ...trays, [id]: inHand } }
      return tap.kind === "takeTray"
        ? taken
        : { ...taken, kitchen: withoutWashed(kitchen) }
    }
    case "returnTray":
      return { ...state, trays: without(trays, held![0]) }
    case "toWash":
      return {
        ...{ ...state, trays: without(trays, held![0]) },
        kitchen: withToWash(kitchen),
      }
    case "tipTray":
      return {
        ...state,
        trays: { ...trays, [held![0]]: emptied(held![1]) },
      }
    case "liftPan": {
      const inPan = COURSES.filter(
        (course) => isInPan(course, config) && kitchen[course] !== undefined,
      )
      const cleared = withoutCourses(kitchen, inPan)
      const burnt = Object.fromEntries(inPan.map((each) => [each, "burnt"]))
      const pan: Tray = { ...inHand, ...burnt, since: step + 1 }
      return { ...state, kitchen: cleared, trays: { ...trays, [PAN]: pan } }
    }
    case "tipPan":
      return { ...state, trays: { ...trays, [PAN]: emptied(trays[PAN]) } }
    case "returnPan":
      return { ...state, trays: without(trays, PAN) }
  }
}
