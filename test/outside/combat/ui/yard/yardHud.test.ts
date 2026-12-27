import { describe, expect, it } from "vitest"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import {
  MOST_SAYING,
  sayingIn,
  yardHudOf,
} from "@/src/outside/combat/ui/yard/hud"
import { LINES } from "@/src/outside/combat/ui/yard/yardWords"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { quietYard, runner, spitter, withFighter } from "../../sim/yard/play"

const { hearts } = YARD.fighter
const inPhase = (kind: Yard["phase"]["kind"], more: Partial<Yard> = {}) => ({
  ...quietYard(["ann", "ben"]),
  ...{ phase: { kind, since: 0 }, ...more },
})

describe("what is shown over a fight", () => {
  it("has the hearts and rounds of who plays here, and the other's hearts", () => {
    const yard = withFighter(
      withFighter(quietYard(["ann", "ben"]), { hearts: 2, rounds: 3 }),
      ...([{ hearts: 5 }, "ben"] as const),
    )
    expect(yardHudOf(yard, 1, "ann")).toMatchObject({
      ...{ hearts: 2, most: hearts, rounds: 3, isLoading: false },
      friend: { hearts: 5, isDown: false },
    })
  })

  it("has nobody else's hearts for one who plays alone, or whose friend has gone", () => {
    expect(yardHudOf(quietYard(), 1, "ann")?.friend).toBeNull()
    const left = withFighter(quietYard(["ann", "ben"]), { away: true }, "ben")
    expect(yardHudOf(left, 1, "ann")?.friend).toBeNull()
  })

  it("tells which wave comes, and that the last one is another", () => {
    const at = (wave: number) =>
      yardHudOf(inPhase("breath", { wave }), 1, "ann")?.coming
    expect(at(1)).toBe(2)
    expect(at(5)).toBe("last")
    expect(yardHudOf(inPhase("fight"), 1, "ann")?.coming).toBeNull()
  })

  it("shows how much the last one takes in a town only once they are near", () => {
    const own = quietYard().fighters.ann
    const at = (tiles: number) => {
      const big = runner(own.x + tiles * 3200, own.y, { kind: "last" })
      const yard: Yard = {
        ...quietYard(),
        ...{ arena: "stroll", stroll: { night: 0 }, foes: { big } },
      }
      return yardHudOf(yard, 1, "ann")?.last
    }
    expect(at(40)).toBeNull()
    expect(at(6)).toBeGreaterThan(0)
  })

  it("asks to start again only once a press does so", () => {
    const at = (now: number) => yardHudOf(inPhase("lost"), now, "ann")
    expect(at(1)).toMatchObject({ over: "lost", canStart: false })
    expect(at(YARD.startsAfter)).toMatchObject({ over: "lost", canStart: true })
    expect(yardHudOf(inPhase("won"), 1, "ann")?.over).toBe("won")
  })

  it("says that one can help who is down beside them", () => {
    const both = quietYard(["ann", "ben"])
    const { x, y } = both.fighters.ann
    const down = { x, y, hearts: 0, down: { since: 0, helped: 0 } }
    const yard = withFighter(both, down, "ben")
    expect(yardHudOf(yard, 1, "ann")).toMatchObject({ canHelp: true })
    expect(yardHudOf(yard, 1, "ben")).toMatchObject({
      ...{ canHelp: false, canGetUp: true },
    })
  })

  it("shows how much the last guest still takes", () => {
    const { left } = YARD.foes.last
    const last = runner(1, 1, { kind: "last", left: left / 2 })
    const yard = { ...quietYard(), foes: { last } }
    expect(yardHudOf(yard, 1, "ann")?.last).toBeCloseTo(0.5)
    expect(yardHudOf(quietYard(), 1, "ann")?.last).toBeNull()
  })
})

describe("what the guests mumble", () => {
  const foes = Object.fromEntries(
    Array.from({ length: 20 }, (_, i) => [
      `0-${i}`,
      (i % 2 === 0 ? runner : spitter)(1, 1),
    ]),
  )
  const yard = { ...quietYard(), foes }
  const all = Array.from({ length: 1200 }, (_, now) => sayingIn(yard, now))

  it("is now this and now that, and never too much at once", () => {
    const lines = new Set(all.flat().map(({ kind, line }) => `${kind} ${line}`))
    expect(lines.size).toBeGreaterThan(6)
    expect(Math.max(...all.map((each) => each.length))).toBe(MOST_SAYING)
  })

  it("stays long enough to be read", () => {
    let since = -1
    const lengths: number[] = []
    const { id } = all.flat()[0]
    all.forEach((saying, now) => {
      const isSaid = saying.some((each) => each.id === id)
      if (isSaid && since < 0) since = now
      if (isSaid || since < 0) return
      lengths.push(now - since)
      since = -1
    })
    // Two seconds
    expect(lengths[0]).toBeGreaterThanOrEqual(40)
  })

  it("is a shout from who is about to run", () => {
    const warns = { ...yard, foes: { a: runner(1, 1, { does: "warns" }) } }
    expect(sayingIn(warns, 0)).toMatchObject([{ id: "a", kind: "shout" }])
  })

  it("has as many lines in each language", () => {
    for (const kind of ["runner", "spitter", "last", "shout"] as const)
      expect(LINES.en[kind]).toHaveLength(LINES.es[kind].length)
  })
})

describe("in the street, which is long", () => {
  const FAR = 40 * 3200
  const street = (more: Partial<Yard> = {}): Yard => ({
    ...{ ...quietYard(), arena: "street" },
    ...more,
  })
  const { x, y } = quietYard().fighters.ann
  const lastAt = (x: number) => ({
    last: { ...runner(1, 1), kind: "last" as const, x, y },
  })

  it("shows how much the last guest takes only once they are near", () => {
    const at = (x: number) =>
      yardHudOf(street({ foes: lastAt(x) }), 1, "ann")?.last
    expect(at(x + FAR)).toBeNull()
    expect(at(x + 3200)).not.toBeNull()
  })

  it("doesn't tell of the last guest before they know of anybody", () => {
    const { last } = lastAt(x + 3200)
    const mind = mindAt({ x, y, wanders: 0 }, 0)
    const seen = (more: Partial<typeof mind>) =>
      yardHudOf(
        street({ foes: { last: { ...last, mind: { ...mind, ...more } } } }),
        ...([1, "ann"] as const),
      )?.last
    expect(seen({})).toBeNull()
    expect(seen({ mood: "chases" })).not.toBeNull()
  })

  it("has only those near say anything", () => {
    const foes = Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [
        `${i}`,
        { ...runner(1, 1), x: x + (i < 8 ? FAR : 3200), y },
      ]),
    )
    const steps = Array.from({ length: 40 }, (_, i) => i * 60)
    const saying = steps.flatMap((now) =>
      sayingIn(street({ foes }), now, "ann"),
    )
    expect(new Set(saying.map(({ id }) => id))).toEqual(new Set(["8"]))
  })

  it("never starts anew by a press", () => {
    const yard = street({ phase: { kind: "lost", since: 0 } })
    expect(yardHudOf(yard, 900, "ann")).toMatchObject({
      ...{ over: "lost", canStart: false },
    })
  })
})
