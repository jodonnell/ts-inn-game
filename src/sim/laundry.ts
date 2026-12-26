import { timeOf } from "./clock"
import type { Config } from "./config"
import { isFoaming } from "./foam"
import {
  linenIdsOf,
  nextLinenId,
  sheetsOf,
  strippedIn,
  toStripIn,
  type NeedsTap,
} from "./linen"
import { isClosed } from "./openRooms"
import {
  allHeldOf,
  canHold,
  hasRoomFor,
  kindsHeldBy,
  lyingAt,
  spotsAround,
  without,
  type Carriables,
  type Carrier,
  type LooseKind,
} from "./loose"
import { cutSince } from "./power"
import type { GameState, Laundry, Linen, Load, Player } from "./state"
import {
  countOf,
  hangingIn,
  isRailBare,
  usedOnRailIn,
  nextTowelId,
  towelsLike,
  type HangTap,
  type NeedsTowelsTap,
  type ShelfTap,
} from "./towels"
import type { Furniture, Rect, World } from "./world"

/*
 * The laundry in the supply closet. Used sheets and towels go into the washer, wet from
 * there into the dryer, and clean from there back on the shelves, or straight to a room.
 * One can have both in hand, and a machine takes and gives both in one press. It has room
 * for what one player can bring, and keeps it until somebody takes it out. Who has some
 * to put in then swaps it for that. What of it they can't hold, as it was more than one can
 * without a basket, lies before the machine.
 *
 * There is a shelf for sheets and one for towels. What they have is in the state, and
 * all sheets and towels are always somewhere: on those, in a machine, in hand or on a
 * floor, or in a room. The towels that guests ask for (see towels.ts) are from the same
 * shelf. Those stay with the guest, and are among the used ones of their room later.
 */

export type Machine = "washer" | "dryer"

/** What each machine takes, what that is once it is done, and what a tap there does. */
const MACHINES = {
  washer: {
    takes: "used",
    gives: "wet",
    minutes: "washes",
    taps: { put: "washLinen", swap: "swapWash", take: "takeWash" },
  },
  dryer: {
    takes: "wet",
    gives: "clean",
    minutes: "dries",
    taps: { put: "dryLinen", swap: "swapDry", take: "takeDry" },
  },
} as const satisfies Record<
  Machine,
  Readonly<{
    takes: Linen["is"]
    gives: Linen["is"]
    minutes: "washes" | "dries"
    taps: Readonly<Record<"put" | "swap" | "take", string>>
  }>
>
const ALL_MACHINES = Object.keys(MACHINES) as readonly Machine[]

type Taps = (typeof MACHINES)[Machine]["taps"]
/** What a tap at a machine does. There is none while it runs. */
export type MachineTap = Readonly<{
  kind: Taps[keyof Taps]
  machine: Machine
}>
/** Which shelf something is about, by its kind of furniture. */
export type Shelf = "linens" | "towels"
/** What one does at the shelf with the sheets: put clean ones there, or take some. */
export type SheetsTap = Readonly<{ kind: "shelveLinen" | "takeLinen" }>
/** What one does at a shelf with what isn't clean, or when it is empty: nothing. */
export type NoShelfTap = Readonly<{
  kind: "notClean" | "noneClean"
  shelf: Shelf
}>
export type LaundryTap = MachineTap | SheetsTap | NoShelfTap

type Stocked = Carriables &
  Pick<
    GameState,
    | ("step" | "playFrom" | "power" | "laundry" | "innOwns")
    | ("foam" | "walker")
  >
type Around = Stocked & Pick<GameState, "fixtures">
/** What tells which rooms are closed: see openRooms.ts. */
type Open = Pick<GameState, "closedRooms" | "kitchen" | "step" | "playFrom">

/** What time it is for the machines, which stands still for them while the power is out. */
const nowIn = (
  { step, playFrom, power }: Pick<GameState, "step" | "playFrom" | "power">,
  config: Config,
) => timeOf({ step: cutSince(power) ?? step, playFrom }, config)

/** For how many minutes a machine runs, which is less for the washer that can be bought. */
const minutesFor = (
  { innOwns }: Pick<GameState, "innOwns">,
  machine: Machine,
  { linen, innShop }: Config,
): number =>
  machine === "washer" && innOwns.includes("fasterWasher")
    ? innShop.fasterWasher.washes
    : linen[MACHINES[machine].minutes]

/**
 * Whether a machine has something in it that isn't done yet, or is the washer while that
 * foams, or walks about: see foam.ts and walkingWasher.ts.
 */
