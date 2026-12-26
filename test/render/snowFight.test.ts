import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { bringSnow } from "@/src/sim/snowballs"
import { createGame, type GameState, type Snowball } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const INSIDE = insideFrontDoor(world)!
const game = createGame(world, { seed: 1, players: ["ann"] })
const begun = bringSnow(world, { ...game, step: 100, guests: [] }, CONFIG)
const { fighters } = begun.snowFight!
const ball: Snowball = {
  ...{ by: fighters[0].id, from: INSIDE, to: world.desk },
  ...{ since: 90, lands: 110 },
}
const withBalls = (...balls: readonly Snowball[]): GameState => ({
  ...{ ...begun, mud: [] },
  players: [{ id: "ann", place: world.desk }],
  snowFight: {
    ...begun.snowFight!,
    fighters: fighters.map((each) => ({ ...each, place: INSIDE })),
    balls,
  },
})
const show = (state: GameState) => inn.show(still(state), "ann")
const namesOf = () => shownIn(inn.scene)

describe("a snowball fight as it is drawn", () => {
  it("has everybody in it, until they are gone", () => {
    show(withBalls())
    for (const { id } of fighters) expect(namesOf()).toContain(id)
    const { snowFight: _, ...over } = withBalls()
    void _
    show(over)
    for (const { id } of fighters) expect(namesOf()).not.toContain(id)
  })

  it("has each ball in the air, over the floor, and none once it has landed", () => {
    show(withBalls(ball, { ...ball, by: fighters[1].id, to: INSIDE }))
    expect(namesOf().filter((name) => name === "snowball")).toHaveLength(2)
    inn.scene.traverseVisible((each) => {
      if (each.name !== "snowball") return
      expect(each.getWorldPosition(new Vector3()).y).toBeGreaterThan(0.3)
    })
    show(withBalls())
    expect(namesOf()).not.toContain("snowball")
  })

  it("has a ball fly across, from who throws to where it lands", () => {
    show(withBalls(ball))
    const { x, z } = inn.scene.getObjectByName("snowball")!.position
    const [from, to] = [ball.from, ball.to].map((end) => toSpace(end))
    // Half of its time is over.
    expect(x).toBeCloseTo((from.x + to.x) / 2)
    expect(z).toBeCloseTo((from.z + to.z) / 2)
  })

  it("has who throws wave an arm at whom they throw at", () => {
    const who = { kind: "fighter", id: fighters[0].id } as const
    const throws = { ...ball, since: begun.step }
    expect(deedOf(world, withBalls(throws), who, CONFIG)).toMatchObject({
      ...{ pose: "scold", towards: ball.to },
    })
    expect(deedOf(world, withBalls(), who, CONFIG).pose).toBe("stand")
  })

  it("has slush look other than mud", () => {
    const { x, y } = INSIDE
    const patch = { ...CONFIG.mudPatch, x, y, work: 0 }
    show({ ...withBalls(), mud: [{ ...patch, id: "mud-1-gus" }] })
    expect(namesOf()).toContain("mud")
    expect(namesOf()).not.toContain("slush")
    show({ ...withBalls(), mud: [{ ...patch, id: "mud-1-neighbor-1-slush" }] })
    expect(namesOf()).toContain("slush")
    expect(namesOf()).not.toContain("mud")
  })
})
