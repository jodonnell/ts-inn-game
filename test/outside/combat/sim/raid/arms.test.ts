import { describe, expect, it } from "vitest"
import type {
  FightingInputs,
  FightingInput,
} from "@/src/outside/combat/sim/yard/input"
import { inHand, kitOf, type Kit } from "@/src/outside/combat/sim/raid/kit"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Mind } from "@/src/outside/combat/sim/raid/state"
import { stepIn } from "@/src/outside/combat/sim/yard/step"
import { stepRaid } from "@/src/outside/combat/sim/raid/step"
import type { FightInput } from "@/src/outside/combat/sim/yard/input"
import { createYardWatch } from "@/src/outside/combat/sim/yard/happenings"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import {
  doing,
  EMPTY,
  quietYard,
  runner,
  TILE,
  withFighter,
} from "../yard/play"
import { NO_KIT, withKit } from "./having"

const { arms, bandage } = RAID
const START = EMPTY.starts[0]
const WITH = {
  shotgun: { ...NO_KIT, arms: [{ kind: "shotgun", loaded: 2 }], shells: 3 },
  nailer: { ...NO_KIT, arms: [{ kind: "nailer", loaded: 3 }] },
} as const satisfies Record<string, Kit>

/** Ann with this in her backpack, and the pistol in her hands. */
const annWith = (kit: Kit, more: Partial<Fighter> = {}): Yard => {
  const yard: Yard = { ...quietYard(), arena: "street" }
  return {
    ...yard,
    fighters: { ann: { ...withKit(yard.fighters.ann, kit), ...more } },
  }
}
/** Somebody so many tiles east, who knows of her and is out of breath. */
const withFoe = (yard: Yard, tiles: number, more: Partial<Foe> = {}): Yard => {
  const at = { x: START.x + tiles * TILE, y: START.y }
  const mind: Mind = {
    ...mindAt({ ...at, wanders: 0 }, 0),
    ...{ mood: "chases", saw: 0, at: START },
  }
  const foe = runner(at.x, at.y, { does: "rests", mind, ...more })
  return { ...yard, foes: { foe } }
}
const played = (
  yard: Yard,
  steps: number,
  doingIn: FightingInput | ((step: number, yard: Yard) => FightingInput),
  arena: Arena = EMPTY,
) => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    const inputs: FightingInputs = {
      ann: typeof doingIn === "function" ? doingIn(step, now) : doingIn,
    }
    now = stepRaid(arena, now, step, inputs)
    all.push(now)
  }
  return all
}
const press = (what: Partial<FightInput>) => (step: number) =>
  step === 0 ? doing(what) : doing()
const annOf = (all: readonly Yard[]) => all.at(-1)!.fighters.ann
/** With that in her hands, as after a press of the key for it. */
const holding = (kit: Kit): Yard =>
  withFighter(played(annWith(kit), 1, press({ draws: 3 }))[0], { ready: 0 })
const shots = (yard: Yard) => Object.values(yard.shots)
const shooting = doing({ aim: 0, fires: true })

const BARE: Yard = { ...quietYard(), arena: "street" }

