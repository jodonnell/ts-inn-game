import { expect, it } from "vitest"
import { dropInBarrel } from "@/src/game/session/barrelEars"
import { BARREL } from "@/src/game/sim/barrel"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { dayAt, firstWeather, type Weather } from "@/src/shared/sim/weather"
import { nowOf } from "@/src/game/sim/weather"
import { stepsIn } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { atTime, begun, withAt, withTown } from "../sim/days"

/* What is heard of the rain that falls into the barrel. */

/** On the second day, in the middle of rain so hard, from 0 to 1, with so many portions in it. */
const inn = (strength: number, portions = 0): WholeState => {
  const state = atTime(begun(), 36 * 60)
  const now = nowOf(state)
  const spell = {
    ...({ is: "rain", strength, seed: 1 } as const),
    ...{ from: now - 120, full: now - 60, clearsFrom: now + 240 },
    over: now + 300,
  }
  const weather: Weather =
    strength > 0
      ? firstWeather(5, dayAt(now), [spell])
      : firstWeather(5, dayAt(now), [])
  const { barrel: _, ...projects } = state.projects!
  void _
  const left = portions * BARREL.portion
  const barrel = { since: state.step, left }
  return withTown({ ...state, weather, projects }, { barrel })
}
const at = (state: WholeState, room: string, marker: string) =>
  withAt(state, placeOf(innWorld.rooms, { room, marker }))
const besideIt = (state: WholeState) => at(state, "manager-room", "by-desk")

/** All drops of a few hours. */
const drops = (state: WholeState) => {
  const all = Array.from({ length: stepsIn(180, CONFIG) }, (_, i) =>
    dropInBarrel(
      innWorld,
      ...([
        { ...state, step: state.step + i },
        { ...state, step: state.step + i + 1 },
        "ann",
      ] as const),
    ),
  )
  return all.filter((each) => each !== null)
}

it("is more drops the harder it rains, and none while it is dry", () => {
  const [hard, soft, none] = [1, 0.3, 0].map(
    (strength) => drops(besideIt(inn(strength))).length,
  )
  expect(none).toBe(0)
  expect(soft).toBeGreaterThan(0)
  expect(hard).toBeGreaterThan(soft)
})

it("sounds higher the more there is in it, until it is full", () => {
  const [low] = drops(besideIt(inn(1)))
  const [high] = drops(besideIt(inn(1, BARREL.holds - 1)))
  expect(high.pitch).toBeGreaterThan(low.pitch)
  expect(drops(besideIt(inn(1, BARREL.holds)))).toEqual([])
})

it("is heard through one door, but not far off", () => {
  const state = inn(1)
  const [here] = drops(besideIt(state))
  const [lobby] = drops(at(state, "lobby", "desk"))
  expect(here.loudness).toBeLessThanOrEqual(1)
  expect(lobby.loudness).toBeLessThan(here.loudness)
  expect(drops(at(state, "supply-closet", "entrance"))).toEqual([])
})

it("isn't heard by who is out or asleep, nor before it is built", () => {
  const state = besideIt(inn(1))
  expect(drops(goOut(state, state.town!))).toEqual([])
  const [ann] = state.players
  expect(drops({ ...state, players: [{ ...ann, inBed: 1 }] })).toEqual([])
  const { barrel: _, ...town } = state.town!
  void _
  expect(drops({ ...state, town })).toEqual([])
})