export const isRunning = (
  state: Pick<
    GameState,
    "step" | "playFrom" | "power" | "laundry" | "foam" | "walker"
  >,
  machine: Machine,
  config: Config,
): boolean => {
  if (machine === "washer" && (isFoaming(state) || state.walker)) return true
  const load = state.laundry[machine]
  return load !== null && nowIn(state, config) < load.until
}

/**
 * How much of what is in a machine it has done, from 0 to 1, or null while it is empty.
 * It stays the same while the power is out.
 */
export const shareDoneOf = (
  state: Pick<GameState, "step" | "playFrom" | "power" | "laundry" | "innOwns">,
  machine: Machine,
  config: Config,
): number | null => {
  const load = state.laundry[machine]
  if (!load) return null
  const left = load.until - nowIn(state, config)
  const share = 1 - left / minutesFor(state, machine, config)
  return Math.min(Math.max(share, 0), 1)
}

/**
 * The laundry as the power comes back: what wasn't done yet as it went out still takes as
 * long as it had to go then.
 */
export const goesOn = (
  state: Pick<GameState, "step" | "playFrom" | "power" | "laundry" | "foam">,
  config: Config,
): Laundry => {
  const { laundry, step, playFrom } = state
  const stood = timeOf({ step, playFrom }, config) - nowIn(state, config)
  const later = (machine: Machine): Load | null => {
    const load = laundry[machine]
    return load && isRunning(state, machine, config)
      ? { ...load, until: load.until + Math.floor(stood) }
      : load
  }
  return { ...laundry, washer: later("washer"), dryer: later("dryer") }
}

const piecesIn = ({ rooms }: World, room: string, wanted: Furniture["kind"]) =>
  rooms[room].furniture.filter(({ kind }) => kind === wanted)

/** The sheets and the towels a player has in hand that are so, by their ids. */
const handsOf = (state: Stocked, playerId: string, is: Linen["is"]) => ({
  sheets: sheetsOf(state, playerId, is),
  towels: towelsLike(state, playerId, is),
})

/** Whether any of the sheets and of the towels a player has in hand are clean, and any not. */
const lookOver = ({ linen, towels }: Stocked, playerId: string) => {
  const of = (all: Readonly<Record<string, Linen>>) => {
    const held = allHeldOf(all, playerId).map(([, { is }]) => is)
    return {
      isAnyClean: held.includes("clean"),
      isAnyDirty: held.some((is) => is !== "clean"),
    }
  }
  return { sheets: of(linen), towels: of(towels) }
}

/** What a player still has in hand once all that a machine takes is in there. */
const keptBy = (state: Stocked, machine: Machine, playerId: string) => {
  const { sheets, towels } = handsOf(state, playerId, MACHINES[machine].takes)
  const put: LooseKind[] = [
    ...sheets.map(() => "linen" as const),
    ...towels.map(() => "towels" as const),
  ]
  return put.reduce<readonly LooseKind[]>(
    (left, kind) => left.toSpliced(left.indexOf(kind), 1),
    kindsHeldBy(state, playerId),
  )
}

/**
 * What a tap at a machine would do for a player whose hands are free for sheets and
 * towels: all that it takes goes in, and all that is done comes out, if they can hold some
 * of each.
 */
const machineTapOf = (
  state: Stocked,
  machine: Machine,
  by: Carrier,
  config: Config,
): MachineTap | null => {
  if (isRunning(state, machine, config)) return null
  const { takes, taps } = MACHINES[machine]
  const load = state.laundry[machine]
  const kept = keptBy(state, machine, by.id)
  const canTake = (kind: LooseKind) => canHold([...kept, kind], by, config)
  if (load && load.sheets > 0 && !canTake("linen")) return null
  if (load && load.towels > 0 && !canTake("towels")) return null
  const { sheets, towels } = handsOf(state, by.id, takes)
  const isPut = sheets.length > 0 || towels.length > 0
  if (!isPut && !load) return null
  const kind = !isPut ? taps.take : load ? taps.swap : taps.put
  return { kind, machine }
}

type Spot<T> = Rect & Readonly<{ tap: T }>

/**
 * The places of a room that are for the sheets or towels a player has in hand, and go
 * ahead of all else there, each with what a tap does. Some take nothing, so that nothing
 * is put down beside them by mistake.
 */
