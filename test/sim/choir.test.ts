import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { isAsleep } from "@/src/sim/beds"
import { hallwayDoorOf } from "@/src/sim/children"
import { CHOIR_SONG, sendChoir, singsNow } from "@/src/sim/choir"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { distance, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, NO_TROUBLE } from "./saturday"

/*
 * A choir that comes in to rehearse in the lobby while people sleep: see choir.ts.
 */

const { choir: rules } = CONFIG
const LOBBY = roomAt(world, world.desk)
const night: GameState = {
  ...at(fridayNight(world, { players: ["ann", "bob"] }), DAY + 5 * HOUR),
  ...NO_TROUBLE,
}
const came = sendChoir(world, night, CONFIG)

const wakesBy = (percent: number): Config => ({
  ...CONFIG,
  choir: { ...rules, wakes: { open: percent, shut: percent } },
})
const NOBODY_WAKES = wakesBy(0)

const singersOf = ({ choir }: GameState) => choir?.singers ?? []

/** Every state until something is so. */
const playedUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  config = NOBODY_WAKES,
) => {
  const states = [start]
  const most = 2 * stepsIn(rules.stays, CONFIG)
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}, config))
  }
  return states
}
const isSinging = (state: GameState) =>
  singersOf(state).length > 0 &&
  singersOf(state).every((each) => singsNow(state, each))
const singing = playedUntil(came, isSinging)
const rehearsal = singing.at(-1)!

describe("a choir that rehearses in the lobby", () => {
  it("comes in from the street, and each has a spot in the lobby", () => {
    expect(singersOf(came)).toHaveLength(rules.members)
    for (const { place } of singersOf(came))
      expect(roomAt(world, place)).not.toBe(LOBBY)
    const places = singersOf(rehearsal).map(({ place }) => place)
    for (const place of places) expect(roomAt(world, place)).toBe(LOBBY)
    places.forEach((one, i) =>
      places
        .slice(i + 1)
        .forEach((other) =>
          expect(distance(one, other)).toBeGreaterThanOrEqual(
            CONFIG.unitsPerTile,
          ),
        ),
    )
  })

  it("comes only once, and not before play has begun", () => {
    expect(sendChoir(world, came, CONFIG)).toBe(came)
    const scene = { ...night, playFrom: null }
    expect(sendChoir(world, scene, CONFIG)).toBe(scene)
  })

  it("sings one line after another, all together", () => {
    const states = playedUntil(
      rehearsal,
      ({ choir }) => choir?.says?.line === CHOIR_SONG.at(-1),
    )
    const lines = new Set(
      states.flatMap(({ choir }) => choir?.says?.line ?? []),
    )
    expect([...lines]).toEqual([...CHOIR_SONG])
  })

  it("wakes who sleeps, and fewer with the door to the hallway shut", () => {
    const asleep = rehearsal.guests.filter(isAsleep)
    expect(asleep.length).toBeGreaterThan(0)
    const wokenIn = (percents: Config["choir"]["wakes"], isOpen: boolean) => {
      const door = hallwayDoorOf(world)!.id
      const start = {
        ...rehearsal,
        doors: { ...rehearsal.doors, [door]: isOpen },
      }
      const config = { ...CONFIG, choir: { ...rules, wakes: percents } }
      const first = start.choir!.says!.since
      return playedUntil(
        start,
        ({ choir }) => choir!.says!.since > first,
        config,
      ).at(-1)!
    }
    const loud = wokenIn({ open: 100, shut: 0 }, true)
    expect(loud.guests.filter(isAsleep)).toHaveLength(0)
    expect(loud.choir!.woke).toBe(asleep.length)
    expect(loud.guests.filter((each) => each.heardSinging)).toHaveLength(
      asleep.length,
    )
    const soft = wokenIn({ open: 100, shut: 0 }, false)
    expect(soft.guests.filter(isAsleep)).toHaveLength(asleep.length)
    expect(rules.wakes.shut).toBeLessThan(rules.wakes.open)
  })

  it("goes by itself in the end, and nothing is left of it", () => {
    const over = playedUntil(rehearsal, ({ choir }) => !choir).at(-1)!
    expect(over).not.toHaveProperty("choir")
    expect(over.players.length).toBe(night.players.length)
  })

  it("goes also if the front door is shut on it", () => {
    const start = {
      ...rehearsal,
      doors: Object.fromEntries(
        Object.keys(rehearsal.doors).map((id) => [id, false]),
      ),
    }
    expect(playedUntil(start, ({ choir }) => !choir).at(-1)).toBeDefined()
  })
})

describe("a choir that is saved", () => {
  /** With what is drawn for this day, as a game would have it. */
  const states = [came, rehearsal].map((state) => ({
    ...state,
    troubles: { random: 1, day: 1 },
  }))
  const [, saved] = states

  it("is kept by a save, on its way and as it sings", () => {
    for (const state of states) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ok: true,
        state: { choir: state.choir },
      })
    }
  })

  it("must be one that there could be", () => {
    const choir = rehearsal.choir!
    const [first, ...others] = choir.singers
    for (const wrong of [
      { ...choir, singers: [] },
      { ...choir, singers: [first, first] },
      { ...choir, since: rehearsal.step + 1 },
      { ...choir, ends: rehearsal.step + 1 },
      { ...choir, singers: [{ ...first, id: "guest-1" }, ...others] },
      { ...choir, singers: [{ ...first, look: rules.members * 100 }] },
      { ...choir, says: { line: "sings", since: rehearsal.step } },
    ])
      expect(stateOf({ ...saved, choir: wrong }, world)).toBeNull()
  })
})
