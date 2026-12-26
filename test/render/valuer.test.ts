import { afterAll, describe, expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Valuer } from "@/src/sim/state"
import { VALUER, VALUER_LINES } from "@/src/sim/valuer"
import { valuersDay } from "../sim/valuersDay"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const scene = createInnScene(world)
afterAll(() => scene.dispose())

const state = valuersDay()
const [GOOD] = GOODS
const withHim = (here: Partial<Valuer["here"]> = {}): GameState => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place: world.desk })),
  valuer: {
    ...state.valuer!,
    here: { place: world.desk, stop: 0, began: 0, ...here },
  },
})
const shown = (now: GameState) => {
  scene.show(still(now), "ann")
  return shownIn(scene.scene)
}

describe("the valuer and what he is after", () => {
  it("are seen in the lobby, and he only while he is there", () => {
    const seen = shown(withHim())
    expect(seen).toContain(VALUER)
    expect(seen).toContain(GOOD.id)
    expect(shown({ ...withHim(), valuer: state.valuer })).not.toContain(VALUER)
  })

  it("has a good thing be seen as it is carried", () => {
    const now = withHim()
    const at = { kind: "carried", by: "ann" } as const
    expect(shown({ ...now, bags: { [GOOD.id]: at } })).toContain(GOOD.id)
  })

  it("has him talk while he says something, and else look at a good thing's place", () => {
    const who = { kind: "valuer", id: VALUER } as const
    const looks = deedOf(world, withHim({ looks: 5 }), who, CONFIG)
    expect(looks).toMatchObject({ pose: "stand", towards: world.goods![0] })
    const says = { line: VALUER_LINES.follows, since: state.step }
    expect(deedOf(world, withHim({ says }), who, CONFIG).pose).toBe("talk")
  })
})
