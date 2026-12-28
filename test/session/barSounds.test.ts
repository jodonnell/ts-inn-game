import { describe, expect, it } from "vitest"
import { createEars, type Loop, type Sound } from "@/src/session/sounds"
import { innWorld as world } from "@/src/sim/rooms"
import type { Bar, GameState } from "@/src/sim/state"
import { evening, waiting } from "../sim/barNight"
import { townIn, waitingFromTown } from "../sim/townNight"

/*
 * What is heard of the bar: its guests, the jukebox, the glasses and what is made there.
 */

const heardOf = (states: readonly GameState[]) => {
  const played: Sound[] = []
  const loops: Partial<Record<Loop, number>> = {}
  const ears = createEars({
    ...{ world, playerId: "ann", hush: () => {} },
    play: (sound) => void played.push(sound),
    loop: (name, loudness) => void (loops[name] = loudness),
  })
  for (const state of states) ears(state)
  return { played, loops }
}
/** Between the record of the evening and that of the night */
const QUIET = 22.5 * 60
const start = evening({ minutes: QUIET })
const withBar = (state: GameState, bar: Partial<Bar>): GameState => ({
  ...state,
  bar: { ...state.bar!, ...bar },
})
const next = (state: GameState): GameState => ({
  ...state,
  step: state.step + 1,
})

describe("the bar", () => {
  it("murmurs louder the more guests there are, and from afar less", () => {
    const full = [0, 1, 2, 3].reduce((state, i) => waiting(state, i), start)
    const { murmur: none } = heardOf([start]).loops
    const { murmur: one } = heardOf([waiting(start)]).loops
    const { murmur: four } = heardOf([full]).loops
    expect(none).toBe(0)
    expect(one).toBeGreaterThan(0)
    expect(four).toBeGreaterThan(one!)
    const players = [{ ...full.players[0], place: world.desk }]
    expect(heardOf([{ ...full, players }]).loops.murmur).toBeLessThan(four!)
  })

  it("murmurs with people from the town too, who pay as well", () => {
    const sits = waitingFromTown()
    expect(heardOf([sits]).loops.murmur).toBeGreaterThan(0)
    const [{ bar }] = townIn(sits)
    const { wants: _, since: __, ...visit } = bar
    void [_, __]
    const paid = waitingFromTown({ bar: { ...visit, had: 1, until: 9000 } })
    expect(heardOf([sits, next(paid)]).played).toContain("register")
    expect(heardOf([paid, next(paid)]).played).not.toContain("register")
  })

  it("has the jukebox play while it is open, there is power, and somebody is in", () => {
    const { tune } = heardOf([start]).loops
    expect(tune).toBeGreaterThan(0)
    const out = { ...start, power: { out: start.step, work: 0 } }
    expect(heardOf([out]).loops.tune).toBe(0)
    expect(heardOf([{ ...start, bar: undefined }]).loops.tune).toBe(0)
    expect(heardOf([evening({ minutes: 12 * 60 })]).loops.tune).toBe(0)
    const away = evening({ minutes: QUIET, players: { ann: world.desk } })
    expect(heardOf([away]).loops.tune).toBe(0)
    const { tune: afar } = heardOf([waiting(away)]).loops
    expect(afar).toBeLessThan(tune!)
  })

  it.each([
    ["beer", "pour"],
    ["whiskey", "pour"],
    ["cocktail", "shaker"],
  ] as const)("is heard while somebody makes a %s", (drink, loop) => {
    const pours = { [drink]: { by: "ann", steps: 3 } }
    const { loops } = heardOf([withBar(start, { pours })])
    expect(loops[loop]).toBeGreaterThan(0)
    expect(heardOf([start]).loops[loop]).toBe(0)
    const done = { [drink]: { by: "ann", steps: 3, over: true as const } }
    expect(heardOf([withBar(start, { pours: done })]).loops[loop]).toBe(0)
  })

  it("has a glass clink as it is put down, taken up or brought to the sink", () => {
    const [seat] = world.barSeats!
    const all = (
      [
        { kind: "carried", by: "ann" },
        { kind: "seat", seat: seat.id },
        { kind: "sink" },
      ] as const
    ).map((at) => withBar(start, { glasses: { "glass-1": { at } } }))
    for (const [i, state] of all.entries()) {
      const then = all[(i + 1) % all.length]
      expect(heardOf([state, next(then)]).played).toEqual(["clink"])
      expect(heardOf([state, next(state)]).played).toEqual([])
    }
  })

  it("rings up what a guest pays", () => {
    const paid = waiting(start, 0, { wants: undefined, had: 1 })
    expect(heardOf([waiting(start), next(paid)]).played).toEqual(["register"])
    // From the lobby one hears nothing of that.
    const players = [{ ...start.players[0], place: world.desk }]
    const far = [waiting(start), next(paid)].map((state) => ({
      ...{ ...state, players },
    }))
    expect(heardOf(far).played).toEqual([])
  })
})
