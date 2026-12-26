import { afterAll, describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Toddler } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const [[HOME, { hallwayEntrance: HALL, guestDestination: IN_ROOM }]] =
  Object.entries(innWorld.guestRooms)
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const NAME = "toddler"
const STEP = CONFIG.toddler.speed

const withToddler = (
  place: Place,
  change: Partial<Toddler> = {},
  step = 100,
): GameState => ({
  ...{ ...game, step, players: [{ id: "ann", place: HALL }] },
  toddler: {
    ...{ place, home: HOME, does: "runs", random: 1, since: 1 },
    ...{ rests: 0, prints: 0, far: 0, ...change },
  },
})
const show = (current: GameState, previous = current, alpha = 0) => {
  inn.show({ previous, current, alpha }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const drawn = () => inn.scene.getObjectByName(NAME)!

describe("the toddler, as they are drawn", () => {
  it("is there only while they are on the run, in a room that can be seen into", () => {
    expect(
      show({ ...game, players: [{ id: "ann", place: HALL }] }),
    ).not.toContain(NAME)
    expect(show(withToddler(HALL))).toContain(NAME)
    expect(show(withToddler(IN_ROOM))).not.toContain(NAME)
  })

  it("goes smoothly from where they were to where they are, facing that way", () => {
    const to = { x: HALL.x + STEP, y: HALL.y }
    show(withToddler(to, {}, 101), withToddler(HALL), 0.5)
    const middle = toSpace({ x: HALL.x + STEP / 2, y: HALL.y }, 0, CONFIG)
    expect(drawn().position.x).toBeCloseTo(middle.x)
    expect(drawn().position.z).toBeCloseTo(middle.z)
  })

  it("is drawn whatever they do", () => {
    for (const change of [
      { does: "giggles", rests: 5 },
      { does: "held", by: "ann" },
      { does: "goesHome", brought: true },
    ] as const)
      expect(show(withToddler(HALL, change))).toContain(NAME)
  })
})
