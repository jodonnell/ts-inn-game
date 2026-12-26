import type { Danger, TownMap } from "../town/place"
import type { Point, Rect } from "../world"
import type { Arena } from "../yard/arena"
import { chance } from "../yard/chance"
import { isUp } from "../yard/fighters"
import { farBetween } from "../yard/geometry"
import { YARD } from "../yard/numbers"
import type { Fighter, Yard } from "../yard/state"
import { NO_KIT, withKit, type Kit } from "./kit"
import { RAID } from "./numbers"
import type { Lie, Raid } from "./state"

/*
 * What lies about where one goes out by `?event=raid`, to try things out without the loop
 * around it: one takes it by walking over it. In the town itself all of it is searched for,
 * and none of this is used.
 */

/** What lies there, and how far from the inn at least. */
const FINDS: Readonly<
  Record<string, Readonly<{ worth: Danger; kit?: Partial<Kit> }>>
> = {
  trophy: { worth: 4 },
  shotgun: {
    worth: 3,
    kit: { arms: [{ kind: "shotgun", loaded: 2 }], shells: 4 },
  },
  nailer: { worth: 2, kit: { arms: [{ kind: "nailer", loaded: 12 }] } },
  mop: { worth: 1, kit: { arms: [{ kind: "mop", loaded: 0 }] } },
  bandage: { worth: 1, kit: { bandages: 1 } },
  bandages: { worth: 3, kit: { bandages: 2 } },
  nails: { worth: 2, kit: { nails: 24 } },
  shells: { worth: 4, kit: { shells: 6 } },
}

const TILE = 3200

const isFree = ({ things, size }: Arena, { x, y }: Point): boolean => {
  const { radius } = YARD.fighter
  return (
    Math.min(x, y, size.width - x, size.height - y) > radius &&
    !things.some(
      (thing) =>
        x > thing.x - radius &&
        x < thing.x + thing.width + radius &&
        y > thing.y - radius &&
        y < thing.y + thing.height + radius,
    )
  )
}

/** A place beside something where one can stand, the south of it first. */
const beside = (arena: Arena, { x, y, width, height }: Rect): Point | null => {
  const by = YARD.fighter.radius + 100
  const [midX, midY] = [Math.round(x + width / 2), Math.round(y + height / 2)]
  const places = [
    { x: midX, y: y + height + by },
    { x: x + width + by, y: midY },
    { x: x - by, y: midY },
    { x: midX, y: y - by },
  ]
  return places.find((place) => isFree(arena, place)) ?? null
}

/** All that lies there as somebody goes out. */
export const drawLies = (
  arena: Arena,
  { spots }: Pick<TownMap, "spots">,
  seed: number,
): Raid["lies"] => {
  const free = spots.flatMap((spot) => {
    const at = beside(arena, spot)
    return at ? [{ at, worth: spot.worth }] : []
  })
  const lies: Record<string, Lie> = {}
  for (const [id, { worth, kit }] of Object.entries(FINDS)) {
    const isTaken = ({ at }: (typeof free)[number]) =>
      Object.values(lies).some((lie) => farBetween(lie, at) < TILE)
    const left = free.filter((each) => !isTaken(each))
    const off = Math.min(...left.map((each) => Math.abs(each.worth - worth)))
    const best = left.filter((each) => Math.abs(each.worth - worth) === off)
    if (best.length === 0) continue
    const { at } = best[chance(seed, `${id} lies`, 0, best.length)]
    lies[id] = { ...at, ...(kit && { kit: { ...NO_KIT, ...kit } }) }
  }
  return lies
}

/** What players have walked over is theirs, and what they were there for is brought home. */
export const stepFinds = (arena: Arena, yard: Yard, now: number): Yard => {
  const { raid, phase } = yard
  if (!raid || phase.kind !== "fight") return yard
  let { lies, carries } = raid
  const fighters: Record<string, Fighter> = { ...yard.fighters }
  for (const who in fighters) {
    if (!isUp(fighters[who])) continue
    for (const id in lies) {
      const lie = lies[id]
      if (farBetween(fighters[who], lie) > RAID.lies.reach) continue
      const { [id]: _, ...others } = lies
      void _
      lies = others
      if (lie.kit) fighters[who] = withKit(fighters[who], lie.kit)
      else carries = who
    }
  }
  const isHome =
    carries !== undefined &&
    isUp(fighters[carries]) &&
    arena.starts.some((at) => farBetween(fighters[carries!], at) < 2 * TILE)
  if (lies === raid.lies && !isHome) return yard
  return {
    ...{ ...yard, fighters },
    raid: { lies, ...(carries !== undefined && { carries }) },
    ...(isHome && { phase: { kind: "won", since: now } }),
  }
}
