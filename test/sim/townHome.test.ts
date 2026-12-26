import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway, isTouching } from "@/src/sim/doors"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { isInStreet, roomAt } from "@/src/sim/world"
import { closes, opens } from "./barNight"
import { at, DAY, HOUR } from "./saturday"
import {
  emptyEvening,
  last,
  minuteOf,
  only,
  SATURDAY,
  playUntil,
  sitting,
  townIn,
  townRules,
} from "./townNight"

/* How people from the town leave the bar, and go home. */

const one = townRules({ come: only(1) })
const sits = last(
  playUntil(emptyEvening(), (state) => sitting(state).length > 0, one),
)
const isEmpty = (state: GameState) => townIn(state).length === 0

describe("somebody from the town who has sat down", () => {
  it("goes home the way they came if nobody serves them, and is gone", () => {
    const states = playUntil(sits, isEmpty, one)
    expect(isEmpty(last(states))).toBe(true)
    expect(minuteOf(last(states))).toBeLessThan(closes)
    const [who] = townIn(states.at(-2)!)
    expect(who.does).toBe("leaves")
    expect(isInStreet(world, who.place)).toBe(true)
    expect(last(states).bar!.town!.came).toBe(1)
    for (const state of states.filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("goes at once if all players sleep", () => {
    const players = sits.players.map((each) => ({ ...each, inBed: 0 }))
    const [state] = playUntil({ ...sits, players }, () => false, one).slice(1)
    expect(sitting(state)).toEqual([])
    expect(townIn(state)).toHaveLength(1)
  })
})

describe("the evening", () => {
  const start = emptyEvening({ minutes: closes - 3 * HOUR })
  const states = playUntil(start, () => false)

  it("has all of them out of the inn by the time that the bar closes", () => {
    const came = states.filter((state) => sitting(state).length > 0)
    expect(came.length).toBeGreaterThan(0)
    const inside = states
      .filter((state) => minuteOf(state) >= closes)
      .flatMap(townIn)
      .filter(({ place }) => !isInStreet(world, place))
    expect(inside).toEqual([])
    expect(isEmpty(last(states))).toBe(true)
  })

  it("ends without them, even if they can't get out", () => {
    const isIn = ({ place }: { place: { x: number; y: number } }) =>
      roomAt(world, place) === world.bar
    const inside = states.filter((state) => townIn(state).some(isIn))
    const minutes = SATURDAY * DAY + closes + CONFIG.bar.town.goneAfter
    const [, next] = playUntil(at(last(inside), minutes), () => false)
    expect(isEmpty(next)).toBe(true)
  })

  it("has no door shut on them", () => {
    const front = frontDoorOf(world)!
    const ann = { id: "ann", place: world.wayOut! }
    const there = states.find((state) =>
      townIn(state).some(({ place }) => isTouching(front, place, CONFIG)),
    )!
    expect(isInDoorway(front, { ...there, players: [ann] }, CONFIG)).toBe(true)
  })

  it("has nobody come before it opens", () => {
    const early = emptyEvening({ minutes: opens - HOUR })
    const until = (state: GameState) => minuteOf(state) >= opens - 1
    expect(playUntil(early, until).every(isEmpty)).toBe(true)
  })
})
