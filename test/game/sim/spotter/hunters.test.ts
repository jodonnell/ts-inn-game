import { describe, expect, it } from "vitest"
import {
  HUNTER_IDS,
  hunterAt,
  roaming,
  withHunters,
} from "@/src/game/sim/spotter/hunters"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { standBy } from "@/src/game/sim/spotter/standing"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import {
  blockAt,
  CROSSINGS,
  isOnLane,
  isWoods,
} from "@/src/outside/town/sim/map/twisted"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

const TILE = 3200
const out = beginOut()
/** They went out some time ago, for a trail to be older than that. */
const begun: SpotterState = {
  ...{ ...out, step: 1000, refuge: { ...out.refuge, since: 1000 } },
}
/** So long after the walker went out, on that day. */
const after = (steps: number, day = 1): SpotterState => ({
  ...begun,
  step: begun.step + steps,
  refuge: { ...begun.refuge, day },
})
const { comes } = HUNT
const late = after(comes.nose + 1)
const latest = after(comes.eyes + 1)
/** The walker is out of the way of all, at the edge of the forest, and doesn't fall. */
const aside = (state: SpotterState): SpotterState => {
  const { yard } = state
  const p1 = { ...yard.fighters.p1, x: TILE, y: TILE, hearts: 1000 }
  return { ...state, yard: { ...yard, fighters: { p1 } } }
}
/** What is true of it in each step, as nobody moves whom it could find. */
const watched = <T>(
  start: SpotterState,
  steps: number,
  of: (state: SpotterState) => T,
): readonly T[] => {
  let state = start
  return Array.from({ length: steps }, () => {
    state = tickSpotter(state, {})
    return of(state)
  })
}
const share = (all: readonly boolean[]) =>
  all.filter(Boolean).length / all.length
/** The nose there, and somebody who came by here, from first to last. */
const withTrail = (nose: Point, trail: readonly Point[]): SpotterState => {
  const state = tickSpotter(late, {})
  const { yard, step } = state
  const foe = { ...yard.foes.nose, ...nose }
  const last = trail.at(-1)!
  const p1 = { ...yard.fighters.p1, x: last.x, y: last.y }
  return {
    ...state,
    yard: { ...yard, foes: { nose: foe }, fighters: { p1 } },
    hunt: {
      ...state.hunt,
      shiftsFrom: 1e6,
      scent: trail.map(({ x, y }, i) => ({
        ...{ x, y, at: step - (trail.length - 1 - i) * HUNT.scent.every },
      })),
    },
  }
}

describe("who hunts", () => {
  it("is nobody at first, then the nose, and later the ears and the eyes", () => {
    const who = (state: SpotterState) =>
      Object.values(tickSpotter(state, {}).yard.foes)
        .map(({ mind }) => mind?.senses)
        .toSorted()
    expect(who(after(comes.nose - 2))).toEqual([])
    expect(who(late)).toEqual(["smells"])
    expect(who(after(comes.ears + 1))).toEqual(["hears", "smells"])
    expect(who(latest)).toEqual(["hears", "sees", "smells"])
  })

  it("is there sooner on the second day, but never at once", () => {
    const many = (state: SpotterState) =>
      Object.keys(tickSpotter(state, {}).yard.foes).length
    const middle = comes.ears - 100
    expect(many(after(middle, 2))).toBeGreaterThan(many(after(middle, 1)))
    expect(many(after(comes.nose - 2, 2))).toBe(0)
  })

  it("never comes in the middle of a thing", () => {
    const { things } = arenasOf(mapOf(begun.yard.map)).ways
    const isIn = ({ x, y }: Point) =>
      things.some(
        (each) =>
          x > each.x &&
          x < each.x + each.width &&
          y > each.y &&
          y < each.y + each.height,
      )
    const { yard } = begun
    const all = Array.from({ length: 60 }, (_, i) =>
      Object.values(
        withHunters({ ...yard, foes: {} }, begun.refuge, latest.step + i).foes,
      ),
    ).flat()
    expect(all.filter(isIn)).toEqual([])
  })

  it("comes far from the walker", () => {
    const { yard } = tickSpotter(latest, {})
    for (const foe of Object.values(yard.foes))
      expect(farBetween(foe, yard.fighters.p1)).toBeGreaterThan(HUNT.far)
  })
})

