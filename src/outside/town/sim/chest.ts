import { isArm } from "./arming"
import { byWorth, isPaidFor, LOOT, OWN_PLACES } from "./gives"
import { CHEST, SHELVES } from "./numbers"
import {
  fitsAt,
  gapFor,
  hasSuch,
  movedTo,
  putAll,
  shoved,
  turned,
  whatIn,
  type Pack,
  type Packed,
  type Room,
  type Way,
} from "./packing"
import type { LootId } from "./place"

/*
 * A chest at the inn for what was found outside. It is one for all, and things are packed into
 * it by the rules of a backpack. What lies in it goes by its cell, and not by its place in a
 * list: so who reaches for something that somebody else has just taken gets nothing, rather
 * than what is next to it. Shelves that were built for it are more rows of it, below the others,
 * so that nothing in it is anywhere else for them.
 */

/** What lies in the chest, and how many shelves were built for it, if any. */
export type Chest = Readonly<{ chest: Pack; shelves?: number }>

/** The cells of the chest, with so many shelves. */
export const roomOfChest = (shelves = 0) => ({
  columns: CHEST.columns,
  rows: CHEST.rows + shelves * SHELVES.rows,
})

/**
 * The chest, how many there are of what has a place of its own, and what each has in their
 * backpack, which has so many places.
 */
export type Store = Chest &
  Readonly<{
    stock: Readonly<Record<LootId, number>>
    packs: Readonly<Record<string, Pack>>
    places: number
  }>

const cellOf = ({ x, y }: Readonly<{ x: number; y: number }>) =>
  y * CHEST.columns + x

/** What begins at each of its cells, row by row. */
export const inCells = ({
  chest,
  shelves,
}: Chest): readonly (LootId | null)[] => {
  const { columns, rows } = roomOfChest(shelves)
  const cells: (LootId | null)[] = Array.from(
    { length: columns * rows },
    () => null,
  )
  for (const each of chest) cells[cellOf(each)] = each.what
  return cells
}

/** What begins at a cell, by its place in the list, or -1. */
export const atCell = (chest: Pack, cell: number): number =>
  chest.findIndex((each) => cellOf(each) === cell)

/** Whether there is room for something, wherever that is. */
export const fitsInto = (
  { packs, places }: Store,
  id: string,
  what: LootId,
): boolean => gapFor(packs[id] ?? [], places, what) !== null

/** "take 13" from that cell, or "drop 0" from the backpack: to where it fits, or to this cell. */
const PUT = /^(take|drop) (\d{1,2})(?: (\d{1,2}) (\d{1,2})( turned)?)?$/
/** "move 0 2 1 turned", "turn 0" and "shove 0 left" in the backpack, or in the chest. */
const MOVE = /^move (\d{1,2}) (\d{1,2}) (\d{1,2})( turned)?( there)?$/
const TURN = /^turn (\d{1,2})( there)?$/
const SHOVE = /^shove (\d{1,2}) (up|down|left|right)( there)?$/

/**
 * "sell 3 comb" and "trash 3 comb" out of the backpack, or "sell 13 comb there" from that cell of
 * the chest. It says what, as something else may lie there by then, and it can't be had back.
 */
const PART = /^(sell|trash) (\d{1,2}) ([a-zA-Z]+\d?)( there)?$/
type Parting = "sell" | "trash"

/** The choice that sells what lies there, or throws it away. */
export const partingOf = (
  how: Parting,
  what: LootId,
  at: number,
  isThere: boolean,
): string => `${how} ${at} ${what}${isThere ? " there" : ""}`

const partOf = (choice: string) => {
  const [, how, at, name, there] = PART.exec(choice) ?? []
  const what = LOOT.find((each) => each === name)
  if (!what) return undefined
  return { how: how as Parting, at: Number(at), what, isThere: Boolean(there) }
}

/** Whether a choice is one that is made at the chest. "all" puts all away. */
export const isChestChoice = (choice: string): boolean =>
  ["all", "leave"].includes(choice) ||
  partOf(choice) !== undefined ||
  [PUT, MOVE, TURN, SHOVE].some((each) => each.test(choice))

/** What has to be next to the chest: things go from one side to the other. */
export const isPutting = (choice: string): boolean =>
  choice === "all" || PUT.test(choice)

type To = Omit<Packed, "what">
const toOf = (x: string, y: string, isTurned: string | undefined): To => ({
  ...{ x: Number(x), y: Number(y) },
  ...(isTurned && { isTurned: true }),
})

/** With what is allowed of a backpack in the chest, as far as there is room. The rest lies as it did. */
export const putAway = (
  { chest, shelves }: Chest,
  pack: Pack,
  isAllowed: (what: LootId) => boolean,
): Readonly<{ chest: Pack; pack: Pack }> => {
  const going = pack
    .filter(({ what }) => isAllowed(what))
    .toSorted((one, other) => byWorth(one.what, other.what))
  const { pack: next, put } = putAll(
    chest,
    roomOfChest(shelves),
    going.map(({ what }) => what),
  )
  if (put.length === 0) return { chest, pack }
  const gone = put.map((i) => going[i])
  return { chest: next, pack: pack.filter((each) => !gone.includes(each)) }
}

