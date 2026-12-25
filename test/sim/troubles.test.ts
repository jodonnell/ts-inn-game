import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isLoose } from "@/src/sim/mice"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { forecastFor } from "@/src/sim/weather"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { troubles: rules } = CONFIG
/** From its first later day on, so many. */
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

/** Every state for so many minutes. */
const played = (start: GameState, minutes: number) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    states.push(tick(world, states.at(-1)!, {}))
  return states
}
/** The keys of an inn without guests. */
const allOnRack = ({ keys }: GameState): GameState["keys"] =>
  Object.fromEntries(Object.keys(keys).map((room) => [room, "rack"]))

/** What is drawn on each of these days, of one game. */
const drawnOn = (seed: number, days = DAYS): GameState[] => {
  let state = createGame(world, { seed, players: ["ann"] })
  return days.map((day) => {
    const morning = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state
  })
}
const miceOn = (states: readonly GameState[]) =>
  states.flatMap(({ troubles }) => troubles.mouseAt ?? [])

describe("what goes wrong on later days", () => {
  it("is nothing on the first days, whose own story that is", () => {
    for (let day = 0; day < rules.fromDay; day += 1) {
      const [{ troubles }] = drawnOn(1, [day])
      expect(troubles.mouseAt).toBeUndefined()
      expect(troubles.day).toBe(-1)
    }
  })

  it("is drawn once a day, and the same in the same game", () => {
    const [first, ...others] = drawnOn(1)
    expect(first.troubles.day).toBe(DAYS[0])
    const later = at(first, DAYS[0] * DAY + 12 * HOUR)
    expect(stepTroubles(world, later, CONFIG).troubles).toBe(first.troubles)
    expect(others.at(-1)!.troubles.day).toBe(DAYS.at(-1))
    expect(drawnOn(1)).toEqual(drawnOn(1))
    expect(miceOn(drawnOn(2))).not.toEqual(miceOn(drawnOn(1)))
  })
})

describe("a mouse on a later day", () => {
  const { mouse: rules } = CONFIG.troubles
  const day = 2
  const mouseAt = day * DAY + 12 * HOUR
  const [HOME] = Object.keys(fridayNight(world).mice)
  const LOBBY = roomAt(world, world.desk)
  const before = (mice: GameState["mice"] = { [HOME]: "gone" }): GameState => {
    const night = at(fridayNight(world), mouseAt - 1)
    const troubles = { random: 1, day, mouseAt }
    return { ...night, guests: [], keys: allOnRack(night), mice, troubles }
  }

  it("comes on some days, about as often as it says, and by day", () => {
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => drawnOn(seed))
    const all = days.filter(({ troubles }) => troubles.mouseAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { troubles } of all) {
      const comes = troubles.mouseAt! - troubles.day * DAY
      expect(comes).toBeGreaterThanOrEqual(rules.comes.from)
      expect(comes).toBeLessThan(rules.comes.to)
    }
  })

  it("never comes on a day for which rain or thunder is planned", () => {
    const planned = DAYS.filter((day) => forecastFor(day, CONFIG) !== null)
    expect(planned.length).toBeGreaterThan(0)
    const seeds = Array.from({ length: 60 }, (_, seed) => seed)
    expect(seeds.flatMap((seed) => miceOn(drawnOn(seed, planned)))).toEqual([])
    // Though it would on some of them, if they were dry
    const dry = planned.map((day) => day + DAYS.length)
    expect(
      seeds.flatMap((seed) => miceOn(drawnOn(seed, dry))).length,
    ).toBeGreaterThan(0)
  })

  it.each(["gone", "notYet"] as const)(
    "comes in by the front door and is about until it is chased out: %s before",
    (was) => {
      const states = played(before({ [HOME]: was }), 4)
      expect(states[0].mice[HOME]).toBe(was)
      const came = states.findIndex(({ mice }) => isLoose(mice[HOME]))
      expect(minutesOf(states[came])).toBeGreaterThanOrEqual(mouseAt)
      expect(minutesOf(states[came - 1])).toBeLessThan(mouseAt)
      expect(stateOf(states[came], world)).toBe(states[came])
      for (const { mice } of states.slice(came)) {
        const mouse = mice[HOME]
        if (!isLoose(mouse)) throw new Error("It is gone by itself")
        expect(roomAt(world, mouse.place)).toBe(LOBBY)
      }
    },
  )

  it("doesn't come in once the inn has a cat", () => {
    const states = played({ ...before(), innOwns: ["cat"] }, 4)
    expect(minutesOf(states.at(-1)!)).toBeGreaterThan(mouseAt)
    for (const { mice } of states) expect(mice[HOME]).toBe("gone")
  })

  it("comes once, and not on another day", () => {
    const start = before()
    const later = at(start, mouseAt + 1)
    expect(played(later, 3).at(-1)!.mice[HOME]).toBe("gone")
    const { mouseAt: _, ...none } = start.troubles
    void _
    const quiet = played({ ...start, troubles: none }, 3)
    expect(quiet.at(-1)!.mice[HOME]).toBe("gone")
  })

  it("is kept by a save, and must be to come on the day it is drawn for", () => {
    const state = before()
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { troubles: state.troubles },
    })
    const troubles = { ...state.troubles, mouseAt: mouseAt + DAY }
    expect(stateOf({ ...state, troubles }, world)).toBeNull()
  })
})
