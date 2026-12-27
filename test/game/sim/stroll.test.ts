import { PLACES } from "@/src/outside/town/sim/map/places"
import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/game/sim/tick"
import type { WholeState } from "@/src/game/sim/state"
import { strollInTown } from "@/src/game/sim/tryOut"
import { arenaIn } from "@/src/outside/town/sim/arenaOf"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { MINUTES_PER_SECOND } from "@/src/outside/town/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { doing } from "../../outside/combat/sim/yard/play"

const TILE = 3200
const begin = (more: { isQuiet?: boolean; players?: string[] } = {}) =>
  strollInTown(innWorld, { seed: 5, players: ["ann"], map: "old", ...more })
const withYard = (game: WholeState, more: Partial<Yard>): WholeState => ({
  ...game,
  yard: { ...game.yard!, ...more },
})
const withAnn = (game: WholeState, more: Partial<Fighter>) => {
  const { fighters } = game.yard!
  return withYard(game, { fighters: { ann: { ...fighters.ann, ...more } } })
}
const after = (
  game: WholeState,
  steps: number,
  input: ReturnType<typeof doing> = doing(),
) => {
  let now = game
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, { ann: input })
  return now
}

describe("a stroll in the town", () => {
  it("begins at the inn's door, with guests about, or nobody at all", () => {
    const { yard } = begin({ players: ["ann", "bob"] })
    const { starts } = arenaIn(yard!)
    expect(Object.values(yard!.fighters)).toMatchObject([starts[0], starts[1]])
    expect(Object.keys(yard!.foes).length).toBeGreaterThan(20)
    expect(begin({ isQuiet: true }).yard!.foes).toEqual({})
  })

  it("goes on with nobody near, and is never won", () => {
    const last = after(begin({ isQuiet: true }), 50, doing({ way: 2048 }))
    expect(last.yard!.phase.kind).toBe("fight")
    expect(last.yard!.fighters.ann.x).toBeLessThan(begin().yard!.fighters.ann.x)
  })

  it("leaves those alone who are far off, and has those come who see one", () => {
    const game = begin()
    const [id, foe] = Object.entries(game.yard!.foes).find(([id]) =>
      id.startsWith("longStreet"),
    )!
    const near = withAnn(game, { x: foe.x, y: foe.y - 7 * TILE })
    const later = after(near, 30).yard!.foes
    expect(later[id]).not.toEqual(foe)
    const others = Object.entries(game.yard!.foes).filter(
      ([, each]) => farBetween(each, foe) > 25 * TILE,
    )
    expect(others.length).toBeGreaterThan(10)
    for (const [id, each] of others) expect(later[id]).toBe(each)
  })

  it("lets one shoot who hasn't seen anybody yet, and then they have", () => {
    const game = begin()
    const [id, foe] = Object.entries(game.yard!.foes).find(([id]) =>
      id.startsWith("longStreet"),
    )!
    const away = withAnn(game, { x: foe.x, y: foe.y - 11 * TILE })
    expect(after(away, 20).yard!.foes[id]).toEqual(foe)
    const shot = after(away, 30, doing({ aim: 1024, shoots: true }))
    expect(shot.yard!.foes[id]).not.toEqual(foe)
  })

  it("begins anew at the door once everybody is down and presses something", () => {
    const { yard } = begin()
    const down = { since: 0, helped: 0 }
    const lost = after(withAnn(begin(), { hearts: 0, down }), 30)
    expect(lost.yard!.phase.kind).toBe("lost")
    const again = after(lost, 1, doing({ starts: true })).yard!
    expect(again.phase.kind).toBe("fight")
    expect(again.stroll).toEqual(yard!.stroll)
    expect(again.fighters.ann).toMatchObject({ hearts: YARD.fighter.hearts })
    expect(again.fighters.ann.x).toBe(yard!.fighters.ann.x)
  })

  it("heals who is back at the inn, and nobody elsewhere", () => {
    const hurt = withAnn(begin({ isQuiet: true }), { hearts: 2 })
    expect(after(hurt, 130).yard!.fighters.ann.hearts).toBeGreaterThan(2)
    const { at } = PLACES.find(({ id }) => id === "highway")!
    const away = withAnn(hurt, { x: at.x * TILE, y: at.y * TILE })
    expect(after(away, 130).yard!.fighters.ann.hearts).toBe(2)
  })

  it("is let in from a friend's window, unless it is no such night", () => {
    const game = after(begin(), 5)
    const sent = JSON.parse(JSON.stringify(game)) as unknown
    expect(sent).toStrictEqual(game)
    expect(stateOf(sent, innWorld)).not.toBeNull()
    const wrong = withYard(game, { stroll: { night: 99 } })
    expect(stateOf(wrong, innWorld)).toBeNull()
  })

  it("is in the town that is played unless the old one is asked for, also begun anew", () => {
    const now = strollInTown(innWorld, { seed: 5, players: ["ann"] })
    expect(now.yard!.map).toBeUndefined()
    expect(arenaIn(now.yard!)).not.toBe(arenaIn(begin().yard!))
    expect(Object.keys(now.yard!.foes).length).toBeGreaterThan(10)
    const down = { since: 0, helped: 0 }
    const lost = after(withAnn(begin(), { hearts: 0, down }), 30)
    const again = after(lost, 1, doing({ starts: true })).yard!
    expect(again.map).toBe("old")
  })

  it("begins at the hour that is asked for, and there again once everybody was down", () => {
    const options = { seed: 5, players: ["ann"], hour: 10.5 }
    const game = strollInTown(innWorld, options)
    expect(game.yard!.stroll!.minute).toBe(10.5 * 60)
    const down = { since: 0, helped: 0 }
    const lost = after(withAnn(game, { hearts: 0, down }), 30)
    const again = after(lost, 1, doing({ starts: true })).yard!
    expect(again.stroll).toEqual(game.yard!.stroll)
    expect(begin().yard!.stroll).not.toHaveProperty("minute")
  })

  it("goes on as quickly as the day does at the inn", () => {
    const { stepsPerSecond } = CONFIG
    expect(MINUTES_PER_SECOND * CONFIG.stepsPerDay).toBeCloseTo(
      MINUTES_PER_DAY * stepsPerSecond,
    )
  })

  it("is let in from a friend's window at any minute of a day, and at no other", () => {
    const at = (minute: number) =>
      stateOf(withYard(begin(), { stroll: { night: 0, minute } }), innWorld)
    expect(at(0)).not.toBeNull()
    expect(at(24 * 60 - 1)).not.toBeNull()
    for (const minute of [24 * 60, -1, 0.5]) expect(at(minute)).toBeNull()
  })

  it("takes little time for each step, for two and in the thick of it", () => {
    let game = begin()
    game = withAnn(game, { x: 27 * TILE, y: 21.5 * TILE, hurt: 1e6 })
    after(game, 60, doing({ shoots: true, way: 0 }))
    const from = performance.now()
    after(game, 200, doing({ shoots: true, way: 0 }))
    // It is some 0.1 ms. This is only for what is a hundred times as slow.
    expect((performance.now() - from) / 200).toBeLessThan(5)
  })
})