/** With this one more at the place of its own. */
const placed = (stock: Store["stock"], what: LootId): Store["stock"] => ({
  ...stock,
  [what]: stock[what] + 1,
})

const taking = (store: Store, id: string, cell: number, to?: To): Store => {
  const { chest, packs, places } = store
  const pack = packs[id] ?? []
  const i = atCell(chest, cell)
  if (i < 0) return store
  const { what } = chest[i]
  const put = to ? { what, ...to } : gapFor(pack, places, what)
  if (!put || hasSuch(pack, what) || !fitsAt(pack, places, put)) return store
  return {
    ...store,
    chest: chest.toSpliced(i, 1),
    packs: { ...packs, [id]: [...pack, put] },
  }
}

const dropping = (store: Store, id: string, i: number, to?: To): Store => {
  const { chest, shelves, packs } = store
  const own = packs[id]?.[i]
  if (!own) return store
  const { what } = own
  if (OWN_PLACES.includes(what))
    return {
      ...{ ...store, stock: placed(store.stock, what) },
      packs: { ...packs, [id]: packs[id].toSpliced(i, 1) },
    }
  const room = roomOfChest(shelves)
  const put = to ? { what, ...to } : gapFor(chest, room, what)
  if (!put || !fitsAt(chest, room, put)) return store
  return {
    ...store,
    chest: [...chest, put],
    packs: { ...packs, [id]: packs[id].toSpliced(i, 1) },
  }
}

/** With another order in the chest, or in somebody's backpack. */
const sorted = (
  store: Store,
  id: string,
  at: number,
  isThere: boolean,
  how: (pack: Pack, room: Room, i: number) => Pack,
): Store => {
  const { chest, shelves, packs, places } = store
  if (isThere) {
    const next = how(chest, roomOfChest(shelves), atCell(chest, at))
    return next === chest ? store : { ...store, chest: next }
  }
  const pack = packs[id] ?? []
  const next = how(pack, places, at)
  return next === pack ? store : { ...store, packs: { ...packs, [id]: next } }
}

/**
 * What somebody parts with by this choice, and all that is left, or null if it isn't there, or
 * nobody pays for it.
 */
export const partedWith = (
  store: Store,
  id: string,
  choice: string,
): Readonly<{ how: Parting; what: LootId; left: Store }> | null => {
  const parts = partOf(choice)
  if (!parts) return null
  const { how, at, what, isThere } = parts
  if (how === "sell" && !isPaidFor(what)) return null
  const { chest, packs } = store
  const pack = isThere ? chest : (packs[id] ?? [])
  const i = isThere ? atCell(chest, at) : at
  if (pack[i]?.what !== what) return null
  const rest = pack.toSpliced(i, 1)
  const left = isThere
    ? { ...store, chest: rest }
    : { ...store, packs: { ...packs, [id]: rest } }
  return { how, what, left }
}

/** With all but the weapons of somebody where it goes: in the chest only as far as there is room. */
export const allPutAway = (store: Store, id: string): Store => {
  const { packs } = store
  const all = packs[id] ?? []
  const has = ({ what }: Packed) => OWN_PLACES.includes(what)
  const { chest, pack } = putAway(
    store,
    all.filter((each) => !has(each)),
    (what) => !isArm(what),
  )
  if (pack.length === all.length) return store
  const stock = whatIn(all.filter(has)).reduce(placed, store.stock)
  return { ...store, chest, stock, packs: { ...packs, [id]: pack } }
}

/** What somebody says to do at the chest. Anything else leaves it the very same. */
export const chestDoes = (store: Store, id: string, choice: string): Store => {
  if (choice === "all") return allPutAway(store, id)
  const put = PUT.exec(choice)
  if (put) {
    const [, does, at, x, y, isTurned] = put
    const to = x === undefined ? undefined : toOf(x, y, isTurned)
    const doing = does === "take" ? taking : dropping
    return doing(store, id, Number(at), to)
  }
  const move = MOVE.exec(choice)
  if (move) {
    const [, at, x, y, isTurned, there] = move
    return sorted(store, id, Number(at), Boolean(there), (pack, room, i) =>
      movedTo(pack, room, i, toOf(x, y, isTurned)),
    )
  }
  const turn = TURN.exec(choice)
  if (turn) return sorted(store, id, Number(turn[1]), Boolean(turn[2]), turned)
  const shove = SHOVE.exec(choice)
  if (!shove) return store
  const [, at, way, there] = shove
  return sorted(store, id, Number(at), Boolean(there), (pack, room, i) =>
    shoved(pack, room, i, way as Way),
  )
}
