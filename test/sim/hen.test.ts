import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { sendHen } from "@/src/sim/hen"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Hen } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { frontDoorOf } from "@/src/sim/visitor"
import { isInStreet, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { hen: rules, unitsPerTile: TILE } = CONFIG
const DAY_OF_HEN = CONFIG.troubles.fromDay
const LOBBY = roomAt(world, world.desk)
const FRONT_DOOR = frontDoorOf(world)!
const FAR = world.guestRooms["room-1"].guestDestination

/** An inn with nobody but a player far off, at an hour of a later day. */
const quietAt = (hour: number, place: Place = FAR): GameState => {
  const night = fridayNight(world)
  const [ann] = night.players
  return at(
    {
      ...{ ...night, guests: [], players: [{ ...ann, place }] },
      troubles: { random: 1, day: DAY_OF_HEN },
      keys: Object.fromEntries(
        Object.keys(night.keys).map((room) => [room, "rack"]),
      ),
    },
    DAY_OF_HEN * DAY + hour * HOUR,
  )
}
/** The same with a hen that has just come in. */
const withHen = (hour = 12, place?: Place): GameState =>
  sendHen(world, quietAt(hour, place))
const birdIn = ({ hen }: GameState) => hen?.bird
const placeOfHen = (state: GameState) => birdIn(state)!.place

/** Every state from one on, until something is so. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most: number,
  go = (state: GameState) => frozenTick(world, state),
): GameState[] => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(go(states.at(-1)!))
  }
  return states
}
/** So many states more. */
const played = (start: GameState, steps: number) => {
  let count = 0
  return until(start, () => count++ >= steps, steps + 1)
}

describe("a hen", () => {
  it("comes on some later days, about as often as it says, and with nothing else", () => {
    const { percent, comes } = CONFIG.troubles.hen
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, i) => {
        const morning = at(state, (DAY_OF_HEN + i) * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state.troubles
      })
    })
    const all = days.filter(({ henAt }) => henAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(percent * 0.6)
    expect(share).toBeLessThan(percent * 1.4)
    for (const { henAt, day, rain, mouseAt } of all) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(henAt! - day * DAY).toBeGreaterThanOrEqual(comes.from)
      expect(henAt! - day * DAY).toBeLessThan(comes.to)
    }
  })

  it("comes in by the front door when it is due, which it leaves open", () => {
    const henAt = DAY_OF_HEN * DAY + 12 * HOUR
    const troubles = { random: 1, day: DAY_OF_HEN, henAt }
    const start = at({ ...quietAt(12), troubles }, henAt - 1)
    const states = until(start, ({ hen }) => hen !== undefined, 100)
    const came = states.at(-1)!
    expect(minutesOf(came)).toBeGreaterThanOrEqual(henAt)
    expect(minutesOf(states.at(-2)!)).toBeLessThan(henAt)
    expect(roomAt(world, placeOfHen(came))).toBe(LOBBY)
    expect(came.doors[FRONT_DOOR.id]).toBe(true)
    expect(stateOf(came, world)).toBe(came)
    for (const wrong of [
      { henAt: henAt + DAY },
      { mouseAt: henAt },
      { rain: { from: henAt - 60, until: henAt + 60 } },
    ])
      expect(
        stateOf({ ...start, troubles: { ...troubles, ...wrong } }, world),
      ).toBeNull()
  })

  it("walks about, and stays out of the street by itself", () => {
    const states = played(withHen(), 1200)
    const places = new Set(
      states.map((state) => JSON.stringify(placeOfHen(state))),
    )
    expect(places.size).toBeGreaterThan(50)
    for (const state of states)
      expect(isInStreet(world, placeOfHen(state))).toBe(false)
  })

  it("is driven out of the front door by who walks up to it, for good", () => {
    /** The player goes to its far side from the door, and then at it. */
    const drive = (state: GameState) => {
      const bird = birdIn(state)
      if (!bird) return frozenTick(world, state)
      const { x, y } = bird.place
      const place = { x: x - TILE / 4, y: y + TILE }
      const [ann] = state.players
      return frozenTick(world, { ...state, players: [{ ...ann, place }] })
    }
    const start = withHen()
    const states = until(start, ({ hen }) => !hen?.bird, 2000, drive)
    expect(
      states.some(
        (state) => birdIn(state) && isInStreet(world, placeOfHen(state)),
      ),
    ).toBe(true)
    expect(minutesOf(states.at(-1)!) % DAY).toBeLessThan(rules.leavesAt)
    expect(played(states.at(-1)!, 200).some(birdIn)).toBe(false)
  })

  it("goes home by itself in the evening, also through shut doors", () => {
    const start = withHen(rules.leavesAt / HOUR - 0.2)
    const shut = { ...start, doors: { ...start.doors, [FRONT_DOOR.id]: false } }
    const states = until(shut, ({ hen }) => !hen, 2500)
    expect(minutesOf(states.at(-1)!) % DAY).toBeGreaterThan(rules.leavesAt)
  })

  it("is gone once everybody is in bed", () => {
    const state = withHen(21)
    const players = state.players.map((player) => ({
      ...player,
      inBed: DAY_OF_HEN,
    }))
    expect(frozenTick(world, { ...state, players }).hen).toBeUndefined()
  })

  it("is saved with where it is, and refused if it can't be", () => {
    const state = played(withHen(), 30).at(-1)!
    const read = readSave(writeSave(state))
    expect(read).toMatchObject({ ok: true, state: { hen: state.hen } })
    const wrongs: Partial<Hen>[] = [
      { bird: { ...birdIn(state)!, place: { x: -5, y: 0 } } },
      { laid: -1 },
    ]
    for (const wrong of wrongs)
      expect(
        stateOf({ ...state, hen: { ...state.hen!, ...wrong } }, world),
      ).toBeNull()
  })
})