export const placesForLaundry = (
  world: World,
  state: Around,
  by: Carrier,
  room: string,
  config: Config,
): Spot<LaundryTap | NeedsTap | HangTap | NeedsTowelsTap>[] => {
  const { sheets, towels } = lookOver(state, by.id)
  /** There are only others in hand, and no room for clean ones beside them. */
  const notClean = (shelf: Shelf) => {
    const { isAnyClean, isAnyDirty } = shelf === "linens" ? sheets : towels
    const kind = shelf === "linens" ? "linen" : "towels"
    return isAnyDirty && !isAnyClean && !hasRoomFor(state, kind, by, config)
      ? piecesIn(world, room, shelf).map((piece) => ({
          ...piece,
          tap: { kind: "notClean", shelf } as const,
        }))
      : []
  }
  return [
    ...machinesIn(world, state, by, room, config).filter(
      ({ tap }) => tap.kind !== "takeWash" && tap.kind !== "takeDry",
    ),
    ...notClean("linens"),
    ...notClean("towels"),
    ...(sheets.isAnyDirty && !sheets.isAnyClean
      ? strippedIn(world, state, room).map((bed) => ({
          ...bed,
          tap: { kind: "needsLinen", bed: bed.id } as const,
        }))
      : []),
    ...(towels.isAnyClean || towels.isAnyDirty
      ? hangingIn(world, state, towels.isAnyClean, room)
      : []),
  ]
}

const machinesIn = (
  world: World,
  state: Stocked,
  by: Carrier,
  room: string,
  config: Config,
): Spot<MachineTap>[] =>
  ALL_MACHINES.flatMap((machine) => {
    const pieces = piecesIn(world, room, machine)
    // Most rooms have none, and then it doesn't matter what is in hand.
    if (pieces.length === 0) return []
    const tap = machineTapOf(state, machine, by, config)
    return tap ? pieces.map((piece) => ({ ...piece, tap })) : []
  })

/** How many beds or rails of open rooms need clean ones, now or once they are stripped. */
const neededOn = (world: World, state: Around & Open, shelf: Shelf): number =>
  Object.keys(world.rooms).filter((room) => {
    if (isClosed(world, state, room)) return false
    return shelf === "linens"
      ? strippedIn(world, state, room).length > 0 ||
          toStripIn(world, state, room).length > 0
      : isRailBare(world, state, room) ||
          usedOnRailIn(world, state, room).length > 0
  }).length

/** Whether a shelf has any clean ones left to take. */
const isLeftOn = (
  world: World,
  state: Stocked,
  shelf: Shelf,
  config: Config,
): boolean =>
  shelf === "linens"
    ? state.laundry.sheets > 0
    : state.laundry.towels > 0 &&
      nextTowelId(world, state, config) !== undefined

const TAKES = { linens: "takeLinen", towels: "takeTowel" } as const

/**
 * What a room would have for a player if their basket weren't full: what is done in its
 * machines, and what is on its shelves.
 */
export const stockLeftIn = (
  world: World,
  state: Stocked,
  room: string,
  config: Config,
): Spot<LaundryTap | ShelfTap>[] => [
  ...(["towels", "linens"] as const)
    .filter((shelf) => isLeftOn(world, state, shelf, config))
    .flatMap((shelf) =>
      piecesIn(world, room, shelf).map((piece) => ({
        ...piece,
        tap: { kind: TAKES[shelf] },
      })),
    ),
  ...ALL_MACHINES.filter(
    (machine) =>
      state.laundry[machine] !== null && !isRunning(state, machine, config),
  ).flatMap((machine) =>
    piecesIn(world, room, machine).map((piece) => ({
      ...piece,
      tap: { kind: MACHINES[machine].taps.take, machine },
    })),
  ),
]

/**
 * What a room has for a player whose hands are free for sheets and towels, if anything:
 * what is done in its machines, and its shelves. Those give a clean one to who has none of
 * them, and more as long as more beds or rails need any than they have in hand. Else they
 * take all clean ones back.
 */
