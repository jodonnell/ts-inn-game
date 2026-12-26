import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { deedOf } from "@/src/render/doing"
import { doorCardOf } from "@/src/render/doorCards"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { asksAt, showerSpotOf } from "@/src/sim/hotWater"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const game = createGame(world, { seed: 1, players: ["ann"] })
const ROOM = "room-2"
const { bathroom } = world.guestRooms[ROOM]
const [sleeper] = game.guests.filter(({ room }) => room === ROOM)

/** The state with one guest up, doing this about their shower, and a player beside them. */
const having = (
  plan: Guest["plan"],
  change: Partial<Guest> = {},
): GameState => {
  const place =
    plan === "showers"
      ? showerSpotOf(world, ROOM, CONFIG)!
      : asksAt(world, ROOM, CONFIG)
  const { doing: _, abed: __, ...up } = sleeper
  void [_, __]
  const guest = { ...up, plan, place, shower: { on: 0, since: 0 }, ...change }
  return { ...game, guests: [guest], players: [{ id: "ann", place }] }
}
const show = (state: GameState) => {
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const CURTAIN = `${bathroom}: shower curtain`
const STEAM = `${bathroom}: steam`
const TOWEL = `${sleeper.id}: towel`

describe("somebody in the shower", () => {
  it("is behind a drawn curtain, in steam, and not to be seen", () => {
    const shown = show(having("showers"))
    expect(shown).toContain(CURTAIN)
    expect(shown).toContain(STEAM)
    expect(shown).not.toContain(sleeper.id)
    const curtain = inn.scene.getObjectByName(CURTAIN) as Object3D
    const box = new Box3().setFromObject(curtain)
    const { z } = toSpace(showerSpotOf(world, ROOM, CONFIG)!)
    expect(box.min.z).toBeLessThan(z)
    expect(box.max.z).toBeGreaterThan(z)
  })

  it("has it drawn aside, without steam, at all other times", () => {
    const { place } = having("showers").guests[0]
    const shown = show({ ...having("asks"), players: [{ id: "ann", place }] })
    expect(shown).not.toContain(CURTAIN)
    expect(shown).not.toContain(STEAM)
  })

  it("has a card on their door for it, by which players count them", () => {
    expect(doorCardOf(world, having("showers"), ROOM)).toBe("in the shower")
    expect(doorCardOf(world, having("asks"), ROOM)).not.toBe("in the shower")
  })
})

describe("who has come out of a cold shower", () => {
  const shower = { on: 0, since: 0, inTowel: true } as const
  it("has a towel around them, and only they do", () => {
    expect(show(having("gripes", { shower }))).toContain(TOWEL)
    expect(show(having("asks"))).not.toContain(TOWEL)
  })

  it("scolds as they shout about it, and shivers after that", () => {
    const poseOf = (guest: Partial<Guest>) => {
      const state = having("gripes", { shower, ...guest })
      return deedOf(world, state, { kind: "guest", id: sleeper.id }, CONFIG)
        .pose
    }
    const says = { line: "isIceCold", since: game.step } as const
    expect(poseOf({ says })).toBe("scold")
    expect(poseOf({})).toBe("shiver")
  })
})
