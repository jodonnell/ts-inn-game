import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { RING } from "@/src/render/deskPhone"
import { TOPS } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import { isInSight, shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const phone = innWorld.phone!
const middle = middleOf(phone)
const at = { x: middle.x, y: phone.y - CONFIG.playerHalfSize - 1 }
const [caller] = createGame(innWorld, {
  seed: 1,
  players: ["ann"],
}).guests.filter(({ wasHere }) => wasHere)
const game: GameState = {
  ...createGame(innWorld, { seed: 1, players: ["ann"] }),
  ...{ step: 100, players: [{ id: "ann", place: at }] },
}
const ringing = {
  ...game,
  phone: { ...game.phone, rings: { by: caller.id, since: game.step } },
}
const talk = { guest: caller.id, line: "asksForTowel", since: 100 } as const
const answered = { ...game, players: [{ ...game.players[0], talk }] }

/** A guest at the desk with the handset, as the night porter is: see porter.ts. */
const front = { x: middle.x, y: innWorld.counter!.front.y + 6400 / 4 }
const onCall = { by: caller.id, what: "towel", since: 100 } as const
const porter: GameState = {
  ...game,
  players: [{ id: "ann", place: innWorld.rooms.lobby.markers["front-door"] }],
  guests: game.guests.map(({ doing: _, ...guest }) => {
    void _
    return guest.id === caller.id
      ? { ...guest, named: "edgar", plan: "onPhone", place: front, onCall }
      : guest
  }),
}

const show = (state: GameState, seconds = 0, isCalm = false) => {
  const step = state.step + Math.floor(seconds * CONFIG.stepsPerSecond)
  const alpha = (seconds * CONFIG.stepsPerSecond) % 1
  const current = { ...state, step }
  inn.show({ previous: current, current, alpha }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
}
const named = (name: string): Object3D => inn.scene.getObjectByName(name)!
const boxOf = (name: string) => new Box3().setFromObject(named(name))
const lookOf = () => [
  ...named("desk phone").matrixWorld.elements,
  ...named("handset").matrixWorld.elements,
]
const seconds = Array.from({ length: 40 }, (_, i) => (i * RING.every) / 40)

describe("the phone at the front desk", () => {
  it("stands on the desk, within its place, and in sight", () => {
    show(game)
    expect(shownIn(inn.scene)).toEqual(
      expect.arrayContaining(["desk phone", "handset"]),
    )
    const box = boxOf("desk phone").union(boxOf("handset"))
    const from = toSpace(phone)
    const to = toSpace({ x: phone.x + phone.width, y: phone.y + phone.height })
    expect(box.min.x).toBeGreaterThan(from.x - 0.01)
    expect(box.max.x).toBeLessThan(to.x + 0.01)
    expect(box.min.z).toBeGreaterThan(from.z - 0.01)
    expect(box.max.z).toBeLessThan(to.z + 0.01)
    expect(box.min.y).toBeCloseTo(TOPS.desk, 2)
    expect(isInSight(inn.scene, toSpace(middle, box.max.y + 0.01))).toBe(true)
  })

  it("shakes a little with each ring, and is still in between", () => {
    show(game)
    const still = lookOf()
    for (const each of seconds) {
      show(ringing, each)
      const far = Math.max(
        ...lookOf().map((value, i) => Math.abs(value - still[i])),
      )
      expect(far).toBeLessThan(0.1)
      const isRinging = RING.bursts.some(
        ([from, to]) => each > from + 0.05 && each < to - 0.05,
      )
      const isSilent = RING.bursts.every(
        ([from, to]) => each < from || each > to,
      )
      if (isSilent) expect(far).toBe(0)
      if (isRinging) expect(far).toBeGreaterThan(0.0005)
    }
  })

  it("stays still while it is quiet, and with reduced motion", () => {
    show(game)
    const still = lookOf()
    for (const each of seconds) {
      show(game, each)
      expect(lookOf()).toEqual(still)
      show(ringing, each, true)
      expect(lookOf()).toEqual(still)
    }
  })

  it("has its handset at the head of who answers it, until they hang up", () => {
    show(game)
    const [body, onIt] = [boxOf("desk phone"), boxOf("handset")]
    for (const isCalm of [false, true]) {
      show(answered)
      show(answered, 2, isCalm)
      expect(boxOf("desk phone")).toEqual(body)
      const { x, z } = boxOf("handset").getCenter(named("ann").position.clone())
      const { position } = named("ann")
      expect(Math.hypot(x - position.x, z - position.z)).toBeLessThan(0.5)
      expect(boxOf("handset").min.y).toBeGreaterThan(TOPS.desk - 0.1)
      show(game)
      expect(boxOf("handset")).toEqual(onIt)
    }
  })

  it("has it at the head of a guest who takes the call", () => {
    show(porter)
    show(porter, 2)
    const { position } = named(caller.id)
    const { x, z } = boxOf("handset").getCenter(position.clone())
    expect(Math.hypot(x - position.x, z - position.z)).toBeLessThan(0.5)
    expect(boxOf("handset").min.y).toBeGreaterThan(TOPS.desk - 0.1)
  })
})
