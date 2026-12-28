import { PointLight } from "three"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import {
  asSeenOutside,
  createOpeningLights,
  isSeenOutside,
  lookAtSign,
} from "@/src/game/render/titlePicture"
import { OPENING } from "@/src/game/sim/config"
import { atNight, isDarkIn, openingInTown } from "@/src/game/sim/opening"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { playedTownOf } from "@/src/outside/town/sim/theMap"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { middleOf } from "@/src/shared/sim/places"
import { innWorld } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import { withTown } from "../sim/days"

/* How the picture goes out to the sign at the road as it lights up, and the lights before that. */

const own = roomAt(innWorld, middleOf(innWorld.vacancy!.switch))
const { cuts, arrives, lights } = OPENING.title

const opened = (more: Partial<Opening>): WholeState => {
  const {
    power: _,
    noVacancy: __,
    ...state
  } = openingInTown(innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  void [_, __]
  const { opening } = state.town!
  return withTown(
    { ...state, power: null, step: 0 },
    { opening: { ...opening!, since: 0, lit: { [own]: 0 }, ...more } },
  )
}
const title = (steps: number): WholeState => ({
  ...opened({ at: "title" }),
  step: steps,
})

describe("the picture of the title", () => {
  const [sign] = playedTownOf().things.filter(({ kind }) => kind === "neonSign")
  const middle = { x: sign.x + sign.width / 2, z: sign.y + sign.depth / 2 }
  const lookAt = (steps: number, isCalm = false) =>
    lookAtSign(title(steps), 0, isCalm)!.middle
  type At = ReturnType<typeof lookAt>
  const between = (one: At, other: At) =>
    Math.hypot(one.x - other.x, one.z - other.z)
  /** How far the picture still has to go. */
  const farAt = (steps: number, isCalm = false) =>
    between(lookAt(steps, isCalm), lookAt(arrives))

  it("stays at the inn until a moment after the switch, and is outside from then on", () => {
    const later = { ...opened({ at: "lights" }), step: 1000 }
    expect([title(0), title(cuts - 1), later].map(isSeenOutside)).toEqual([
      ...[false, false, false],
    ])
    expect([title(cuts), title(lights)].map(isSeenOutside)).toEqual([
      ...[true, true],
    ])
    expect(lookAtSign(title(cuts - 1), 0, false)).toBeNull()
  })

  it("goes nearer to the sign all the time, until it is there before that lights up", () => {
    const all = Array.from({ length: 10 }, (_, i) =>
      farAt(Math.floor(cuts + (i * (arrives - cuts)) / 9)),
    )
    expect(all).toEqual(all.toSorted((one, other) => other - one))
    expect(all[0]).toBeGreaterThan(5)
    expect(between(lookAt(arrives), middle)).toBeLessThan(3)
    expect(farAt(arrives + 50)).toBe(0)
    expect(arrives).toBeLessThan(lights)
  })

  it("is at the sign at once with reduced motion", () => {
    expect(farAt(cuts, true)).toBe(0)
  })

  it("has nobody out there, as all of them are still inside", () => {
    expect(asSeenOutside(title(cuts - 1), false).yard).toBeUndefined()
    const { yard } = asSeenOutside(title(cuts), false)
    expect(yard).toMatchObject({ arena: "street", fighters: {}, foes: {} })
  })
})

describe("the sign", () => {
  const isLit = (steps: number, isCalm = false) =>
    !asSeenOutside(title(steps), isCalm).noVacancy

  it("lights up once the picture is there, and drops out at first", () => {
    expect(isLit(lights - 1)).toBe(false)
    const after = Array.from({ length: 30 }, (_, i) => isLit(lights + i))
    expect(after[0]).toBe(true)
    expect(after).toContain(false)
    expect(after.at(-1)).toBe(true)
  })

  it("only lights up with reduced motion", () => {
    for (let i = 0; i < 30; i += 1) expect(isLit(lights + i, true)).toBe(true)
  })
})

describe("the lights of the inn", () => {
  let inn: InnScene
  beforeAll(() => {
    inn = createInnScene(
      ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
      ...([undefined, undefined, [createOpeningLights]] as const),
    )
  })
  afterAll(() => inn.dispose())
  /** How many lamps are on. */
  const lampsAt = (state: WholeState) => {
    const current = atNight(innWorld, state)
    inn.show({ previous: current, current, alpha: 1 }, "ann")
    let on = 0
    inn.scene.traverseVisible((each) => {
      if (each instanceof PointLight && each.intensity > 0) on += 1
    })
    return on
  }

  it("are off in a room that nobody has come into since there is power", () => {
    const dark = opened({ at: "lights", lit: {} })
    const lit = opened({ at: "lights", since: -100, lit: { [own]: -100 } })
    expect(isDarkIn(innWorld, dark, own, false)).toBe(true)
    expect(lampsAt(dark)).toBe(0)
    expect(lampsAt(lit)).toBeGreaterThan(0)
  })
})
