import { timeOf } from "./clock"
import type { Config } from "./config"
import { linenOf, nextLinenId, strippedIn, type NeedsTap } from "./linen"
import { without } from "./loose"
import { cutSince } from "./power"
import type { GameState, Laundry, Linen, Load, Towels } from "./state"
import {
  hangingIn,
  nextTowelId,
  towelsOfPlayer,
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
 * to put in then swaps it for that.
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

type Stocked = Pick<
  GameState,
  "step" | "playFrom" | "power" | "linen" | "towels" | "laundry"
>
type Around = Stocked & Pick<GameState, "fixtures" | "litter">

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

/** Whether a machine has something in it that isn't done yet. */
export const isRunning = (
  state: Pick<GameState, "step" | "playFrom" | "power" | "laundry">,
  machine: Machine,
  config: Config,
): boolean => {
  const load = state.laundry[machine]
  return load !== null && nowIn(state, config) < load.until
}

/**
 * The laundry as the power comes back: what wasn't done yet as it went out still takes as
 * long as it had to go then.
 */
export const goesOn = (
  state: Pick<GameState, "step" | "playFrom" | "power" | "laundry">,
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

/** The sheets and the towels a player has in hand, each with its id. */
const handsOf = (state: Stocked, playerId: string) => ({
  sheets: linenOf(state, playerId),
  towels: towelsOfPlayer(state, playerId),
})

/**
 * What a tap at a machine would do for a player with nothing in hand but sheets or
 * towels: all that it takes goes in, and all that is done comes out, if there is a hand
 * free for that.
 */
const machineTapOf = (
  state: Stocked,
  machine: Machine,
  playerId: string,
  config: Config,
): MachineTap | null => {
  if (isRunning(state, machine, config)) return null
  const { takes, taps } = MACHINES[machine]
  const { sheets, towels } = handsOf(state, playerId)
  const load = state.laundry[machine]
  const isKept = (held: readonly [string, Linen | Towels] | undefined) =>
    held !== undefined && held[1].is !== takes
  if (load && load.sheets > 0 && isKept(sheets)) return null
  if (load && load.towels > 0 && isKept(towels)) return null
  const isPut = [sheets, towels].some((held) => held?.[1].is === takes)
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
  playerId: string,
  room: string,
  config: Config,
): Spot<LaundryTap | NeedsTap | HangTap | NeedsTowelsTap>[] => {
  const { sheets, towels } = handsOf(state, playerId)
  const isDirty = (held: readonly [string, Linen | Towels] | undefined) =>
    held !== undefined && held[1].is !== "clean"
  const notClean = (shelf: Shelf) =>
    piecesIn(world, room, shelf).map((piece) => ({
      ...piece,
      tap: { kind: "notClean", shelf } as const,
    }))
  return [
    ...machinesIn(world, state, playerId, room, config).filter(
      ({ tap }) => tap.kind !== "takeWash" && tap.kind !== "takeDry",
    ),
    ...(isDirty(sheets) ? notClean("linens") : []),
    ...(isDirty(towels) ? notClean("towels") : []),
    ...(isDirty(sheets)
      ? strippedIn(world, state, room).map((bed) => ({
          ...bed,
          tap: { kind: "needsLinen", bed: bed.id } as const,
        }))
      : []),
    ...(towels ? hangingIn(world, state, towels[1], room) : []),
  ]
}

const machinesIn = (
  world: World,
  state: Stocked,
  playerId: string,
  room: string,
  config: Config,
): Spot<MachineTap>[] =>
  ALL_MACHINES.flatMap((machine) => {
    const tap = machineTapOf(state, machine, playerId, config)
    return tap
      ? piecesIn(world, room, machine).map((piece) => ({ ...piece, tap }))
      : []
  })

/**
 * What a room has for a player with nothing in hand but sheets or towels, if anything:
 * what is done in its machines, and its shelves, which take clean ones back too.
 */
export const stockIn = (
  world: World,
  state: Stocked,
  playerId: string,
  room: string,
  config: Config,
): Spot<LaundryTap | ShelfTap>[] => {
  const { sheets, towels } = handsOf(state, playerId)
  const tapAt = (shelf: Shelf): LaundryTap | ShelfTap => {
    const isSheets = shelf === "linens"
    if (isSheets ? sheets : towels)
      return { kind: isSheets ? "shelveLinen" : "returnTowel" }
    const isLeft = isSheets
      ? state.laundry.sheets > 0
      : state.laundry.towels > 0 && nextTowelId(state, config) !== undefined
    if (!isLeft) return { kind: "noneClean", shelf }
    return { kind: isSheets ? "takeLinen" : "takeTowel" }
  }
  return [
    ...(["towels", "linens"] as const).flatMap((shelf) =>
      piecesIn(world, room, shelf).map((piece) => ({
        ...piece,
        tap: tapAt(shelf),
      })),
    ),
    ...machinesIn(world, state, playerId, room, config),
  ]
}

/**
 * What a player has in hand goes in a machine, and what is in there and done comes out.
 * It changes nothing if someone settled before them has used the machine.
 */
const tapMachine = <T extends Stocked & Pick<GameState, "innOwns">>(
  world: World,
  state: T,
  machine: Machine,
  playerId: string,
  config: Config,
): T => {
  if (!machineTapOf(state, machine, playerId, config)) return state
  const { takes, gives } = MACHINES[machine]
  const { sheets, towels } = handsOf(state, playerId)
  const sheetsPut = sheets?.[1].is === takes ? sheets[0] : undefined
  const towelsPut = towels?.[1].is === takes ? towels : undefined
  const linen = without(state.linen, sheetsPut)
  const others = without(state.towels, towelsPut?.[0])
  const load = state.laundry[machine]
  const linenId = nextLinenId(world, { linen }, config)
  const towelId = nextTowelId({ towels: others }, config)
  if (load && load.sheets > 0 && linenId === undefined) return state
  if (load && load.towels > 0 && towelId === undefined) return state
  const now = Math.floor(nowIn({ ...state, step: state.step + 1 }, config))
  const isPut = sheetsPut !== undefined || towelsPut !== undefined
  const next: Load | null = isPut
    ? {
        ...{ sheets: sheetsPut === undefined ? 0 : 1 },
        ...{ towels: towelsPut?.[1].count ?? 0 },
        until: now + minutesFor(state, machine, config),
      }
    : null
  const out = { kind: "carried", by: playerId, is: gives } as const
  return {
    ...state,
    linen: load?.sheets && linenId ? { ...linen, [linenId]: out } : linen,
    towels:
      load?.towels && towelId
        ? { ...others, [towelId]: { ...out, count: load.towels } }
        : others,
    laundry: { ...state.laundry, [machine]: next },
  }
}

/** The state after a player's tap in the laundry, in the step after its own. */
export const tapLaundry = <T extends Stocked & Pick<GameState, "innOwns">>(
  world: World,
  state: T,
  tap: LaundryTap,
  playerId: string,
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
      const isHeld = linenOf(state, playerId) !== undefined
      if (id === undefined || isHeld || laundry.sheets === 0) return state
      const taken = { kind: "carried", by: playerId, is: "clean" } as const
      return {
        ...state,
        linen: { ...linen, [id]: taken },
        laundry: { ...laundry, sheets: laundry.sheets - 1 },
      }
    }
    case "shelveLinen": {
      const [id, held] = linenOf(state, playerId) ?? []
      if (held?.is !== "clean") return state
      return {
        ...state,
        linen: without(linen, id),
        laundry: { ...laundry, sheets: laundry.sheets + 1 },
      }
    }
    default:
      return tapMachine(world, state, tap.machine, playerId, config)
  }
}
