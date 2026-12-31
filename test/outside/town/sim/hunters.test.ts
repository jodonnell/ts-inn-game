import { describe, expect, it } from "vitest"
import { isHunter, isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { reachableIn } from "@/src/outside/town/sim/reachable"
import { isNight } from "@/src/outside/town/sim/check"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import {
  FIELD,
  played,
  street,
  withFighter,
  withNight,
  type Street,
} from "./field"

/* Those who hunt through the town: always some of them, and never where one looks. */

const MAPS = [undefined, "refuge"] as const
const MINUTE = 20 * 60
const { hunters: FEEL } = NIGHT
const huntersIn = ({ yard }: Street) =>
  Object.entries(yard.foes).filter(([, { kind }]) => isHunter(kind))

/** Nobody can be hurt, and their time never runs out, so that a night goes on. */
const spared = (from: Street, step: number): Street =>
  Object.keys(from.yard.fighters).reduce(
    (now, id) => withFighter(now, { hurt: step }, id),
    withNight(from, { spent: {} }),
  )
/** The streets of a night after each step, in which somebody walks to all kinds of places. */
const nightOf = (
  id: (typeof MAPS)[number],
  steps: number,
  players: readonly string[] = ["ann"],
  seed = 3,
): Street[] => {
  const map = mapOf(id)
  const all: Street[] = [street(players, map, seed)]
  const goals = reachableIn(map)
  for (let step = 0; step < steps; step += 1) {
    let now = spared(all.at(-1)!, step)
    // Somebody is shot now and then, for another one to come.
    if (step % 300 === 150) {
      const [[id]] = huntersIn(now)
      const { [id]: _, ...foes } = now.yard.foes
      void _
      now = { ...now, yard: { ...now.yard, foes } }
    }
    if (step % 200 === 199) {
      // Somewhere else, a walk of ten seconds away
      const { ann } = now.yard.fighters
      const near = goals.filter((at) => {
        const far = farBetween(at, ann)
        return far > 6 * TILE && far < 9 * TILE
      })
      const at = near[(step * 7919) % near.length]
      for (const who of players) now = withFighter(now, at, who)
    }
    const [next] = played(now, 1, {}, { map, first: step })
    all.push(next)
  }
  return all
}

describe.each(MAPS)("on a night in the town (%s)", (id) => {
  const map = mapOf(id)
  const { ways } = arenasOf(map)
  const nights = [["ann"], ["ann", "bob"]].map((players) =>
    nightOf(id, 2 * MINUTE, players),
  )
  const [alone, two] = nights

  it("has a few of them about at any moment, never many, and nobody else", () => {
    for (const [i, night] of nights.entries())
      for (const each of night) {
        const many = huntersIn(each).length
        expect(many).toBeGreaterThanOrEqual(2)
        // Alone, and for two
        expect(many).toBeLessThanOrEqual([5, 7][i])
        expect(Object.keys(each.yard.foes)).toHaveLength(many)
      }
  })

  it("has more of them for two, and more as the night goes on", () => {
    const sum = (night: readonly Street[]) =>
      night.reduce((all, each) => all + huntersIn(each).length, 0)
    expect(sum(two)).toBeGreaterThan(sum(alone))
    const half = alone.length / 2
    expect(sum(alone.slice(half))).toBeGreaterThan(sum(alone.slice(0, half)))
  })

  it("has them come outdoors, where one gets to, and where nobody sees them", () => {
    const squares = new Set(reachableIn(map).map(({ x, y }) => `${x} ${y}`))
    let came = 0
    for (const night of nights)
      for (const [i, { yard }] of night.entries()) {
        if (i === 0) continue
        const { yard: was } = night[i - 1]
        for (const [who, foe] of Object.entries(yard.foes)) {
          if (was.foes[who]) continue
          came += 1
          expect(squares.has(`${foe.x} ${foe.y}`)).toBe(true)
          expect(houseAt(ways, foe)).toBeNull()
          for (const own of Object.values(yard.fighters)) {
            expect(isSeen(ways, own, lookOf(own.stands ?? null, i), foe)).toBe(
              false,
            )
            expect(farBetween(own, foe)).toBeGreaterThanOrEqual(FEEL.near)
          }
        }
      }
    expect(came).toBeGreaterThan(2)
  })

  it("has none near the inn's door as one comes out, and none who knows of one", () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const begun = street(["ann", "bob"], map, seed)
      expect(huntersIn(begun).length).toBeGreaterThanOrEqual(FEEL.least)
      for (const [, foe] of huntersIn(begun)) {
        expect(farBetween(foe, map.home.starts[0])).toBeGreaterThan(FEEL.door)
        expect(isUnaware(foe)).toBe(true)
      }
    }
  })

  it("has both kinds come, others on each night", () => {
    const begun = [1, 2, 3, 4].map((seed) => street(["ann"], map, seed))
    const all = begun.map((each) =>
      huntersIn(each).map(([, { kind, x, y }]) => `${kind} ${x} ${y}`),
    )
    expect(new Set(all.map(String)).size).toBe(begun.length)
    expect(new Set(all.flat().map((each) => each.split(" ")[0])).size).toBe(2)
  })

  it("takes away who is left far behind, and has others come nearer by", () => {
    for (const { yard } of alone.slice(1))
      for (const foe of Object.values(yard.foes))
        expect(farBetween(foe, yard.fighters.ann)).toBeLessThan(
          FEEL.left + 10 * TILE,
        )
  })

  it("can be sent to another window", () => {
    expect(isNight(JSON.parse(JSON.stringify(alone.at(-1)!.night)))).toBe(true)
  })
})

describe("those who hunt", () => {
  it("find somebody who only stands before the inn", () => {
    const map = mapOf()
    const found = [1, 2, 3].map((seed) => {
      let now = street(["ann"], map, seed)
      for (let step = 0; step < 1.5 * MINUTE; step += 1) {
        ;[now] = played(now, 1, {}, { map, first: step })
        if (now.yard.fighters.ann.hurt !== undefined) return step
      }
      return Infinity
    })
    expect(Math.max(...found)).toBeLessThan(Infinity)
    // Nobody is upon one right away.
    expect(Math.min(...found)).toBeGreaterThan(20 * 3)
  })

  it("are replaced some seconds after they were shot", () => {
    const map = mapOf()
    const begun = street(["ann"], map)
    const [id] = Object.keys(begun.yard.foes)
    const { [id]: _, ...foes } = begun.yard.foes
    void _
    const less = { ...begun, yard: { ...begun.yard, foes } }
    const all = [less]
    for (let step = 0; step < FEEL.every + 20; step += 1)
      all.push(
        played(spared(all.at(-1)!, step), 1, {}, { map, first: step })[0],
      )
    const many = Object.keys(begun.yard.foes).length
    const back = all.findIndex((each) => huntersIn(each).length === many)
    expect(back).toBeGreaterThan(20)
    expect(all.at(-1)!.yard.foes).not.toHaveProperty(id)
  })

  it("don't come to a town with nobody in it, nor to a night of before", () => {
    const [, last] = played(street(), 200)
    expect(last.yard.foes).toEqual({})
    const map = mapOf()
    const begun = street(["ann"], map)
    const { hunters: _, ...night } = begun.night
    void _
    const old = { yard: { ...begun.yard, foes: {} }, night }
    expect(isNight(night)).toBe(true)
    expect(played(old, 200, {}, { map }).at(-1)!.yard.foes).toEqual({})
    expect(FIELD.dens).toEqual([])
  })
})