describe("the trigger", () => {
  const { every } = YARD.pistol
  const PISTOL = BARE
  const at = (steps: readonly number[]) => (step: number) =>
    doing({
      aim: 0,
      shoots: true,
      ...(steps.includes(step) && { fires: true }),
    })
  /** In which steps something was shot, with the trigger pulled in these. */
  const shotIn = (yard: Yard, steps: readonly number[], many = 40) =>
    played(yard, many, at(steps)).flatMap(({ fighters }, i, all) =>
      fighters.ann.fired > (all[i - 1]?.fighters.ann.fired ?? 0) ? [i] : [],
    )

  it("sends out one shot for each pull, however long it is held", () => {
    for (const yard of [PISTOL, holding(WITH.shotgun), holding(WITH.nailer)]) {
      expect(shotIn(yard, [])).toEqual([])
      expect(shotIn(yard, [0])).toEqual([0])
    }
    const later = 3 * every
    expect(shotIn(PISTOL, [0, later])).toEqual([0, later])
  })

  it("keeps a pull in mind that comes a little too early, and no other", () => {
    expect(shotIn(PISTOL, [0, 1])).toEqual([0, every])
    // However many come meanwhile, it is one more.
    expect(shotIn(PISTOL, [0, 1, 2, 3])).toEqual([0, every])
    const { every: long } = arms.shotgun
    const shotgun = holding(WITH.shotgun)
    expect(shotIn(shotgun, [0, long - 1])).toEqual([0, long])
    expect(shotIn(shotgun, [0, 1])).toEqual([0])
  })

  it("isn't lost to who has just taken something else in hand", () => {
    const yard = annWith(WITH.shotgun)
    const all = played(yard, arms.change + 3, (step) =>
      doing(step === 0 ? { draws: 3 } : step === 1 ? { fires: true } : {}),
    )
    expect(annOf(all).fired).toBe(1)
  })
})

/** What is in her hands, once each of these was pressed after the other. */
const handsAfter = (yard: Yard, presses: readonly Partial<FightInput>[]) => {
  const hands: unknown[] = []
  let now = yard
  for (const what of presses) {
    now = played(now, 5, press(what)).at(-1)!
    hands.push(inHand(now.fighters.ann))
  }
  return hands
}
const BOTH = annWith({
  ...WITH.shotgun,
  arms: [...WITH.shotgun.arms, ...WITH.nailer.arms],
})

describe("what is in hand", () => {
  it("is the pistol or the scythe, for who has found nothing", () => {
    expect(inHand(BARE.fighters.ann)).toBe("pistol")
    const presses = [{ draws: 2 }, { draws: 3 }, { draws: 1 }] as const
    expect(handsAfter(BARE, presses)).toEqual(["scythe", "scythe", "pistol"])
  })

  it("is what was found by the third key, and by that again the other one", () => {
    const presses = [{ draws: 3 }, { draws: 3 }, { draws: 3 }] as const
    expect(handsAfter(annWith(WITH.shotgun), presses)).toEqual([
      ...["shotgun", "shotgun", "shotgun"],
    ])
    expect(handsAfter(BOTH, presses)).toEqual(["shotgun", "nailer", "shotgun"])
    // The one that was there last comes back first.
    const later = [{ draws: 3 }, { draws: 3 }, { draws: 1 }, { draws: 3 }]
    expect(handsAfter(BOTH, later as Partial<FightInput>[]).at(-1)).toBe(
      "nailer",
    )
  })

  it("goes through all that one has, one way and the other", () => {
    const all = ["pistol", "scythe", "shotgun", "nailer"]
    const on = Array.from({ length: 4 }, () => ({ turns: 1 }) as const)
    expect(handsAfter(BOTH, on)).toEqual([...all.slice(1), all[0]])
    const back = Array.from({ length: 4 }, () => ({ turns: -1 }) as const)
    expect(handsAfter(BOTH, back)).toEqual(all.toReversed())
    expect(handsAfter(BARE, on)).toEqual([
      ...["scythe", "pistol", "scythe", "pistol"],
    ])
  })

  it("is what one had last, if asked for", () => {
    const swaps = { swaps: true } as const
    expect(handsAfter(BARE, [swaps, swaps])).toEqual(["scythe", "pistol"])
    expect(
      handsAfter(BOTH, [{ draws: 3 }, { draws: 2 }, swaps, swaps]),
    ).toEqual(["shotgun", "scythe", "shotgun", "scythe"])
  })

  it("is no use for a moment after it was changed, and only then", () => {
    const changed = played(BARE, 1, press({ draws: 2 }))[0].fighters.ann
    expect(changed.ready).toBe(1 + arms.change)
    const same = played(BARE, 1, press({ draws: 1 }))[0].fighters.ann
    expect(same.ready).toBe(BARE.fighters.ann.ready)
  })

  it("can be changed in the middle of a roll, and stops loading", () => {
    const rolls = played(BARE, 3, (step) =>
      doing(step === 0 ? { rolls: true } : step === 2 ? { draws: 2 } : {}),
    )
    expect(annOf(rolls).rolls).toBeDefined()
    expect(inHand(annOf(rolls))).toBe("scythe")
    const loads = withFighter(BARE, { loads: 0, rounds: 2 })
    const after = annOf(played(loads, 40, press({ draws: 2 })))
    expect(after.loads).toBeUndefined()
    expect(after.rounds).toBe(2)
  })
})

