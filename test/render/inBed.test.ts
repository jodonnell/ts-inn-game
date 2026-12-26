import { describe, expect, it } from "vitest"
import { Euler, Vector3 } from "three"
import { bedsIn, inBedAt, sleeperOf } from "@/src/render/inBed"
import { headOf, type Lying } from "@/src/render/lying"
import { BODY, SIDES, standing } from "@/src/shared/render/stance"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { SCENE_PARTS, type ScenePart } from "@/src/sim/scene"
import { createGame, type GameState } from "@/src/sim/state"

const { stepsPerSecond, unitsPerTile, scene } = CONFIG
const beds = bedsIn(innWorld)
const [bed, daybed] = beds

/** The step that so many seconds into a part of the scene is in. */
const stepOf = (part: ScenePart, seconds = 0) =>
  SCENE_PARTS.slice(0, SCENE_PARTS.indexOf(part)).reduce(
    (sum, each) => sum + scene.steps[each],
    0,
  ) +
  seconds * stepsPerSecond
const LENGTH = stepOf("getUp") + scene.steps.getUp

const start = createGame(innWorld, {
  ...{ seed: 1, players: ["ann", "bob", "cat"], scene: true },
})
/** At any moment, also between two steps. */
const at = (step: number, which = bed, playFrom: number | null = null) =>
  inBedAt(
    which,
    { ...start, step: Math.floor(step), playFrom },
    step % 1,
    false,
  )
const lyingAt = (...args: Parameters<typeof at>) => at(...args)!.lying
const faceAt = (...args: Parameters<typeof at>) => lyingAt(...args).stance.face

const numbersOf = (part: object): number[] =>
  Object.values(part).flatMap((each: number | object) =>
    typeof each === "number" ? [each] : numbersOf(each),
  )
const apart = (one: object, other: object) => {
  const others = numbersOf(other)
  return Math.max(
    ...numbersOf(one).map((each, i) => Math.abs(each - others[i])),
  )
}

describe("who is in bed", () => {
  const namesIn = (state: GameState) =>
    beds.map((each) => sleeperOf(each, state)?.id)

  it("is the manager, and a second player on the daybed", () => {
    expect(beds.map(({ kind }) => kind)).toEqual(["bed", "daybed"])
    expect(namesIn(start)).toEqual(["ann", "bob"])
    expect(namesIn({ ...start, players: start.players.slice(0, 1) })).toEqual([
      "ann",
      undefined,
    ])
  })

  it("is nobody in play, or in a game that starts there", () => {
    for (const each of beds) {
      expect(at(0, each, 0)).toBeNull()
      expect(at(LENGTH, each, LENGTH)).toBeNull()
      expect(at(LENGTH + 900, each, LENGTH)).toBeNull()
    }
  })

  it("is nobody who has walked off, however soon", () => {
    const players = start.players.map((each) => ({
      ...each,
      place: { ...each.place, x: each.place.x + 600 },
    }))
    const state = { ...start, players, step: 202, playFrom: 200 }
    expect(inBedAt(bed, state, 0, false)).toBeNull()
  })
})

