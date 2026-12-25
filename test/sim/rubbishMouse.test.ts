import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isRubbish } from "@/src/sim/litter"
import { isLoose, isUpForMouse, RUBBISH_SCREAMS } from "@/src/sim/mice"
import { rubbishIn } from "@/src/sim/rubbishMouse"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
import { COMES, MORNING, mouseNight, NIGHT } from "./mouseNight"
import { at, DAY, minutesOf } from "./saturday"

const [HOME] = Object.keys(mouseNight().mice)
const [ONE, OTHER] = Object.keys(world.guestRooms).filter(
  (room) => room !== HOME,
)

/** The state so many minutes later. */
const after = (start: GameState, minutes: number) => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    state = tick(world, state, {})
  return state
}
const nestsIn = ({ mice }: GameState) =>
  Object.keys(mice).filter((room) => mice[room] === "nesting")

describe("the rubbish in a room", () => {
  const clean = mouseNight()
  const [thing] = world.rooms[ONE].litter.filter(({ kind }) => isRubbish(kind))

  it("is what is in its bin and on its floors, and in the bags there", () => {
    expect(rubbishIn(world, clean, ONE, CONFIG)).toBe(0)
    const { x, y } = thing.landsAt![0]
    const lying = { kind: "floor", x, y } as const
    const state = {
      ...{ ...clean, bins: { ...clean.bins, [ONE]: 2 } },
      litter: { ...clean.litter, [thing.id]: lying },
    }
    expect(rubbishIn(world, state, ONE, CONFIG)).toBe(3)
    expect(rubbishIn(world, state, OTHER, CONFIG)).toBe(0)
    const bags = { [`bag-${ONE}-1`]: { ...lying } }
    expect(rubbishIn(world, { ...state, bags }, ONE, CONFIG)).toBe(
      3 + CONFIG.binHolds,
    )
  })
})

describe("the mouse that comes for rubbish", () => {
  it("comes at night to the guest with the most of it", () => {
    const start = mouseNight({ [ONE]: 1, [OTHER]: 2 })
    expect(minutesOf(start)).toBeLessThan(COMES)
    expect(nestsIn(start)).toEqual([])
    expect(nestsIn(after(start, 2))).toEqual([OTHER])
    expect(nestsIn(after(mouseNight({ [HOME]: 1 }), 2))).toEqual([HOME])
  })

  it("stays away from a clean inn, and from a room without a guest", () => {
    expect(nestsIn(after(mouseNight(), 2))).toEqual([])
    const start = mouseNight({ [ONE]: 1, [OTHER]: 2 })
    const guests = start.guests.filter(({ room }) => room !== OTHER)
    const keys = { ...start.keys, [OTHER]: "rack" } as const
    const state = after({ ...start, guests, keys }, 2)
    expect(nestsIn(state)).toEqual([ONE])
  })

  it("doesn't frighten the same guest twice in a stay", () => {
    const start = mouseNight({ [ONE]: 1, [OTHER]: 2 })
    const guests = start.guests.map((guest) =>
      guest.room === OTHER ? { ...guest, mouseSteps: 5 } : guest,
    )
    expect(nestsIn(after({ ...start, guests }, 2))).toEqual([ONE])
  })

  it("is kept by a save, and only on the night it is drawn for", () => {
    const state = after(mouseNight({ [ONE]: 1 }), 2)
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { mice: state.mice, troubles: state.troubles } },
    })
    const { troubles } = state
    const rain = { from: NIGHT * DAY + 600, until: NIGHT * DAY + 900 }
    for (const wrong of [{ rubbishAt: COMES + DAY }, { rain }]) {
      const other = { ...state, troubles: { ...troubles, ...wrong } }
      expect(stateOf(other, world)).toBeNull()
    }
    const nowhere = { ...state, mice: { ...state.mice, lobby: "gone" } }
    expect(stateOf(nowhere, world)).toBeNull()
  })
})

