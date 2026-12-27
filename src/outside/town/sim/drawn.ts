import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween, TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import type { Point } from "@/src/shared/sim/places"
import { arenasOf } from "./arenas"
import { reachableIn } from "./bags"
import { NIGHT } from "./numbers"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, FoeKind } from "@/src/outside/combat/sim/yard/state"
import { FOUND, GOES_WITH, LOOT } from "./gives"
import type { Danger, LootId, TownMap } from "./place"
import type { Night } from "./state"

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
      ).flatMap((each) => [each, GOES_WITH[each] ?? []].flat())
      // What one has come for isn't the first that one sees.
      const all = always && !had.includes(always) ? [...drawn, always] : drawn
      return all.length > 0 ? [[id, all]] : []
    }),
  )

/** Of a hundred nights, on how many somebody is there, alone and for two. */
const THERE: Readonly<Record<Danger, readonly [number, number]>> = {
  ...{ 1: [80, 100], 2: [90, 100] },
  ...{ 3: [100, 100], 4: [100, 100] },
}
/** Who it can be: next to the inn, nobody whom one has to get round. */
const KINDS: Readonly<Record<Danger, readonly FoeKind[]>> = {
  1: ["runner", "runner", "spitter", "caller"],
  2: ["runner", "runner", "spitter", "hider", "caller"],
  3: ["runner", "spitter", "hider", "hider", "caller"],
  4: ["runner", "spitter", "hider", "caller"],
}
/** Of a hundred of them, how many aren't alone. */
const PAIRS: Readonly<Record<Danger, readonly [number, number]>> = {
  ...{ 1: [25, 45], 2: [45, 70] },
  ...{ 3: [55, 80], 4: [70, 100] },
}
/** Of a hundred who sit somewhere, how many spit, and how many more there are for two. */
const SPITS = 30
const MORE_SIT = 20
/** How far apart two stand. */
const APART = 2100
/** How much room any of them needs who stands about. */
const WIDEST = Math.max(YARD.foes.runner.radius, YARD.foes.spitter.radius)
/** The largest is somebody else than in the yard: they can be beaten in passing. */
const LARGEST = { alone: 26, forTwo: 42 }

export const drawFoes = (
  { dens }: TownMap,
  seed: number,
  many: number,
  step: number,
): Record<string, Foe> => {
  const foes: Record<string, Foe> = {}
  const at = many > 1 ? 1 : 0
  const worst = dens.flatMap(({ danger }, i) => (danger === 4 ? [i] : []))
  const largest = worst[chance(seed, "largest", 0, Math.max(1, worst.length))]
  const sit = (id: string, i: number, kind: FoeKind) => {
    const { x, y, sits, wanders } = dens[i]
    const { way, sleeps } = sits!
    foes[id] = {
      ...{ x, y, kind, does: "walks", since: step, ready: step, way },
      left: YARD.foes[kind].left,
      mind: mindAt({ x, y, wanders, sits: sleeps ? "asleep" : "awake" }, step),
    }
  }
  const add = (id: string, x: number, y: number, kind: FoeKind, i: number) => {
    const { left } = YARD.foes[kind]
    foes[id] = {
      ...{ x, y, kind, does: "walks", since: step, ready: step },
      way: chance(seed, `${id} looks`, 0, TURN),
      left: kind === "last" ? (at ? LARGEST.forTwo : LARGEST.alone) : left,
      mind: mindAt(
        { x: dens[i].x, y: dens[i].y, wanders: dens[i].wanders },
        step,
      ),
    }
  }
  dens.forEach(({ x, y, danger, sits }, i) => {
    if (i === largest) return add(`den-${i}`, x, y, "last", i)
    const draws = (what: string, share: number) =>
      chance(seed, `den ${i} ${what}`, 0, 100) < share
    if (sits) {
      const share = sits.share + (at ? MORE_SIT : 0)
      if (draws("there", share))
        sit(`den-${i}`, i, draws("spits", SPITS) ? "spitter" : "runner")
      return
    }
    if (!draws("there", THERE[danger][at])) return
    const kinds = KINDS[danger]
    const kind = (which: string) =>
      kinds[chance(seed, `den ${i} ${which}`, 0, kinds.length)]
    add(`den-${i}`, x, y, kind("kind"), i)
    if (draws("pair", PAIRS[danger][at]))
      add(`den-${i}-2`, x + APART, y, kind("other kind"), i)
  })
  return foes
}

/** Who stands about where somebody knocks. In a town with nobody in it, nobody hears it. */
export const drawnByKnocks = (
  map: TownMap,
  knocks: Point,
  seed: number,
  many: number,
  step: number,
): Record<string, Foe> => {
  const foes: Record<string, Foe> = {}
  if (map.dens.length === 0) return foes
  const { ways } = arenasOf(map)
  const { near, far, wanders, spits, many: MOST } = NIGHT.knocks
  const all = reachableIn(map).filter((at) => {
    const away = farBetween(at, knocks)
    return away >= near && away <= far && isClear(ways, at, at, WIDEST)
  })
  for (let i = 0; i < MOST[many > 1 ? 1 : 0] && all.length > 0; i += 1) {
    const id = `knock-${i}`
    const at = all[chance(seed, `${id} where`, 0, all.length)]
    const kind: FoeKind =
      chance(seed, `${id} spits`, 0, 100) < spits ? "spitter" : "runner"
    foes[id] = {
      ...{ ...at, kind, does: "walks", since: step, ready: step },
      ...{ way: wayTo(at, knocks), left: YARD.foes[kind].left },
      mind: mindAt({ ...at, wanders }, step),
    }
  }
  return foes
}