describe("the pistol's rounds", () => {
  const holds = 5
  const gear = { hearts: 6, speed: 720, rounds: holds }
  const having = (rounds: number, cartridges: number) =>
    annWith({ ...NO_KIT, cartridges }, { rounds, gear })

  it("come out of one's pockets, as many as there are", () => {
    const reloads = press({ reloads: true })
    const loaded = (rounds: number, cartridges: number) => {
      const all = played(having(rounds, cartridges), 30, reloads)
      return [annOf(all).rounds, kitOf(annOf(all)).cartridges]
    }
    expect(loaded(2, 9)).toEqual([5, 6])
    expect(loaded(2, 1)).toEqual([3, 0])
    // Nobody begins to load for nothing.
    const [none] = played(having(2, 0), 1, reloads)
    expect(none.fighters.ann.loads).toBeUndefined()
    const [full] = played(having(holds, 3), 1, reloads)
    expect(full.fighters.ann.loads).toBeUndefined()
  })

  it("are loaded by themselves once it is empty, until there are no more", () => {
    const all = played(having(2, 6), 300, shooting)
    expect(annOf(all).fired).toBe(8)
    expect(annOf(all).rounds).toBe(0)
    expect(annOf(all).loads).toBeUndefined()
    expect(inHand(annOf(all))).toBe("pistol")
  })

  it("have an empty one click at each pull, as all others that are empty", () => {
    const empty = {
      pistol: having(0, 0),
      shotgun: holding({ ...NO_KIT, arms: [{ kind: "shotgun", loaded: 0 }] }),
      nailer: holding({ ...NO_KIT, arms: [{ kind: "nailer", loaded: 0 }] }),
    }
    for (const yard of Object.values(empty)) {
      const watch = createYardWatch()
      watch(yard, 0)
      const all = played(yard, 40, (step) =>
        doing(step === 0 || step === 20 ? { fires: true } : {}),
      )
      const told = all.flatMap((each, i) => watch(each, i + 1))
      expect(told.map(({ kind }) => kind)).toEqual(["click", "click"])
      expect(annOf(all).fired).toBe(0)
      expect(annOf(all)).not.toHaveProperty("pulls")
    }
  })

  it("are no matter in the yard, where there are always more", () => {
    const yard = withFighter(quietYard(), { rounds: 1 })
    let now = yard
    for (let step = 0; step < 30; step += 1)
      now = stepIn(
        ...([EMPTY, now, step] as const),
        { ann: doing(step === 0 ? { shoots: true } : {}) },
        YARD,
      )
    expect(now.fighters.ann.rounds).toBe(YARD.pistol.rounds)
  })
})

describe("the shotgun", () => {
  it("sends out many at once, and takes its time", () => {
    const all = played(holding(WITH.shotgun), arms.shotgun.every, shooting)
    expect(shots(all[0]).length).toBeGreaterThan(4)
    expect(all[0].fighters.ann.fired).toBe(1)
    expect(annOf(all).fired).toBe(1)
    expect(arms.shotgun.every).toBeGreaterThan(YARD.pistol.every)
  })

  it("gets who is near at once, and hardly anybody far off", () => {
    const leftAt = (tiles: number) =>
      played(withFoe(holding(WITH.shotgun), tiles), 7, shooting).at(-1)!.foes
        .foe
    expect(leftAt(2.5)).toBeUndefined()
    expect(leftAt(12)).toBeDefined()
  })

  it("is loaded with what one has found, until there is no more", () => {
    const { fired, found } = annOf(played(holding(WITH.shotgun), 400, shooting))
    // Two in it, and three in the backpack
    expect(fired).toBe(5)
    expect(kitOf({ found })).toMatchObject({
      ...{ shells: 0, arms: [{ kind: "shotgun", loaded: 0 }] },
    })
    // It stays in hand: nothing is changed but by a press.
    expect(inHand({ found })).toBe("shotgun")
  })
})