describe("the nose", () => {
  it("roams through the woods, and hardly ever is on a lane", () => {
    const places = watched(late, 900, ({ yard }) => yard.foes.nose)
    expect(share(places.map(isOnLane))).toBeLessThan(0.2)
    const far = Math.max(...places.map((each) => farBetween(each, places[0])))
    expect(far).toBeGreaterThan(15 * TILE)
  })

  it("doesn't know where anybody is without a trail", () => {
    const states = watched(late, 300, ({ hunt }) => hunt.trails)
    expect(new Set(states)).toEqual(new Set([null]))
  })

  it("follows where the walker went, from beside the lane", () => {
    // Along a lane, from one crossing to the next
    const [from, to] = [CROSSINGS[4], CROSSINGS[5]]
    const trail = Array.from({ length: 60 }, (_, i) => ({
      x: Math.round(from.x + ((to.x - from.x) * i) / 59),
      y: from.y,
    }))
    const start = { x: from.x + 6 * TILE, y: from.y + 5 * TILE }
    const state = withTrail(start, trail)
    const steps = watched(state, 160, ({ yard, hunt }) => ({
      ...{ nose: yard.foes.nose, trails: hunt.trails },
    }))
    expect(steps[5].trails).not.toBeNull()
    expect(share(steps.map(({ nose }) => isOnLane(nose)))).toBeLessThan(0.2)
    const goal = trail.at(-1)!
    expect(farBetween(steps.at(-1)!.nose, goal)).toBeLessThan(
      farBetween(start, goal) / 2,
    )
  })

  it("goes on through the woods once a trail leads no further, or only out of its reach", () => {
    const { x, y } = CROSSINGS[5]
    const nose = { x: x + 12 * TILE, y: y + 5 * TILE }
    const end = [0, 1, 2].map((i) => ({ x: x + (12 + i) * TILE, y }))
    const beyond = { x: x + 12 * TILE, y: y - 9 * TILE }
    for (const trail of [end, [...end, beyond]]) {
      const places = watched(
        aside(withTrail(nose, trail)),
        500,
        ({ yard }) => yard.foes.nose,
      )
      // It has long been at the end by then, and all of the trail can still be smelled.
      const after = places.slice(200)
      const far = Math.max(...after.map((at) => farBetween(at, after[0])))
      expect(far).toBeGreaterThan(5 * TILE)
    }
  })

  it("comes out of the woods for who is near", () => {
    const { x, y } = CROSSINGS[5]
    const trail = [0, 1, 2].map((i) => ({ x: x + (15 + i) * TILE, y }))
    const nose = { x: x + 16 * TILE, y: y + 6 * TILE }
    const moods = watched(
      withTrail(nose, trail),
      60,
      ({ yard }) => yard.foes.nose?.mind?.mood,
    )
    expect(moods).toContain("chases")
  })
})

describe("a trail", () => {
  it("is left by who walks, and is gone after a while", () => {
    const { p1 } = late.yard.fighters
    const moved = (state: SpotterState, by: number): SpotterState => ({
      ...state,
      yard: {
        ...state.yard,
        fighters: { p1: { ...p1, x: p1.x + by * TILE } },
      },
    })
    let state: SpotterState = begun
    for (let i = 0; i < 40; i += 1) state = tickSpotter(moved(state, i / 5), {})
    const { scent } = state.hunt
    expect(scent.length).toBeGreaterThan(2)
    const { lasts } = HUNT.scent
    const later = tickSpotter({ ...state, step: state.step + lasts + 9 }, {})
    for (const old of scent) expect(later.hunt.scent).not.toContainEqual(old)
  })
})