export const stockIn = (
  world: World,
  state: Around & Open,
  by: Carrier,
  room: string,
  config: Config,
): Spot<LaundryTap | ShelfTap>[] => {
  const tapAt = (shelf: Shelf): LaundryTap | ShelfTap | null => {
    const isSheets = shelf === "linens"
    const hasRoom = hasRoomFor(state, isSheets ? "linen" : "towels", by, config)
    const { sheets, towels } = handsOf(state, by.id, "clean")
    const inHand = isSheets ? sheets.length : countOf(towels)
    const isLeft = isLeftOn(world, state, shelf, config)
    const isWanted = () =>
      inHand === 0 || neededOn(world, state, shelf) > inHand
    if (hasRoom && isLeft && isWanted()) return { kind: TAKES[shelf] }
    if (inHand > 0) return { kind: isSheets ? "shelveLinen" : "returnTowel" }
    return hasRoom ? { kind: "noneClean", shelf } : null
  }
  return [
    ...(["towels", "linens"] as const).flatMap((shelf) => {
      const pieces = piecesIn(world, room, shelf)
      if (pieces.length === 0) return []
      const tap = tapAt(shelf)
      return tap ? pieces.map((piece) => ({ ...piece, tap })) : []
    }),
    ...machinesIn(world, state, by, room, config),
  ]
}

/**
 * All that a player has in hand and a machine takes goes in there, and what is in there and
 * done comes out: in hand as much as they can hold, and the rest at their feet. The towels
 * come out as one lot. It changes nothing if someone settled before them has used the machine.
 */
const tapMachine = <T extends Stocked & Pick<GameState, "innOwns">>(
  world: World,
  state: T,
  machine: Machine,
  by: Carrier & Pick<Player, "place">,
  config: Config,
): T => {
  if (!machineTapOf(state, machine, by, config)) return state
  const { takes, gives } = MACHINES[machine]
  const put = handsOf(state, by.id, takes)
  const linen = put.sheets.reduce((left, id) => without(left, id), state.linen)
  const others = put.towels.reduce(
    (left, [id]) => without(left, id),
    state.towels,
  )
  const load = state.laundry[machine]
  const linenIds = linenIdsOf(world, state, config)
    .filter((id) => !Object.hasOwn(linen, id))
    .slice(0, load?.sheets ?? 0)
  const towelId = nextTowelId(world, { towels: others }, config)
  if (load && linenIds.length < load.sheets) return state
  if (load && load.towels > 0 && towelId === undefined) return state
  const now = Math.floor(nowIn({ ...state, step: state.step + 1 }, config))
  const isPut = put.sheets.length > 0 || put.towels.length > 0
  const next: Load | null = isPut
    ? {
        ...{ sheets: put.sheets.length, towels: countOf(put.towels) },
        until: now + minutesFor(state, machine, config),
      }
    : null
  const kept = keptBy(state, machine, by.id)
  const ofTowels: LooseKind[] = load?.towels ? ["towels"] : []
  const inHand = { kind: "carried", by: by.id } as const
  const fits = linenIds.filter((_, i) =>
    canHold(
      [
        ...kept,
        ...ofTowels,
        ...linenIds.slice(0, i + 1).map(() => "linen" as const),
      ],
      by,
      config,
    ),
  ).length
  const spots = spotsAround(world, by.place, linenIds.length - fits, config)
  const sheetsOut = linenIds.map((id, i) => {
    const at = i < fits ? inHand : lyingAt(spots[i - fits], config.linen.size)
    return [id, { ...at, is: gives }] as const
  })
  return {
    ...state,
    linen: { ...linen, ...Object.fromEntries(sheetsOut) },
    towels:
      load?.towels && towelId
        ? { ...others, [towelId]: { ...inHand, is: gives, count: load.towels } }
        : others,
    laundry: { ...state.laundry, [machine]: next },
  }
}

/** The state after a player's tap in the laundry, in the step after its own. */
export const tapLaundry = <T extends Stocked & Pick<GameState, "innOwns">>(
  world: World,
  state: T,
  tap: LaundryTap,
  by: Carrier & Pick<Player, "place">,
  config: Config,
): T => {
  const { linen, laundry } = state
  switch (tap.kind) {
    // These only say why nothing is done.
    case "notClean":
    case "noneClean":
      return state
    case "takeLinen": {
      const id = nextLinenId(world, state, config)
      const hasRoom = hasRoomFor(state, "linen", by, config)
      if (id === undefined || !hasRoom || laundry.sheets === 0) return state
      const taken = { kind: "carried", by: by.id, is: "clean" } as const
      return {
        ...state,
        linen: { ...linen, [id]: taken },
        laundry: { ...laundry, sheets: laundry.sheets - 1 },
      }
    }
    case "shelveLinen": {
      const clean = sheetsOf(state, by.id, "clean")
      return {
        ...state,
        linen: clean.reduce((left, id) => without(left, id), linen),
        laundry: { ...laundry, sheets: laundry.sheets + clean.length },
      }
    }
    default:
      return tapMachine(world, state, tap.machine, by, config)
  }
}
