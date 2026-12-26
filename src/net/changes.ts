/*
 * What differs between two pieces of plain data, as JSON has them. Little of the inn
 * changes from one step to the next, so this is far shorter than all of it.
 */

/** The new value, or what has changed inside a list or a thing with fields. */
export type Change = Readonly<
  | { to: unknown }
  | {
      in: Readonly<Record<string, Change>>
      /** The names of those that are there no more, if any. */
      gone?: readonly string[]
    }
>

type Fields = Readonly<Record<string, unknown>>

const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null

/** JSON leaves out what is undefined. */
const namesIn = (fields: Fields) =>
  Object.keys(fields).filter((name) => fields[name] !== undefined)

const isSameRow = (one: readonly string[], other: readonly string[]) =>
  one.length === other.length && one.every((name, i) => name === other[i])

/** Has the names of both come out in the same order too, or gives all of it. */
export const changeOf = (before: unknown, after: unknown): Change => {
  if (Object.is(before, after)) return { in: {} }
  if (!isObject(before) || !isObject(after)) return { to: after }
  if (Array.isArray(before) !== Array.isArray(after)) return { to: after }
  const [old, names] = [namesIn(before), namesIn(after)]
  const [had, has] = [new Set(old), new Set(names)]
  const kept = old.filter((name) => has.has(name))
  const added = names.filter((name) => !had.has(name))
  const gone = old.filter((name) => !has.has(name))
  if (!isSameRow([...kept, ...added], names)) return { to: after }
  if (Array.isArray(after) && added.length + gone.length > 0)
    return { to: after }

  const inside: [string, Change][] = added.map((name) => [
    name,
    { to: after[name] },
  ])
  for (const name of kept) {
    if (before[name] === after[name]) continue
    const change = changeOf(before[name], after[name])
    if ("to" in change || change.gone || Object.keys(change.in).length > 0)
      inside.push([name, change])
  }
  return { in: Object.fromEntries(inside), ...(gone.length > 0 && { gone }) }
}

/**
 * What it is after a change that came from outside, and so may be anything. What
 * isn't a change of this makes it undefined, or some part of it.
 */
export const changed = (before: unknown, change: unknown): unknown => {
  if (!isObject(change)) return undefined
  if (Object.hasOwn(change, "to")) return change.to
  const { in: inside, gone = [] } = change
  if (!isObject(before) || !isObject(inside) || !Array.isArray(gone))
    return undefined
  if (Array.isArray(before))
    return before.map((value: unknown, i) =>
      Object.hasOwn(inside, i) ? changed(value, inside[i]) : value,
    )
  const fields = new Map(Object.entries(before))
  gone.forEach((name) => fields.delete(name))
  for (const [name, each] of Object.entries(inside))
    fields.set(name, changed(fields.get(name), each))
  return Object.fromEntries(fields)
}
