import { MINUTES_PER_DAY } from "../clock"
import type { TimeRange } from "../config"

/*
 * What data from outside is checked with: each says whether something is of a type.
 */

export type Is<T> = (data: unknown) => data is T

export type Size = Readonly<{ width: number; height: number }>

/** Every field of a type, also those that can be missing. */
export type Fields<T> = { readonly [K in keyof T]-?: Is<T[K]> }

/** More players, guests, mud or payments than any game gets to. */
export const MOST_IN_LIST = 5000
/** Years of play */
export const MOST_STEPS = 2 ** 40
/** More days than any game gets to */
export const MOST_DAYS = 1_000_000
/** Far more than anybody cheats: a press gives $1000, and saves with more than this are refused. */
export const MOST_MONEY = 1_000_000_000
const LONGEST_ID = 64

export const isRecord = (data: unknown): data is Record<string, unknown> =>
  typeof data === "object" && data !== null && !Array.isArray(data)

/** A record with these fields and no others. */
export const recordOf = <T>(fields: Fields<T>): Is<T> => {
  // Once, as a state has hundreds of records, and is checked often
  const all = Object.entries<Is<unknown>>(fields)
  const names = new Set(all.map(([key]) => key))
  return (data): data is T => {
    if (!isRecord(data)) return false
    for (const key of Object.keys(data)) if (!names.has(key)) return false
    for (const [key, is] of all) if (!is(data[key])) return false
    return true
  }
}

/** Some of these ids, each with one of what it says. */
export const areOf =
  <T>(ids: ReadonlySet<string>, is: Is<T>): Is<Readonly<Record<string, T>>> =>
  (data): data is Readonly<Record<string, T>> =>
    isRecord(data) &&
    Object.entries(data).every(([id, each]) => ids.has(id) && is(each))

/** One for each of these ids and no others, each with what is right for it. */
export const perId = <T>(
  each: readonly (readonly [id: string, is: Is<T>])[],
): Is<Readonly<Record<string, T>>> => recordOf(Object.fromEntries(each))

export const listOf =
  <T>(is: Is<T>): Is<readonly T[]> =>
  (data): data is readonly T[] =>
    // Spread, as `every` passes over gaps in a list.
    Array.isArray(data) && data.length <= MOST_IN_LIST && [...data].every(is)

/** A list in which nothing comes twice. */
export const setOf = <T extends string>(is: Is<T>): Is<readonly T[]> =>
  where(listOf(is), (list) => new Set(list).size === list.length)

export const maybe =
  <T>(is: Is<T>): Is<T | undefined> =>
  (data): data is T | undefined =>
    data === undefined || is(data)

export const orNull =
  <T>(is: Is<T>): Is<T | null> =>
  (data): data is T | null =>
    data === null || is(data)

export const isWhole: Is<number> = (data): data is number =>
  Number.isInteger(data)

/** One of which something more is so. */
export const where =
  <T>(is: Is<T>, isSo: (value: T) => boolean): Is<T> =>
  (data): data is T =>
    is(data) && isSo(data)

export const whole =
  (least: number, most: number): Is<number> =>
  (data): data is number =>
    isWhole(data) && data >= least && data <= most

/** One of the keys of a record. */
export const keyOf =
  <K extends string>(record: Readonly<Record<K, unknown>>): Is<K> =>
  (data): data is K =>
    typeof data === "string" && Object.hasOwn(record, data)

export const isBoolean: Is<boolean> = (data) => typeof data === "boolean"
export const isTrue: Is<true> = (data) => data === true
export const isId: Is<string> = (data): data is string =>
  typeof data === "string" && data !== "" && data.length <= LONGEST_ID

/** A step of the game, */
export const isStep = whole(0, MOST_STEPS)
/** a minute of the inn's clock, counted from the first midnight, */
export const isMinute = whole(0, MOST_DAYS * MINUTES_PER_DAY)
/** and a day of it, counted from the first. */
export const isDay = whole(0, MOST_DAYS)
/** What random numbers are drawn from: see random.ts. */
export const isRandom = whole(0, 2 ** 32 - 1)

export const isIn = ({ from, to }: TimeRange, number: number) =>
  number >= from && number < to

export const idsOf = (list: readonly Readonly<{ id: string }>[]) =>
  new Set(list.map(({ id }) => id))