describe.each(beds.map((each) => [each.kind, each] as const))(
  "someone in the %s",
  (_, each) => {
    it("lies on their back with the head to the north", () => {
      for (const step of [0, stepOf("dark"), stepOf("lightning")]) {
        const { tip, turn } = lyingAt(step, each)
        expect(tip).toBeCloseTo(-Math.PI / 2)
        expect(turn).toBe(0)
      }
      const head = headOf(lyingAt(stepOf("dark"), each))
      expect(head.x - each.area.x).toBeGreaterThan(0.45)
      expect(head.x - each.area.x).toBeLessThan(0.7)
      expect(head.z - each.area.z).toBeLessThan(0.6)
      expect(head.y).toBeGreaterThan(0.75)
    })

    it("breathes slowly, but not with reduced motion", () => {
      const leans = (isCalm: boolean) => {
        const all = Array.from({ length: 30 }, (_, i) => {
          const state = { ...start, step: stepOf("dark") + i }
          return inBedAt(each, state, 0, isCalm)!.lying.stance.body.lean
        })
        return Math.max(...all) - Math.min(...all)
      }
      expect(leans(false)).toBeGreaterThan(0.004)
      expect(leans(true)).toBe(0)
    })

    it("sleeps until the first lightning, and starts at its thunder", () => {
      for (const step of [0, stepOf("dark"), stepOf("lightning")]) {
        expect(faceAt(step, each).eyes).toBe(0)
      }
      // While the flash still lights the room
      expect(faceAt(stepOf("lightning", 0.35), each).eyes).toBeGreaterThan(0.6)
      const thunder = stepOf("secondThunder")
      expect(faceAt(thunder + 4, each).eyes).toBeGreaterThan(1)
      expect(faceAt(thunder + 25, each).eyes).toBeLessThan(1)
    })

    it("moves without a jump, and ends as they stand when play begins", () => {
      const frame = stepsPerSecond / 60
      let before = lyingAt(0, each)
      const speeds = { hip: 0, head: 0 }
      for (let step = frame; step < LENGTH; step += frame) {
        const now = lyingAt(step, each)
        expect(apart(now.stance, before.stance)).toBeLessThan(0.16)
        expect(apart(now, before)).toBeLessThan(0.16)
        const moved = (of: (lying: Lying) => Lying["hip"]) => {
          const [one, other] = [of(before), of(now)]
          return (
            60 * Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z)
          )
        }
        speeds.hip = Math.max(
          speeds.hip,
          moved(({ hip }) => hip),
        )
        speeds.head = Math.max(speeds.head, moved(headOf))
        before = now
      }
      // No faster than people walk, or nearly
      expect(speeds.hip).toBeLessThan(3)
      expect(speeds.head).toBeLessThan(4)

      const { place } = sleeperOf(each, start)!
      const last = lyingAt(LENGTH - 0.001, each)
      expect(last.hip.x).toBeCloseTo(place.x / unitsPerTile, 2)
      expect(last.hip.z).toBeCloseTo(place.y / unitsPerTile, 2)
      expect(last.hip.y).toBeCloseTo(BODY.hip.y, 2)
      expect(last.turn).toBeCloseTo(0, 2)
      expect(last.tip).toBeCloseTo(0, 2)
      expect(apart(last.stance, standing())).toBeLessThan(0.01)
    })

    it("gets up from wherever they are when the scene is cut", () => {
      const cuts = [
        ...(["bell", "dark", "lightning", "shout", "texts"] as const).map(
          (part) => stepOf(part, 0.4),
        ),
        ...[4, 10, 16, 22, 28].map((steps) => stepOf("getUp") + steps),
      ]
      for (const cut of cuts) {
        const state = { ...start, step: cut }
        const before = inBedAt(each, state, 0, false)!
        const skipped = { ...state, playFrom: cut }
        const now = inBedAt(each, skipped, 0, false)!
        expect(apart(now, before)).toBeLessThan(0.001)
        const last = inBedAt(each, { ...skipped, step: cut + 6 }, 0.6, false)!
        expect(apart(last.lying.stance, standing())).toBeLessThan(0.03)
        expect(
          inBedAt(each, { ...skipped, step: cut + 7 }, 0, false),
        ).toBeNull()
      }
    })

    it("has their feet stay where they stand, and never in the floor", () => {
      for (let step = stepOf("getUp"); step < LENGTH; step += 0.25) {
        const { hip, tip, stance } = lyingAt(step, each)
        if (Math.abs(tip) > 0.01) continue
        const sole = hip.y - BODY.hip.y - stance.body.rise
        for (const side of SIDES) {
          expect(sole + stance.legs[side].up).toBeGreaterThan(-0.005)
        }
      }
    })
  },
)

describe("the shout", () => {
  const openest = (which: typeof bed, part: ScenePart) =>
    Math.max(
      ...Array.from(
        { length: 20 },
        (_, i) => faceAt(stepOf(part) + i, which).open,
      ),
    )

  it("comes from the manager alone, with the head up off the pillow", () => {
    expect(openest(bed, "shout")).toBeGreaterThan(0.7)
    expect(openest(daybed, "shout")).toBeLessThan(0.3)
    const height = (step: number) => headOf(lyingAt(step)).y
    expect(height(stepOf("shout", 0.5))).toBeGreaterThan(
      height(stepOf("dark")) + 0.1,
    )
    expect(faceAt(stepOf("shout", 1.4)).open).toBeLessThan(0.2)
  })
})

describe("the manager, when the texts come", () => {
  it("is up in bed, with the eyes on the nightstand", () => {
    const lying = lyingAt(stepOf("texts", 2))
    const { hip, turn, tip, stance } = lying
    expect(hip.x).toBeLessThan(bed.area.x + 0.6)
    const head = headOf(lying)
    expect(head.y).toBeGreaterThan(1.2)
    const look = new Vector3(0, 0, 1)
      .applyEuler(
        new Euler(stance.head.nod, stance.head.turn, stance.head.tilt, "YXZ"),
      )
      .applyEuler(new Euler(stance.body.lean, stance.body.twist, 0, "YXZ"))
      .applyEuler(new Euler(tip, turn, 0, "YXZ"))
    const { x, y } = innWorld.rooms[bed.room]
    const phone = new Vector3(2.5, 0.6, 4.4)
      .add(new Vector3(x / unitsPerTile, 0, y / unitsPerTile))
      .sub(head)
    expect(look.angleTo(phone)).toBeLessThan(0.6)
  })
})