describe("the guest whose rubbish it is in", () => {
  const { bursts } = CONFIG.troubles.rubbishMouse
  const { hallwayEntrance: FRONT } = world.guestRooms[ONE]
  const nesting = after(mouseNight({ [ONE]: 2 }), 2)
  const guestOf = ({ guests }: GameState, room = ONE) =>
    guests.find((guest) => guest.room === room)!
  /** That morning at so many minutes, with Ann here, or still in her room. */
  const morning = (minutes: number, ann?: Place): GameState => {
    const state = at(nesting, MORNING + minutes)
    const [player] = state.players
    return ann ? { ...state, players: [{ ...player, place: ann }] } : state
  }
  const hasBurst = ({ mice }: GameState) => isLoose(mice[ONE])
  /** Every state until something is so, for so many minutes at most. */
  const until = (
    start: GameState,
    isSo: (state: GameState) => boolean,
    minutes = 60,
  ) => {
    const states = [start]
    while (!isSo(states.at(-1)!)) {
      if (states.length > stepsIn(minutes, CONFIG))
        throw new Error("It never comes to that")
      states.push(tick(world, states.at(-1)!, {}))
    }
    return states
  }

  it("sleeps on while it is early, whoever passes", () => {
    const early = after(morning(bursts.from - 30, FRONT), 20)
    expect(nestsIn(early)).toEqual([ONE])
    expect(isAsleep(guestOf(early))).toBe(true)
  })

  it("bursts out in the morning as somebody passes, and it is by the bin", () => {
    const states = until(morning(bursts.from, FRONT), hasBurst)
    const now = states.at(-1)!
    expect(guestOf(now).doing).toBe("panics")
    expect(guestOf(now).says?.line).toBe("mouse")
    expect(now.doors[`hallway|${ONE}`] ?? true).toBe(true)
    const mouse = now.mice[ONE]
    if (!isLoose(mouse)) throw new Error("There is no mouse")
    expect(roomAt(world, mouse.place)).toBe(ONE)
    const bin = middleOf(world.rooms[ONE].bin!)
    expect(distance(mouse.place, bin)).toBeLessThan(2 * CONFIG.unitsPerTile)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("screams of what it does in the rubbish", () => {
    const start = until(morning(bursts.from, FRONT), hasBurst).at(-1)!
    const lines = until(start, (state) => state.step > start.step + 600)
      .map((state) => guestOf(state).says?.line)
      .filter((line) => line !== undefined)
    expect(lines).toContain("mouseHasNapkin")
    for (const line of lines) expect(RUBBISH_SCREAMS).toContain(line)
  })

  it("bursts out by themselves in the end, if nobody passes", () => {
    const states = until(morning(bursts.by - 1), hasBurst, 20)
    expect(minutesOf(states.at(-1)!)).toBeGreaterThanOrEqual(
      MORNING + bursts.by,
    )
  })

  it("minds how long it stays, and it is over by the end of the day", () => {
    const start = until(morning(bursts.by, FRONT), hasBurst).at(-1)!
    const long = after(start, CONFIG.panic.costsAfter + 1)
    expect(reasonsOf(guestOf(long), CONFIG)).toContain("mouse")
    const night = at(long, MORNING + DAY + CONFIG.newDay - 1)
    const over = after(night, 40)
    expect(over.mice[ONE]).toBe("gone")
    expect(isUpForMouse(guestOf(over).doing)).toBe(false)
  })

  it("never knows of it if the rubbish is taken out before", () => {
    const up = until(morning(bursts.from, FRONT), (state) =>
      isUpForMouse(guestOf(state).doing),
    ).at(-1)!
    for (const start of [nesting, up]) {
      const clean = { ...start, bins: { ...start.bins, [ONE]: 0 } }
      const later = after(clean, 20)
      expect(later.mice[ONE]).toBe("gone")
      expect(isUpForMouse(guestOf(later).doing)).toBe(false)
      expect(guestOf(later).mouseSteps).toBeUndefined()
    }
  })

  it("isn't waited for once they are gone", () => {
    const { guests, keys } = nesting
    const empty = {
      ...nesting,
      guests: guests.filter(({ room }) => room !== ONE),
      keys: { ...keys, [ONE]: "rack" as const },
    }
    expect(after(empty, 1).mice[ONE]).toBe("gone")
  })
})
