import type { Seat } from "./seats"
import type { Drink, GameState } from "./state"
import type { Furniture, Place, Rect, World } from "./world"

/*
 * What there is to use behind the counter of the bar, each at a place of its own: a bottle
 * and a shaker by the shelves, the tap on the counter, and the sink.
 */

/** What is made there, or the glasses that are washed. */
export type Station = Drink | "glasses"

/** Where each is: on what, how far along it, as a share, and how wide, in tiles of it. */
const ALONG: Readonly<
  Record<Station, Readonly<{ on: Furniture["kind"]; at?: number }>>
> = {
  whiskey: { on: "bottles", at: 0.24 },
  // Between two stools as the camera sees it, or a head would be before it
  beer: { on: "counter", at: 0.45 },
  cocktail: { on: "bottles", at: 0.78 },
  // All of it
  glasses: { on: "barsink" },
}

/** How wide each is, as a share of how deep that is what it is on. */
const WIDE = 0.8

export type StationArea = Rect & Readonly<{ id: Station }>

/** Worked out once for each world, as it never changes. */
const known = new WeakMap<World, readonly StationArea[]>()

/** All that there is to use in the bar of a world, or nothing if there is none. */
export const barStationsIn = (world: World): readonly StationArea[] => {
  const before = known.get(world)
  if (before) return before
  const furniture =
    world.bar === undefined ? [] : world.rooms[world.bar].furniture
  const all = (Object.keys(ALONG) as Station[]).flatMap((id): StationArea[] => {
    const { on, at } = ALONG[id]
    const piece = furniture.find(({ kind }) => kind === on)
    if (!piece) return []
    const { x, y, width, height } = piece
    if (at === undefined) return [{ id, x, y, width, height }]
    const wide = Math.round(WIDE * height)
    const from = Math.round(x + at * width - wide / 2)
    return [{ ...{ id, y, height }, x: from, width: wide }]
  })
  known.set(world, all)
  return all
}

/**
 * Where the glass of who sits in a seat of the bar stands: on the counter before a stool, or on
 * their side of a table.
 */
export const glassAt = (world: World, { kind, down, facing }: Seat): Place => {
  const furniture =
    world.bar === undefined ? [] : world.rooms[world.bar].furniture
  const isStool = kind === "stool"
  const on = furniture.find(
    ({ kind, x, y, width, height }) =>
      kind === (isStool ? "counter" : "bartable") &&
      (isStool ||
        (down.x > x &&
          down.x < x + width &&
          down.y > y &&
          down.y < y + height)),
  )
  if (!on) return down
  if (isStool) return { x: down.x, y: Math.round(on.y + 0.72 * on.height) }
  const middle = on.x + on.width / 2
  const side = facing === "east" ? -1 : 1
  return { x: Math.round(middle + side * 0.08 * on.width), y: down.y }
}

/** The id of the job that each thing behind the counter is. */
export const jobIdOf = (station: Station) => `bar-${station}`

/** How much work one of these has had, by the id of its job, or nothing if it is none. */
export const workOnBar = (
  { bar }: Pick<GameState, "bar">,
  id: string,
): number | undefined => {
  if (!id.startsWith("bar-")) return undefined
  const pour = bar?.pours?.[id.slice("bar-".length) as Station]
  return pour && !pour.over ? pour.steps : 0
}
