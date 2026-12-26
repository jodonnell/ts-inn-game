import { stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { keyCarriedBy } from "./keys"
import { withoutWashed, withToWash } from "./kitchen"
import { firstFree, heldOf, without } from "./loose"
import { hasOnMenu } from "./menu"
import { COURSES, FILLINGS } from "./recipes"
import type { Cooked, Course, Filling, GameState, Tray } from "./state"
import type { Furniture, Rect, World } from "./world"

/*
 * What is done in the kitchen, by the table of recipes. Toast and eggs are begun with empty
 * hands, and each takes a while by itself. Once it is done it is put on a tray that somebody
 * has in hand. Toast has popped up by then, and waits. Eggs burn. They can be put on one all
 * the same, or carried to the trash can in their pan. That takes both hands as well, and there
 * is only one: no eggs are made until it is back on the cooker. While it is away from there
 * the state has it among the trays. Bacon goes in there beside the eggs. Pancakes
 * have a skillet of their own, and are turned halfway, with empty hands too. Soup has a pot,
 * is stirred now and then, and is enough for several trays: it stays in there until then. A
 * sandwich is put together on the tray, of what is in the bowls.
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
export type KitchenPiece =
  Appliance | Filling | "pass" | "trays" | "sink" | "rack" | "trash"

/** What burns is carried to the trash can in one of these. */
export type Vessel = NonNullable<Config["recipes"][Course]["vessel"]>
/** The id that the pan has among the trays, while it isn't on the cooker. */
export const PAN = "pan"
/** All of them, each with an id like that. */
export const VESSELS: readonly Vessel[] = [
  ...new Set(COURSES.flatMap((each) => CONFIG.recipes[each].vessel ?? [])),
]
export const isVessel = (id: string): id is Vessel =>
  VESSELS.some((vessel) => vessel === id)

/** The piece of the kitchen that one stands on. */
export const placeOfVessel = (
  vessel: Vessel,
  { recipes }: Pick<Config, "recipes">,
): Appliance =>
  recipes[COURSES.find((each) => recipes[each].vessel === vessel)!].madeOn

/** Whether there is anything on a tray that is had hot. */
const isAnyWarm = (tray: Tray, { recipes }: Config): boolean =>
  COURSES.some((course) => tray[course] !== undefined && recipes[course].isHot)

/** For how many steps what is on a tray has got colder, which it doesn't under the lamp. */
export const coolsFor = ({ since, warm }: Tray, step: number): number =>
  since === undefined ? 0 : Math.max(0, (warm ?? step) - since)

/** Whether what is on a tray is still hot. A tray with nothing on it that can be never is. */
export const isHot = (tray: Tray, step: number, config: Config): boolean =>
  tray.since !== undefined &&
  isAnyWarm(tray, config) &&
  coolsFor(tray, step) < stepsIn(config.breakfast.coldAfter, config)

/** How far something is that has been made since a step, or null if nothing is. */
export const cookedOn = (
  { kitchen, step }: Kitchen & Pick<GameState, "step">,
  course: Course,
  config: Config,
): Cooked | "raw" | null => {
  const since = kitchen?.[course]
  if (since === undefined) return null
  const { steps } = config.recipes[course]
  const stage = stageOf(kitchen!, course)
  const { takes, burnsAfter } = steps[stage]
  const cooks = step - since
  if (cooks < stepsIn(takes, config)) return "raw"
  if (burnsAfter !== null && cooks >= stepsIn(takes + burnsAfter, config))
    return "burnt"
  return stage < steps.length - 1 ? "raw" : "good"
}

/** Which of its steps something is in. */
export const stageOf = (
  { stage }: NonNullable<GameState["kitchen"]>,
  course: Course,
): number => stage?.[course] ?? 0

/** Whether something waits for somebody to begin its next step: pancakes, to be turned. */
export const isToTurn = (
  { kitchen, step }: Kitchen & Pick<GameState, "step">,
  course: Course,
  config: Config,
): boolean => {
  const since = kitchen?.[course]
  if (since === undefined) return false
  const { steps } = config.recipes[course]
  const stage = stageOf(kitchen!, course)
  return (
    stage < steps.length - 1 &&
    step - since >= stepsIn(steps[stage].takes, config) &&
    cookedOn({ kitchen, step }, course, config) !== "burnt"
  )
}

/** The id of each tray that a kitchen can have. */
export const allTrayIds = ({ breakfast }: Config): readonly string[] =>
  Array.from(
    { length: breakfast.trays + breakfast.moreTrays },
    (_, i) => `breakfast-tray-${i + 1}`,
  )

/** The id of each tray that there is. */
export const trayIdsOf = (
  config: Config,
  kitchen?: GameState["kitchen"],
): readonly string[] =>
  hasOnMenu(kitchen ?? {}, "trays")
    ? allTrayIds(config)
    : allTrayIds(config).slice(0, config.breakfast.trays)

/** How many are on their shelf: all that are nowhere else. */
export const traysLeft = (
  { trays, kitchen }: Trays & Kitchen,
  config: Config,
): number => {
  const { eaten = {}, sink = 0, rack = 0 } = kitchen ?? {}
  const about = Object.keys(trays).filter((id) => !isVessel(id))
  const away = about.length + Object.keys(eaten).length + sink + rack
  return trayIdsOf(config, kitchen).length - away
}

/** The tray that somebody has in hand, if any, with its id. */
export const trayOf = (
  { trays }: Trays,
  playerId: string,
): readonly [string, Tray] | undefined => {
  const held = heldOf(trays, playerId)
  return held && isVessel(held[0]) ? undefined : held
}

/** The pan or skillet that somebody has in hand, if any: with what has burnt in it, or empty. */
export const vesselOf = (
  { trays }: Trays,
  playerId: string,
): readonly [Vessel, Tray] | undefined => {
  const held = heldOf(trays, playerId)
  return held && isVessel(held[0]) ? [held[0], held[1]] : undefined
}

/** Whether somebody has a tray or the pan in hand, which takes both. */
export const areHandsFull = ({ trays }: Trays, playerId: string): boolean =>
  heldOf(trays, playerId) !== undefined

/** Whether somebody has a key in hand: then they have no two hands for a tray. */
export const hasKey = ({ keys }: Keys, playerId: string): boolean =>
  keyCarriedBy(keys, playerId) !== undefined

export type PanTap = Readonly<{
  kind: "liftPan" | "tipPan" | "returnPan" | "panFull" | "noPan"
  /** It is missing for the pan of eggs. */
  vessel?: Exclude<Vessel, typeof PAN>
}>
export const panTap = (kind: PanTap["kind"], vessel: Vessel): PanTap =>
  vessel === PAN ? { kind } : { kind, vessel }

/** What a tap at a piece of the kitchen does. */
export type KitchenTap =
  /** Begins something, with empty hands, */
  | Readonly<{ kind: "cook"; course: Course }>
  /** and its next step, once it is time for that, */
  | Readonly<{ kind: "turn"; course: Course }>
  /** or nothing, as there is nothing left to make it of: see cheese.ts. */
  | Readonly<{ kind: "outOfFood"; course: Course }>
  /** Puts it on the tray that is in hand. */
  | Readonly<{ kind: "plate"; course: Course }>
  /** Puts something in the sandwich on it, which that begins, */
  | Readonly<{ kind: "fill"; filling: Filling }>
  /** or only says that it takes a tray, or that it is in there. */
  | Readonly<{ kind: "trayFirst" | "isInAlready"; filling: Filling }>
  | Readonly<{ kind: "takeTray" | "returnTray" }>
  /** Puts a tray in the sink, with whatever is still on it, */
  | Readonly<{ kind: "toWash" }>
  /** or does nothing at the shelf, as it has to be washed up first. */
  | Readonly<{ kind: "notWashed" }>
  /** Takes one that was washed up from the rack beside the sink. */
  | Readonly<{ kind: "takeWashed" }>
  /** Puts a tray under the lamp, or says that there is no more room there. */
  | Readonly<{ kind: "keepWarm" | "lampFull" }>
  /** Tips the food from the tray in hand into the trash can, so that it is as clean as before. */
  | Readonly<{ kind: "tipTray" }>
  /**
   * Takes the pan from the cooker with burnt eggs in it, tips them into the trash can, and
   * puts it back. Or it does nothing at the cooker, as they are still in there, or as it is
   * away. So it is with all else that is used like it, which it then says.
   */
  | PanTap
  /** Only says that there is no clean tray on the shelf, or that a key is in one hand. */
  | Readonly<{ kind: "noTrays" }>
  | Readonly<{ kind: "keyInHand"; at: "trays" | "rack" | Appliance }>

/** The piece of furniture that each is done at. */
export const placeOfTap = (
  tap: KitchenTap,
  { recipes }: Pick<Config, "recipes">,
): KitchenPiece => {
  switch (tap.kind) {
    case "cook":
    case "turn":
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
      return placeOfVessel(tap.vessel ?? PAN, { recipes })
    case "keepWarm":
    case "lampFull":
      return "pass"
    case "fill":
    case "trayFirst":
    case "isInAlready":
      return tap.filling
    case "keyInHand":
      return tap.at
  }
}

/** Whether there is any food on a tray or in the pan. */
export const isAnyOn = (tray: Tray): boolean =>
  COURSES.some((course) => tray[course] !== undefined)

/** Whether a tray can go back on its shelf as it is. */
export const isClean = (tray: Tray): boolean => !isAnyOn(tray) && !tray.used

/** All that is made on a piece of the kitchen, if anything is. */
const madeOn = (kind: KitchenPiece, { recipes }: Config): readonly Course[] =>
  COURSES.filter((each) => recipes[each].madeOn === kind)

const isFilling = (kind: KitchenPiece): kind is Filling =>
  FILLINGS.some((each) => each === kind)

/** Whether there is anything in the bowls. */
const isForSandwiches = ({ kitchen }: Kitchen, { recipes }: Config): boolean =>
  hasOnMenu(kitchen ?? {}, recipes.sandwich.onMenu)

type Tapped = Kitchen & Trays & Keys & Pick<GameState, "step">

/** What it does for who has nothing in hand but maybe a key. */
const emptyHandedTapAt = (
  state: Tapped,
  kind: KitchenPiece,
  playerId: string,
  config: Config,
): KitchenTap | null => {
  const withBothHands = (
    at: "trays" | "rack" | Appliance,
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
  if (isFilling(kind) && isForSandwiches(state, config))
    return { kind: "trayFirst", filling: kind }
  const taps = madeOn(kind, config).flatMap(
    (course) => cookTapFor(state, course, config) ?? [],
  )
  // What has burnt goes before what could be made beside it.
  const tap = taps.find((each) => each.kind === "liftPan") ?? taps[0]
  if (!tap) return null
  return tap.kind === "liftPan" ? withBothHands(kind as Appliance, tap) : tap
}

/** What it does for one thing that is made there. */
const cookTapFor = (
  state: Tapped,
  course: Course,
  config: Config,
): KitchenTap | null => {
  const { onMenu, begins, vessel, goesWith } = config.recipes[course]
  if (!hasOnMenu(state.kitchen ?? {}, onMenu) || begins !== "tap") return null
  if (vessel && Object.hasOwn(state.trays, vessel))
    return panTap("noPan", vessel)
  const how = cookedOn(state, course, config)
  if (how === null) {
    if (goesWith && !isOnFor(state, goesWith, config)) return null
    const isOut = state.kitchen?.left?.[course] === 0
    return { kind: isOut ? "outOfFood" : "cook", course }
  }
  if (isToTurn(state, course, config)) return { kind: "turn", course }
  return how === "burnt" && vessel ? panTap("liftPan", vessel) : null
}

/** Whether something has been on for so many minutes, for more to go in beside it. */
export const isOnFor = (
  { kitchen, step }: Tapped,
  { course, after }: Readonly<{ course: Course; after: number }>,
  config: Config,
): boolean => {
  const since = kitchen?.[course]
  return since !== undefined && step - since >= stepsIn(after, config)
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
  if (kind === "pass") {
    if (!isAnyOn(tray) || !hasOnMenu(state.kitchen ?? {}, "warmer")) return null
    const { onPass } = config.breakfast
    const under = Object.values(state.trays).filter(({ warm }) => warm)
    const isFull = under.length >= onPass
    return { kind: isFull ? "lampFull" : "keepWarm" }
  }
  if (isFilling(kind)) {
    const isIn = tray.fillings?.includes(kind) === true
    return isForSandwiches(state, config) && !tray.used
      ? { kind: isIn ? "isInAlready" : "fill", filling: kind }
      : null
  }
  const course = madeOn(kind, config).find((each) => {
    const how = cookedOn(state, each, config)
    return (how === "good" || how === "burnt") && !tray[each]
  })
  return course && !tray.used ? { kind: "plate", course } : null
}

const panTapAt = (
  kind: KitchenPiece,
  [vessel, pan]: readonly [Vessel, Tray],
  config: Config,
): KitchenTap | null => {
  if (kind === placeOfVessel(vessel, config))
    return panTap(isAnyOn(pan) ? "panFull" : "returnPan", vessel)
  return kind === "trash" && isAnyOn(pan) ? panTap("tipPan", vessel) : null
}

const tapAt = (
  state: Tapped,
  kind: KitchenPiece,
  playerId: string,
  config: Config,
): KitchenTap | null => {
  const pan = vesselOf(state, playerId)
  if (pan) return panTapAt(kind, pan, config)
  const tray = trayOf(state, playerId)?.[1]
  return tray
    ? trayTapAt(state, kind, tray, config)
    : emptyHandedTapAt(state, kind, playerId, config)
}

const PIECES: readonly KitchenPiece[] = [
  ...(["trays", "sink", "rack", "trash", "pass"] as const),
  ...COURSES.map((course) => CONFIG.recipes[course].madeOn),
  ...FILLINGS,
]
const isPiece = (kind: Furniture["kind"]): kind is KitchenPiece =>
  PIECES.some((each) => each === kind)

/**
 * The pieces of a room where a tap does something for a player who has nothing in hand, or
 * only a tray or a pan, and what. There are none but in the kitchen.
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

/** A tray or the pan without the food that is on it, which is nobody's then. */
const emptied = ({ since: _, fillings: __, for: ___, ...tray }: Tray): Tray => {
  void [_, __, ___]
  return withoutCourses(tray, COURSES)
}

/** The same without some of what is made, or is on it. */
export const withoutCourses = <T extends Partial<Record<Course, unknown>>>(
  from: T,
  courses: readonly Course[],
): T =>
  Object.fromEntries(
    Object.entries(from).filter(
      ([key]) => !courses.some((course) => course === key),
    ),
  ) as T

/** The kitchen once some of something has been put on a tray, which may have been the last. */
const withServed = (
  { served, ...kitchen }: NonNullable<GameState["kitchen"]>,
  course: Course,
  { recipes }: Config,
): NonNullable<GameState["kitchen"]> => {
  const { portions = 1 } = recipes[course]
  const many = (served?.[course] ?? 0) + 1
  if (many < portions)
    return { ...kitchen, served: { ...served, [course]: many } }
  const others = served && withoutCourses(served, [course])
  const isAnyLeft = others && Object.keys(others).length > 0
  return cleared({ ...kitchen, ...(isAnyLeft && { served: others }) }, [course])
}

/** The kitchen once some of what is made has been taken off. */
export const cleared = (
  { stage, ...kitchen }: NonNullable<GameState["kitchen"]>,
  courses: readonly Course[],
): NonNullable<GameState["kitchen"]> => {
  const others = stage && withoutCourses(stage, courses)
  return {
    ...withoutCourses(kitchen, courses),
    ...(others && Object.keys(others).length > 0 && { stage: others }),
  }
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
    case "trayFirst":
    case "lampFull":
    case "isInAlready":
    case "keyInHand":
      return state
    // It needs to know where the lamp is: see warmer.ts.
    case "keepWarm":
      return state
    case "fill": {
      const [id, tray] = held!
      const filled: Tray = {
        ...{ ...tray, sandwich: "good" },
        since: tray.since ?? step + 1,
        fillings: [...(tray.fillings ?? []), tap.filling],
      }
      return { ...state, trays: { ...trays, [id]: filled } }
    }
    case "cook": {
      const { left } = kitchen
      const { course } = tap
      const of = left?.[course]
      const less = of !== undefined && { left: { ...left, [course]: of - 1 } }
      return { ...state, kitchen: { ...kitchen, ...less, [course]: step + 1 } }
    }
    case "turn": {
      const { course } = tap
      const next = stageOf(kitchen, course) + 1
      const stage = { ...kitchen.stage, [course]: next }
      return {
        ...state,
        kitchen: { ...kitchen, stage, [course]: step + 1 },
      }
    }
    case "plate": {
      const how = cookedOn({ kitchen, step }, tap.course, config) as Cooked
      const [id, tray] = held!
      // It gets cold from the first on that is had hot.
      const since = isAnyWarm(tray, config) ? tray.since : step + 1
      const filled = { ...tray, since, [tap.course]: how }
      return {
        ...{ ...state, kitchen: withServed(kitchen, tap.course, config) },
        trays: { ...trays, [id]: filled },
      }
    }
    case "takeTray":
    case "takeWashed": {
      const id = firstFree(trayIdsOf(config, kitchen), {
        ...trays,
        ...kitchen.eaten,
      })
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
      const vessel = tap.vessel ?? PAN
      const inPan = COURSES.filter(
        (course) =>
          config.recipes[course].vessel === vessel &&
          kitchen[course] !== undefined,
      )
      const burnt = Object.fromEntries(inPan.map((each) => [each, "burnt"]))
      const pan: Tray = { ...inHand, ...burnt, since: step + 1 }
      return {
        ...{ ...state, kitchen: cleared(kitchen, inPan) },
        trays: { ...trays, [vessel]: pan },
      }
    }
    case "tipPan": {
      const [vessel, pan] = vesselOf(state, playerId)!
      return { ...state, trays: { ...trays, [vessel]: emptied(pan) } }
    }
    case "returnPan":
      return { ...state, trays: without(trays, tap.vessel ?? PAN) }
  }
}
