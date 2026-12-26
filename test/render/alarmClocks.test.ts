import { describe, expect, it } from "vitest"
import { clockSpots } from "@/src/sim/alarmClocks"
import { CONFIG } from "@/src/sim/config"
import type { Clocks } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtInn, find, game, hall } from "./shownInn"

const HOME = "room-3"
const spots = clockSpots(world, HOME, CONFIG)
const all = CONFIG.troubles.alarms.hours.map(() => ({ at: 0 }))
const clocks: Clocks = { by: "kevin", room: HOME, day: 0, all }
const isInHall = (i: number) => roomAt(world, middleOf(spots[i])) === "hallway"
const [ONE, OTHER] = spots.flatMap((_, i) => (isInHall(i) ? [i] : []))

const show = (clocks: Clocks | null = null, later = 0, isCalm = false) => {
  const { scene, show } = builtInn()
  const state = game({ ann: hall }, { step: 100 + later, clocks })
  show({ previous: state, current: state, alpha: 0 }, "ann", isCalm)
  scene.updateMatrixWorld(true)
  return scene
}
const nameOf = (i: number) => `alarm clock ${i}`
const placeOf = (i: number, ...how: Parameters<typeof show>) =>
  find(show(...how), nameOf(i)).matrixWorld.elements.slice()
const ringing: Clocks = {
  ...clocks,
  all: all.with(ONE, { at: 0, rings: 100 } as (typeof all)[number]),
}

describe("the alarm clocks", () => {
  it("are seen in the rooms in view, and only while they are there", () => {
    const seen = (clocks: Clocks | null = null) =>
      shownIn(show(clocks)).filter((name) => name.startsWith("alarm clock"))
    expect(seen()).toEqual([])
    expect(seen(clocks).toSorted()).toEqual(
      spots.flatMap((_, i) => (isInHall(i) ? [nameOf(i)] : [])).toSorted(),
    )
    expect(seen({ ...clocks, hasLeft: true })).toEqual([])
  })

  it("stand still, but for the one that rings", () => {
    const times = [1, 2, 3, 5, 8]
    for (const later of times) {
      expect(placeOf(ONE, clocks, later)).toEqual(placeOf(ONE, clocks))
      expect(placeOf(OTHER, ringing, later)).toEqual(placeOf(OTHER, clocks))
    }
    const looks = times.map((later) => placeOf(ONE, ringing, later).join())
    expect(new Set(looks).size).toBe(times.length)
  })

  it("lean over instead with reduced motion", () => {
    const still = placeOf(ONE, ringing, 1, true)
    expect(placeOf(ONE, ringing, 5, true)).toEqual(still)
    expect(still).not.toEqual(placeOf(ONE, clocks, 1, true))
  })
})