describe("the nail gun", () => {
  it("isn't heard by who is a few rooms away", () => {
    const mood = (kit: Kit | null) => {
      const calm = { does: "walks", mind: undefined } as const
      const from = holding(kit ?? NO_KIT)
      const yard = withFoe(from, 6, calm)
      const at = yard.foes.foe
      const mind = mindAt({ x: at.x, y: at.y, wanders: 0 }, 0)
      const foe = { ...at, mind }
      const north = doing({ aim: 3072, fires: true })
      return played({ ...yard, foes: { foe } }, 3, north).at(-1)!.foes.foe.mind!
        .mood
    }
    expect(mood(null)).not.toBe("dozes")
    expect(mood(WITH.nailer)).toBe("dozes")
  })
})

describe("the scythe", () => {
  const { reach, half, lasts, every } = arms.scythe
  const SCYTHE = withFighter(played(BARE, 1, press({ draws: 2 }))[0], {
    ready: 0,
  })
  const near = (reach + YARD.foes.runner.radius) / TILE - 0.1
  const swung = (yard: Yard, steps = lasts + 2, arena = EMPTY) =>
    played(yard, steps, press({ aim: 0, fires: true }), arena)

  it("gets who takes one bullet, right before one, and nobody else", () => {
    const yard = withFoe(SCYTHE, near, { left: 1 })
    const behind = { ...yard.foes.foe, x: START.x - near * TILE }
    const both = { ...yard, foes: { ...yard.foes, behind } }
    const { foes, shots } = swung(both).at(-1)!
    expect(foes.foe).toBeUndefined()
    expect(foes.behind).toBeDefined()
    expect(shots).toEqual({})
    expect(swung(withFoe(SCYTHE, near + 0.3)).at(-1)!.foes.foe.left).toBe(
      YARD.foes.runner.left,
    )
    expect(half).toBeLessThan(TURN / 4)
  })

  it("does as much as a bullet, once for each swing", () => {
    const all = swung(withFoe(SCYTHE, near - 0.4), every)
    expect(all.at(-1)!.foes.foe.left).toBe(YARD.foes.runner.left - 1)
  })

  it("still gets who comes into it a moment later", () => {
    const far = withFoe(SCYTHE, near + 0.4, { left: 1 })
    const [first, second] = swung(far)
    expect(first.foes.foe).toBeDefined()
    const { foe } = first.foes
    const closer = { ...foe, x: foe.x - 0.5 * TILE }
    const next = stepRaid(
      ...([EMPTY, { ...first, foes: { foe: closer } }, 1] as const),
      { ann: doing() },
    )
    expect(second.foes.foe).toBeDefined()
    expect(next.foes.foe).toBeUndefined()
  })

  it("doesn't go through a wall", () => {
    const wall = {
      ...{ x: START.x + 0.5 * TILE, y: START.y - 2 * TILE },
      ...{ width: 100, height: 4 * TILE },
    }
    const yard = withFoe(SCYTHE, near, { left: 1 })
    const all = swung(yard, 5, { ...EMPTY, things: [wall] })
    expect(all.at(-1)!.foes.foe).toBeDefined()
  })

  it("reaches further than an arm, and needs longer than the pistol", () => {
    expect(reach).toBeGreaterThan(TILE)
    expect(every).toBeGreaterThan(YARD.pistol.every)
    // Whoever is about to lunge still stands further off than that.
    expect(reach).toBeLessThan(RAID.hunters.clay.runsFrom)
  })

  it("never runs out, and is hardly heard", () => {
    const all = played(SCYTHE, 200, shooting)
    expect(inHand(annOf(all))).toBe("scythe")
    expect(annOf(all).fired).toBeGreaterThan(200 / every - 1)
    expect(annOf(all).rounds).toBe(BARE.fighters.ann.rounds)
    expect(RAID.noises.scythe).toBeLessThan(RAID.noises.walk)
  })
})

