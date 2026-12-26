import { chance } from "../yard/chance"
import { TURN } from "../yard/geometry"
import { YARD } from "../yard/numbers"
import type { Foe, FoeKind } from "../yard/state"
import { FOUND, LOOT } from "./gives"
import type { Danger, LootId, TownMap } from "./place"
import type { Mind, Night } from "./state"

/* What each night brings: what lies where, and who is about. All of it follows from its seed. */

/** How many things lie in a spot at most, by how good it is, and how often it is empty. */
const MANY: Readonly<Record<Danger, readonly number[]>> = {
  ...{ 1: [1, 2, 2, 3], 2: [1, 2, 3, 3] },
  ...{ 3: [2, 3, 3, 4], 4: [3, 4, 4, 5] },
}

const drawLoot = (seed: number, id: string, i: number, worth: Danger) => {
  const all = LOOT.reduce((sum, each) => sum + FOUND[each].lies[worth], 0)
  let left = chance(seed, `${id} what`, i, all)
  return LOOT.find((each) => (left -= FOUND[each].lies[worth]) < 0)!
}

/** What is in each spot. What was `always` there is gone once it is `had`. */
export const drawLies = (
  { spots }: TownMap,
  seed: number,
  had: readonly LootId[] = [],
): Night["lies"] =>
  Object.fromEntries(
    spots.flatMap(({ id, worth, always }) => {
      const many = MANY[worth][chance(seed, `${id} many`, 0, 4)]
      const drawn = Array.from({ length: many }, (_, i) =>
        drawLoot(seed, id, i, worth),
      )
      // What one has come for isn't the first that one sees.
      const all = always && !had.includes(always) ? [...drawn, always] : drawn
      return all.length > 0 ? [[id, all]] : []
    }),
  )

/** Of a hundred nights, on how many somebody is there, alone and for two. */
const THERE: Readonly<Record<Danger, readonly [number, number]>> = {
  ...{ 1: [75, 90], 2: [90, 100] },
  ...{ 3: [100, 100], 4: [100, 100] },
}
/** Of a hundred of them, how many spit, */
const SPITS: Readonly<Record<Danger, number>> = { 1: 0, 2: 35, 3: 45, 4: 45 }
/** and how many aren't alone. */
const PAIRS: Readonly<Record<Danger, readonly [number, number]>> = {
  ...{ 1: [10, 30], 2: [45, 75] },
  ...{ 3: [60, 85], 4: [70, 100] },
}
/** How far apart two stand. */
const APART = 2100
/** The largest is somebody else than in the yard: they can be beaten in passing. */
const LARGEST = { alone: 26, forTwo: 42 }

export const drawFoes = (
  { dens }: TownMap,
  seed: number,
  many: number,
  step: number,
): Readonly<{ foes: Record<string, Foe>; minds: Record<string, Mind> }> => {
  const foes: Record<string, Foe> = {}
  const minds: Record<string, Mind> = {}
  const at = many > 1 ? 1 : 0
  const worst = dens.flatMap(({ danger }, i) => (danger === 4 ? [i] : []))
  const largest = worst[chance(seed, "largest", 0, Math.max(1, worst.length))]
  const add = (id: string, x: number, y: number, kind: FoeKind, i: number) => {
    const { left } = YARD.foes[kind]
    foes[id] = {
      ...{ x, y, kind, does: "walks", since: step, ready: step },
      way: chance(seed, `${id} looks`, 0, TURN),
      left: kind === "last" ? (at ? LARGEST.forTwo : LARGEST.alone) : left,
    }
    const { wanders } = dens[i]
    minds[id] = { x: dens[i].x, y: dens[i].y, wanders }
  }
  dens.forEach(({ x, y, danger }, i) => {
    if (i === largest) return add(`den-${i}`, x, y, "last", i)
    const draws = (what: string, share: number) =>
      chance(seed, `den ${i} ${what}`, 0, 100) < share
    if (!draws("there", THERE[danger][at])) return
    const kind = (which: string) =>
      draws(which, SPITS[danger]) ? "spitter" : "runner"
    add(`den-${i}`, x, y, kind("spits"), i)
    if (draws("pair", PAIRS[danger][at]))
      add(`den-${i}-2`, x + APART, y, kind("spits too"), i)
  })
  return { foes, minds }
}
