import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { flickerAt } from "@/src/render/powerCut"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Seance } from "@/src/sim/state"
import { shownIn } from "../shared/render/looking"

const SECOND = CONFIG.stepsPerSecond
const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const { hallwayEntrance: SPOT } = innWorld.guestRooms["room-1"]

const withTeeth = (by?: string, step = 100): GameState => ({
  ...{ ...game, step, players: [{ id: "ann", place: SPOT }] },
  seance: {
    ...{ random: 1, since: 0, until: 9999, next: 9999, circle: [] },
    teeth: { at: SPOT, ...(by && { by }) },
  },
})
const show = (state: GameState) => {
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const jaw = (name: "upper" | "lower"): Object3D =>
  inn.scene.getObjectByName(`${name} teeth`)!
const bottomOf = (each: Object3D) => new Box3().setFromObject(each).min.y

describe("the teeth of a séance", () => {
  it("are only there while one is held", () => {
    expect(show(game)).not.toContain("upper teeth")
    const shown = show(withTeeth())
    expect(shown).toContain("upper teeth")
    expect(shown).toContain("lower teeth")
  })

  it("chatter on the floor where they are", () => {
    const { x, z } = toSpace(SPOT)
    const gaps = Array.from({ length: SECOND }, (_, i) => {
      show(withTeeth(undefined, 100 + i))
      expect(Math.hypot(jaw("upper").position.x - x)).toBeLessThan(0.1)
      expect(Math.hypot(jaw("upper").position.z - z)).toBeLessThan(0.1)
      return bottomOf(jaw("upper")) - bottomOf(jaw("lower"))
    })
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.02)
  })

  it("are in the hand of who has taken them", () => {
    show(withTeeth())
    const onFloor = bottomOf(jaw("lower"))
    show(withTeeth("ann"))
    expect(bottomOf(jaw("lower"))).toBeGreaterThan(onFloor + 0.3)
  })
})

describe("the lights while the fuses are loose", () => {
  const seance = withTeeth().seance!
  const levels = (change: Partial<Seance>, isCalm: boolean) =>
    Array.from({ length: 10 * SECOND }, (_, i) =>
      flickerAt({ ...seance, ...change }, 100 + i, isCalm),
    )
  const loose = { loose: { since: 100, work: 0 } }

  it("flicker, but only then", () => {
    expect(new Set(levels({}, false))).toEqual(new Set([1]))
    expect(flickerAt(undefined, 100, false)).toBe(1)
    const all = levels(loose, false)
    expect(Math.min(...all)).toBeLessThan(0.4)
    expect(Math.max(...all.slice(SECOND))).toBeGreaterThan(0.9)
  })

  it("change no more than three times in a second, and never for who minds it", () => {
    const all = levels(loose, false)
    const turns = all.flatMap((level, i) => {
      if (i < 2) return []
      const [one, two] = [all[i - 1] - all[i - 2], level - all[i - 1]]
      return one * two < 0 ? [i] : []
    })
    for (const turn of turns)
      expect(
        turns.filter((each) => each >= turn && each < turn + SECOND).length,
      ).toBeLessThanOrEqual(3)
    const calm = levels(loose, true).slice(2 * SECOND)
    expect(new Set(calm).size).toBe(1)
    expect(calm[0]).toBeLessThan(0.8)
  })
})

describe("who sits in the circle", () => {
  const [seat] = innWorld.seats
  const guest = {
    ...game.guests.find(({ wasHere }) => wasHere)!,
    ...({ plan: "sit", doing: "sitting" } as const),
    ...{ seat: seat.id, place: seat.down },
  }
  /** Whether they have their phone out at any time in a minute. */
  const readsIn = (change: Partial<GameState>) => {
    const beside = { ...game, players: [{ id: "ann", place: seat.beside }] }
    return Array.from({ length: 60 * 4 }, (_, i) =>
      show({ ...beside, guests: [guest], ...change, step: 100 + i * 5 }),
    ).some((shown) => shown.includes(`${guest.id}: phone`))
  }

  it("leaves their phone alone", () => {
    expect(readsIn({})).toBe(true)
    show(game)
    const circle = [{ guest: guest.id, seat: seat.id }]
    expect(readsIn({ seance: { ...withTeeth().seance!, circle } })).toBe(false)
  })
})