describe("a bandage", () => {
  const kit = { ...NO_KIT, bandages: 2 }
  const hurt = () => annWith(kit, { hearts: 2 })

  it("takes a while, and then gives hearts back", () => {
    const all = played(hurt(), bandage.takes + 1, press({ binds: true }))
    expect(all.at(-3)!.fighters.ann.hearts).toBe(2)
    expect(annOf(all).hearts).toBe(2 + bandage.hearts)
    expect(kitOf(annOf(all)).bandages).toBe(1)
    expect(annOf(all).binds).toBeUndefined()
  })

  it("isn't used by who isn't hurt, and never gives too many", () => {
    const well = played(annWith(kit), 80, press({ binds: true }))
    expect(kitOf(annOf(well)).bandages).toBe(2)
    const most = YARD.fighter.hearts
    const nearly = annWith(kit, { hearts: most - 1 })
    expect(annOf(played(nearly, 80, press({ binds: true }))).hearts).toBe(most)
    // Who has eaten something has more to fill.
    const { speed, rounds } = { ...YARD.fighter, ...YARD.pistol }
    const gear = { hearts: most + 1, speed, rounds }
    const fed = annWith(kit, { hearts: most, gear })
    expect(annOf(played(fed, 80, press({ binds: true }))).hearts).toBe(most + 1)
  })

  it("is kept if something comes in between: a roll, a shot, or being hurt", () => {
    const begun = played(hurt(), 20, press({ binds: true })).at(-1)!
    expect(begun.fighters.ann.binds).toBeDefined()
    for (const what of [{ rolls: true }, { fires: true }] as const) {
      const all = played(begun, 80, press(what))
      expect(annOf(all).hearts).toBe(2)
      expect(kitOf(annOf(all)).bandages).toBe(2)
    }
    const near = withFoe(begun, 0.3, { does: "walks", ready: 1000 })
    const bitten = played(near, 80, doing()).at(-1)!
    expect(bitten.fighters.ann.hearts).toBeLessThan(2)
    expect(kitOf(bitten.fighters.ann).bandages).toBe(2)
  })
})

it("nothing of it is lost by who goes down", () => {
  const yard = withFighter(holding(WITH.shotgun), { hearts: 1 })
  const all = played(withFoe(yard, 0.3, { does: "walks" }), 10, doing())
  expect(annOf(all).down).toBeDefined()
  expect(kitOf(annOf(all))).toEqual(WITH.shotgun)
})

it("is told of once for each shot, swing and bandage, however many fly", () => {
  const kindsIn = (kit: Kit, input: FightingInput, hearts = 2) => {
    const watch = createYardWatch()
    const begun = withFighter(holding(kit), { hearts })
    const all = [begun, ...played(begun, 8, input)]
    return all.flatMap((yard, i) => watch(yard, i))
  }
  const [shot, ...others] = kindsIn(WITH.shotgun, shooting)
  expect(shot).toMatchObject({ kind: "shot", arm: "shotgun" })
  expect(others.filter(({ kind }) => kind === "shot")).toEqual([])
  const swing = kindsIn(NO_KIT, doing({ aim: 0, fires: true, draws: 2 }))
  expect(swing).toMatchObject([{ kind: "swing" }])
  const bandages = { ...NO_KIT, bandages: 1 }
  const binding = doing({ binds: true })
  expect(kindsIn(bandages, binding)).toMatchObject([{ kind: "bind" }])
})
