import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { KEEPSAKES, keepsakeIdOf } from "@/src/sim/keepsakes"
import { innWorld as world } from "@/src/sim/rooms"
import { priscillasEvening, stagedEvening } from "@/src/sim/staged"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { distance, roomAt } from "@/src/sim/world"
import { at, minutesOf } from "./saturday"

const { keepsakes: rules, troubles } = CONFIG
const HALLWAY = "hallway"

/** Every state from one until something is so, which it must be in so many minutes. */
const untilSo = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most = 180,
) => {
  const states = [start]
  for (let left = stepsIn(most, CONFIG); !isSo(states.at(-1)!); left -= 1) {
    if (left === 0) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
const ownerOf = ({ guests, priscilla }: GameState) =>
  guests.find(({ id }) => id === priscilla?.guest)!
const lyingIn = ({ keepsakes }: GameState) =>
  Object.values(keepsakes).filter(({ kind }) => kind === "floor")

const evening = stagedEvening(world, { seed: 1, players: ["ann"] })

describe("an evening of a later day to try things out on", () => {
  it("is one that a game could come to, with guests who are up", () => {
    expect(stateOf(evening, world)).toBe(evening)
    expect(evening.troubles.day).toBeGreaterThanOrEqual(troubles.fromDay)
    expect(evening.guests.length).toBeGreaterThan(2)
    const later = untilSo(
      evening,
      (state) => minutesOf(state) > minutesOf(evening) + 60,
    ).at(-1)!
    expect(stateOf(later, world)).toBe(later)
    expect(later.guests).toHaveLength(evening.guests.length)
  })
})

describe("the evening on which a guest gives her belongings away", () => {
  const start = priscillasEvening(world, { seed: 1, players: ["ann"] })
  const states = untilSo(
    start,
    (state) =>
      state.priscilla !== undefined &&
      state.priscilla.lays === undefined &&
      ownerOf(state).plan === "stay",
  )
  const done = states.at(-1)!

  it("is drawn for some later days, on which nothing else goes wrong", () => {
    let state = createGame(world, { seed: 1, players: ["ann"] })
    const drawn = Array.from({ length: 200 }, (_, day) => {
      const morning = at(state, day * MINUTES_PER_DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
    const those = drawn.filter(({ keepsakesAt }) => keepsakesAt !== undefined)
    expect(those.length).toBeGreaterThan(2 * rules.percent * 0.5)
    expect(those.length).toBeLessThan(2 * rules.percent * 1.6)
    for (const { day, keepsakesAt, rain, mouseAt } of those) {
      expect(day).toBeGreaterThanOrEqual(troubles.fromDay)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      const minute = keepsakesAt! - day * MINUTES_PER_DAY
      expect(minute).toBeGreaterThanOrEqual(rules.begins.from)
      expect(minute).toBeLessThan(rules.begins.to)
    }
  })

  it("has her walk out and lay them in a row in the hallway, one after another", () => {
    const counts = states.map((state) => lyingIn(state).length)
    expect(counts[0]).toBe(0)
    counts.slice(1).forEach((count, i) => {
      expect(count - counts[i]).toBeLessThanOrEqual(1)
      expect(count).toBeGreaterThanOrEqual(counts[i])
    })
    expect(Object.keys(done.keepsakes)).toEqual(KEEPSAKES.map(keepsakeIdOf))
    const places = lyingIn(done).map((thing) => {
      if (thing.kind !== "floor") throw new Error("It isn't there")
      return thing
    })
    places.forEach((place, i) => {
      expect(roomAt(world, place)).toBe(HALLWAY)
      if (i > 0)
        expect(distance(places[i - 1], place)).toBeGreaterThan(rules.size.width)
    })
    // Each came to lie at her feet.
    const first = states.find((state) => lyingIn(state).length === 1)!
    expect(roomAt(world, ownerOf(first).place)).toBe(HALLWAY)
    expect(ownerOf(first).says?.line).toBe("givesAllAway")
  })

  it("has her back in her room then, and it happens once", () => {
    const owner = ownerOf(done)
    expect(roomAt(world, owner.place)).toBe(owner.room)
    expect(done.troubles.keepsakesAt).toBeUndefined()
  })

  it("can be saved at any moment of it", () => {
    for (const state of states.filter((_, i) => i % 40 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toEqual({ ok: true, state })
    }
  })

  it("keeps her for the morning after, if she was to leave on it", () => {
    const today = evening.troubles.day
    const guests = start.guests.map((guest) => ({
      ...guest,
      checksOut: today + 1,
    }))
    const begun = untilSo({ ...start, guests }, ({ priscilla }) =>
      Boolean(priscilla),
    ).at(-1)!
    expect(ownerOf(begun).checksOut).toBe(today + 2)
  })

  it("doesn't come without a guest who is up for it", () => {
    const out = { ...start, guests: [] }
    const later = untilSo(
      out,
      (state) => minutesOf(state) > minutesOf(evening) + 120,
    ).at(-1)!
    expect(later.priscilla).toBeUndefined()
    expect(later.keepsakes).toEqual({})
  })
})