describe("the others", () => {
  it("get to the next crossing before they think of another", () => {
    const eyes = watched(aside(latest), 600, ({ yard }) => yard.foes.eyes)
    const been = CROSSINGS.filter((each) =>
      eyes.some((at) => farBetween(at, each) < 2 * TILE),
    )
    expect(been.length).toBeGreaterThan(1)
  })

  it("keep to where they are at home: the ears to places, the eyes to lanes", () => {
    const steps = watched(aside(latest), 600, ({ yard }) => yard)
    const eyes = steps.map(({ foes }) => isOnLane(foes.eyes))
    expect(share(eyes)).toBeGreaterThan(0.8)
    const been = new Set(
      steps.map(({ map, foes }) => blockAt(map, foes.ears, 2)),
    )
    been.delete(-1)
    expect(been.size).toBeGreaterThan(0)
  })

  it("look about once they are at a thing, though they get no nearer", () => {
    const { map } = begun.yard
    const { things } = arenasOf(mapOf(map)).ways
    const car = things.find(({ kind }) => kind === "car")!
    const firs = things.filter(({ kind }) => kind === "pine").slice(0, 30)
    for (const at of [car, ...firs].map(middleOf)) {
      const by = standBy(map, { x: at.x, y: at.y + 6 * TILE })
      const foe = hunterAt("ears", by, 0, 1000)
      const ears = { ...foe, mind: { ...foe.mind!, at } }
      const { yard } = aside({ ...begun, step: 1000 })
      const drone = { ...begun.hunt.drone, x: 0, y: 0 }
      const state = {
        ...{ ...begun, step: 1000, yard: { ...yard, foes: { ears } } },
        // Nothing else draws them.
        hunt: { ...begun.hunt, drone, shiftsFrom: 1e6 },
      }
      const is = watched(state, 200, ({ yard }) => yard.foes.ears.mind!)
      expect(is.some(({ there }) => there !== undefined)).toBe(true)
    }
  })

  it("go round a thing to who stands close by it on the other side", () => {
    const { yard } = begun
    const { things } = arenasOf(mapOf(yard.map)).ways
    const car = things.find(({ kind }) => kind === "car")!
    const { x } = middleOf(car)
    const close = TILE / 3
    const foe = hunterAt("ears", { x, y: car.y - close }, 0, 1000)
    const at = { x, y: car.y + car.height + close }
    expect(farBetween(foe, at)).toBeGreaterThan(2 * TILE)
    const ears = { ...foe, mind: { ...foe.mind!, at } }
    const { foes } = roaming({ ...yard, foes: { ears } }, 1000)
    expect(foes.ears.mind!.there).toBeUndefined()
  })

  it("always have another crossing to go to, wherever the walker is", () => {
    const { yard } = begun
    // Between two crossings, as after the drone, and the walker far off at the side
    const betweens = CROSSINGS.filter((each) => each.y > 100 * TILE).map(
      ({ x, y }) => ({ x: x + (x < 70 * TILE ? 21 : -21) * TILE, y }),
    )
    const last = CROSSINGS.at(-1)!
    // Or past the last of them, in the corner of the town
    const corner = { x: last.x + 5 * TILE, y: last.y + 4 * TILE }
    for (const at of [...betweens, corner]) {
      const p1 = { ...yard.fighters.p1, x: at.x, y: 11 * TILE }
      const foes = { eyes: hunterAt("eyes", at, 0, 0) }
      const next = roaming({ ...yard, foes, fighters: { p1 } }, 0)
      expect(farBetween(next.foes.eyes.mind!.at!, at)).toBeGreaterThan(TILE)
    }
  })

  it("have woods that are neither lanes nor places", () => {
    for (const each of CROSSINGS) {
      expect(isOnLane(each)).toBe(true)
      expect(isWoods(begun.yard.map, each)).toBe(false)
    }
  })
})

describe("all of them", () => {
  /** Where each goes next from there, thought of at many times. */
  const goals = (id: (typeof HUNTER_IDS)[number], from: Point, to: Point) =>
    Array.from({ length: 40 }, (_, now) => {
      const { yard } = begun
      const p1 = { ...yard.fighters.p1, ...to }
      const foes = { [id]: hunterAt(id, from, 0, now) }
      const next = roaming({ ...yard, foes, fighters: { p1 } }, now)
      return next.foes[id].mind!.at!
    })
  const [corner, opposite] = [CROSSINGS[0], CROSSINGS[CROSSINGS.length - 1]]

  it.each(HUNTER_IDS)("prowl about where the walker is: the %s", (id) => {
    for (const goal of goals(id, opposite, corner))
      expect(farBetween(goal, corner)).toBeLessThan(
        farBetween(opposite, corner),
      )
    for (const goal of goals(id, CROSSINGS[1], corner))
      expect(farBetween(goal, corner)).toBeLessThan(HUNT.about)
  })

  it.each(HUNTER_IDS)("have no idea where exactly that is: the %s", (id) => {
    const all = goals(id, CROSSINGS[5], CROSSINGS[6])
    expect(new Set(all.map(({ x, y }) => `${x} ${y}`)).size).toBeGreaterThan(1)
  })
})
