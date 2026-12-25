import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { bringDog } from "@/src/sim/dog"
import type { Inputs } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet, roomAt } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

const DAY_OF = CONFIG.troubles.fromDay
const { dog: rules } = CONFIG
const HOME = "room-1"
const doorTo = (room: string) => doorOf(world, room)!.id
const HOME_DOOR = doorTo(HOME)

/** Somebody who sits in their room all day, and wants nothing. */
const settled = (room: string, id = `guest of ${room}`): Guest => {
  const [sleeper] = fridayNight(world).guests
  const { craving: _, ...guest } = onlyResting(outOfBed(sleeper))
  void _
  return {
    ...{ ...guest, id, room, doing: "reading", plan: "stay" },
    ...{ cameOn: 1, checksOut: DAY_OF + 3, decided: DAY_OF },
    ...awakeSince(DAY_OF * DAY + 8 * HOUR),
    restless: { ...atEase.restless, at: DAY_OF * DAY + 12 * HOUR },
    walked: true,
    busyUntil: (DAY_OF + 1) * DAY,
    place: world.guestRooms[room].guestDestination,
  }
}
const OWNER = settled(HOME)

/** Noon of a later day in a clean inn, with these guests, and no trouble drawn. */
const inn = (
  guests: readonly Guest[] = [OWNER],
  open: readonly string[] = [HOME_DOOR],
): GameState => {
  const empty = emptyInn(DAY_OF, 12 * HOUR)
  const keys = guests.flatMap(({ id, room }) =>
    room === null ? [] : [[room, { kind: "guest", id }] as const],
  )
  return {
    ...{ ...empty, guests, pileUp: 0, visit: null },
    troubles: { random: 1, day: DAY_OF },
    maid: { ...empty.maid, day: DAY_OF },
    keys: { ...empty.keys, ...Object.fromEntries(keys) },
    doors: {
      ...empty.doors,
      ...Object.fromEntries(open.map((id) => [id, true])),
    },
  }
}
/** The dog lies at home, and would for a while. */
const withDog = (state = inn()): GameState => {
  const brought = bringDog(state, OWNER.id)
  const place = world.guestRooms[HOME].guestDestination
  const until = minutesOf(state) + 60
  return { ...brought, dog: { ...brought.dog!, place, does: "rests", until } }
}

type Play = Readonly<{
  minutes?: number
  inputs?: (state: GameState) => Inputs
}>
/** Every state until something is so, which it must be in time. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  { minutes = 120, inputs = () => ({}) }: Play = {},
): GameState[] => {
  const states = [start]
  for (let i = 0; !isSo(states.at(-1)!); i += 1) {
    if (i > stepsIn(minutes, CONFIG))
      throw new Error(`Never: ${JSON.stringify(states.at(-1)!.dog)}`)
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
/** Every state for so long. */
const played = (start: GameState, minutes: number) => {
  const end = start.step + stepsIn(minutes, CONFIG)
  return until(start, ({ step }) => step >= end, { minutes: minutes + 1 })
}
const roomOfDog = ({ dog }: GameState) => dog && roomAt(world, dog.place)

describe("a dog that comes with a guest", () => {
  it("comes in with the next who is new, once it is due", () => {
    const now = minutesOf(inn())
    const due = { random: 1, day: DAY_OF, dogAt: now + 5 }
    const start: GameState = {
      ...{ ...inn([], []), troubles: due },
      arrivals: { day: DAY_OF, came: 0, due: [now + 1, now + 10] },
    }
    const came = until(start, ({ dog }) => dog !== undefined).at(-1)!
    // Not the first, as it was too early for him.
    expect(came.guests).toHaveLength(2)
    expect(came.dog!.owner).toBe(came.guests[1].id)
    expect(isInStreet(world, came.dog!.place)).toBe(true)
    expect(came.troubles.dogAt).toBeUndefined()
    const inside = until(
      came,
      (state) => roomOfDog(state) === roomAt(world, world.desk),
    )
    // He goes in with them, and stays by them.
    const waits = played(inside.at(-1)!, 5).at(-1)!
    expect(roomOfDog(waits)).toBe(roomAt(world, waits.guests[1].place))
    expect(waits.mud.length).toBeGreaterThan(0)
  })

  it("lies in the room of his owner for as long as its door is open", () => {
    for (const state of played(withDog(), 30)) {
      expect(state.dog!.does).toBe("rests")
      expect(roomOfDog(state)).toBe(HOME)
    }
  })

  it("barks at the door once he is shut in, until he has opened it himself", () => {
    const start = withDog(inn([OWNER], []))
    const barks = until(start, ({ dog }) => dog?.barks !== undefined)
    expect(barks.at(-1)!.dog!.barks!.door).toBe(HOME_DOOR)
    const opened = until(barks.at(-1)!, ({ doors }) => doors[HOME_DOOR])
    expect(opened.length).toBeGreaterThan(rules.opensAfter / 2)
    // And with that he is happy again.
    const rests = until(opened.at(-1)!, ({ dog }) => dog?.does === "rests")
    expect(roomOfDog(rests.at(-1)!)).toBe(HOME)
    expect(rests.at(-1)!.dog!.barks).toBeUndefined()
  })

  it("stops barking as soon as somebody opens the door", () => {
    const barks = until(
      withDog(inn([OWNER], [])),
      ({ dog }) => dog?.barks !== undefined,
    ).at(-1)!
    const doors = { ...barks.doors, [HOME_DOOR]: true }
    const after = tick(world, { ...barks, doors }, {})
    expect(after.dog!.barks).toBeUndefined()
  })

  it("leaves with his owner, by himself if he has to, for good", () => {
    const start = withDog(inn([OWNER], []))
    const alone = { ...start, guests: [], keys: inn([], []).keys }
    const states = until(alone, ({ dog }) => dog === undefined)
    expect(states.some((state) => isInStreet(world, state.dog!.place))).toBe(
      true,
    )
    expect(states.at(-1)).not.toHaveProperty("dog")
  })

  it("follows an owner who goes to check out", () => {
    const start = withDog()
    const leaving: Guest = { ...OWNER, plan: "leave" }
    const { doing: _, busyUntil: __, ...owner } = leaving
    void [_, __]
    const states = until(
      { ...start, guests: [owner], keys: inn([], []).keys },
      ({ dog }) => dog === undefined,
    )
    expect(states.length).toBeGreaterThan(20)
  })

  it("is asleep at home by the time the night goes by", () => {
    const start = withDog()
    const [ann] = start.players
    const night: GameState = {
      ...start,
      players: [{ ...ann, inBed: DAY_OF }],
      dog: { ...start.dog!, place: world.desk, does: "roams" },
    }
    const { dog } = tick(world, night, {})
    expect(dog).toMatchObject({ does: "rests" })
    expect(roomAt(world, dog!.place)).toBe(HOME)
  })

  it("is kept by a save, and is refused if he can't be", () => {
    const start = withDog(inn([OWNER], []))
    const states = until(start, ({ dog }) => dog?.barks !== undefined)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const last = states.at(-1)!
    const read = readSave(writeSave(last))
    expect(read).toMatchObject({ ok: true, state: { dog: last.dog } })
    const wrong = { ...last.dog!, leader: "nobody" }
    expect(stateOf({ ...last, dog: wrong }, world)).toBeNull()
  })
})
