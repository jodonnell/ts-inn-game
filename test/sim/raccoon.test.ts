import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isRubbish, litterIn } from "@/src/sim/litter"
import { bringRaccoon, isRaccoonIn } from "@/src/sim/raccoon"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Raccoon } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { isInStreet, middleOf, roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const { raccoon: RULES, unitsPerTile: TILE } = CONFIG
const LOBBY = roomAt(world, world.desk)
const FRONT = frontDoorOf(world)!.id
const INSIDE = insideFrontDoor(world)!
const FAR = middleOf(world.rooms["supply-closet"].floors[0])
const [ROOM] = Object.keys(world.guestRooms)
const NOON = 2 * DAY + 12 * HOUR

/** The inn at noon on Sunday, clean and with nobody but a player who is away from it all. */
const quiet = (change: Partial<GameState> = {}): GameState => {
  const night = at(fridayNight(world), NOON)
  return {
    ...{ ...night, guests: [], troubles: { random: 1, day: 2 } },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    doors: Object.fromEntries(
      Object.keys(night.doors).map((id) => [id, false]),
    ),
    bins: Object.fromEntries(Object.keys(night.bins).map((room) => [room, 0])),
    players: [{ id: "ann", place: FAR }],
    ...change,
  }
}
const loose = (place: Place, change: Partial<Raccoon> = {}): Raccoon => ({
  ...{ place, random: 1, sits: 1, loot: 0 },
  ...change,
})
const raccoonOf = ({ raccoon }: GameState) => {
  if (!raccoon) throw new Error("There is no raccoon")
  return raccoon
}
const rubbishAbout = (state: GameState) =>
  Object.keys(world.rooms)
    .flatMap((room) => litterIn(world, state, room))
    .filter(({ kind }) => isRubbish(kind))
/** The states from one until something is so, within so many minutes. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  minutes = 120,
) => {
  const states = [start]
  for (let i = 0; !isSo(states.at(-1)!); i += 1) {
    if (i > stepsIn(minutes, CONFIG)) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}

describe("a raccoon", () => {
  it("comes in by the front door on its day, with rubbish of the street", () => {
    const start = at(quiet(), NOON - 1)
    const troubles = { ...start.troubles, raccoonAt: NOON }
    const states = until({ ...start, troubles }, isRaccoonIn, 3)
    const now = states.at(-1)!
    expect(minutesOf(now)).toBeGreaterThanOrEqual(NOON)
    expect(roomAt(world, raccoonOf(now).place)).toBe(LOBBY)
    expect(raccoonOf(now).loot).toBeGreaterThan(0)
    expect(stateOf(now, world)).toBe(now)
    const later = until(now, (state) => rubbishAbout(state).length > 0).at(-1)!
    expect(stateOf(later, world)).toBe(later)
  })

  it("opens the doors on its way to a full bin, and strews what is in it", () => {
    const start = quiet({ raccoon: loose(INSIDE) })
    const bins = { ...start.bins, [ROOM]: CONFIG.binHolds }
    const states = until(
      { ...start, bins },
      (state) => state.bins[ROOM] === 0 && raccoonOf(state).loot === 0,
      600,
    )
    const now = states.at(-1)!
    expect(rubbishAbout(now)).toHaveLength(CONFIG.binHolds)
    expect(now.doors[FRONT]).toBe(false)
    for (const state of states.filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("leaves the bin alone while a player is beside it, and runs from them", () => {
    const { x, y } = middleOf(world.rooms[ROOM].bin!)
    const place = { x, y: y + TILE }
    const start = quiet({
      raccoon: loose(place, { does: "digs", sits: RULES.digSteps }),
    })
    const next = tick(
      world,
      {
        ...start,
        bins: { ...start.bins, [ROOM]: 2 },
        players: [{ id: "ann", place: { x: place.x, y: place.y + TILE } }],
      },
      {},
    )
    expect(raccoonOf(next)).toMatchObject({ flees: true })
    expect(raccoonOf(next).does).toBeUndefined()
    expect(next.bins[ROOM]).toBe(2)
  })

  /** A player a little further into the lobby than the raccoon, which is by the front door. */
  const herded = (isOpen: boolean) => {
    const start = quiet({ raccoon: loose(INSIDE) })
    const place = { x: INSIDE.x, y: INSIDE.y + 1.5 * TILE }
    return {
      ...start,
      doors: { ...start.doors, [FRONT]: isOpen },
      players: [{ id: "ann", place }],
    }
  }

  it("is herded out of the open front door, and is gone for good", () => {
    const states = until(herded(true), (state) => !state.raccoon)
    expect(
      states.some(({ raccoon }) => raccoon && isInStreet(world, raccoon.place)),
    ).toBe(true)
    const said = states.flatMap(({ players }) => players[0].said?.choice ?? [])
    expect(said).toContain("andStayOut")
  })

  it("stays in while the front door is shut, and the player says what it takes", () => {
    let state: GameState = herded(false)
    const said = new Set<string | undefined>()
    for (let i = 0; i < 200; i += 1) {
      state = tick(world, state, {})
      said.add(state.players[0].said?.choice)
      expect(isInStreet(world, raccoonOf(state).place)).toBe(false)
    }
    expect(said).toContain("openForRaccoon")
  })

  it("leaves by itself in the evening, whatever is shut and whoever is about", () => {
    const evening = 2 * DAY + RULES.leavesAt
    const { guestDestination } = world.guestRooms[ROOM]
    const start = at(
      quiet({ raccoon: loose(guestDestination, { loot: 2 }) }),
      evening,
    )
    const states = until(start, (state) => !state.raccoon, 300)
    expect(states.at(-1)!.doors[FRONT]).toBe(true)
  })

  it("is gone by night", () => {
    const night = fridayNight(world)
    const start = { ...night, raccoon: loose(INSIDE) }
    const players = start.players.map((each) => ({ ...each, inBed: 0 }))
    expect(tick(world, { ...start, players }, {}).raccoon).toBeUndefined()
  })

  it("does the same with nobody playing, and in the same game", () => {
    const start = quiet({ raccoon: loose(INSIDE, { loot: 3 }) })
    const away = start.players.map((each) => ({ ...each, away: true as const }))
    const [one, other] = [0, 1].map(() =>
      until({ ...start, players: away }, ({ raccoon }) => raccoon?.loot === 0),
    )
    expect(one.at(-1)).toEqual(other.at(-1))
  })

  it("is kept by a save", () => {
    const { guestDestination: place } = world.guestRooms[ROOM]
    const raccoon = loose(place, { loot: 2, does: "opens" })
    const state = quiet({ raccoon })
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toEqual({ ok: true, state })
    const wrong = { ...state, raccoon: { ...raccoon, loot: RULES.holds + 1 } }
    expect(stateOf(wrong, world)).toBeNull()
  })

  it("comes only once at a time", () => {
    const start = quiet({ raccoon: loose(FAR) })
    expect(bringRaccoon(world, start, CONFIG)).toBe(start)
  })
})

describe("a guest who sees the raccoon", () => {
  const { hallwayEntrance, guestDestination } = world.guestRooms[ROOM]
  const seen = (place: Place) => {
    const start = quiet()
    const guest = createGame(world, { seed: 1, players: ["ann"] }).guests.find(
      ({ room }) => room === ROOM,
    )!
    const { doing: _, busyUntil: __, ...up } = outOfBed(guest)
    void [_, __]
    const walks = {
      ...{ ...up, ...awakeSince(NOON - HOUR), plan: "comeBack" as const },
      ...{ place: hallwayEntrance, checksOut: 5 },
    }
    const raccoon = loose(place, { sits: 40 })
    const keys = { ...start.keys, [ROOM]: { kind: "guest", id: guest.id } }
    const state = { ...start, raccoon, guests: [walks], keys } as GameState
    return tick(world, state, {}).guests[0]
  }

  it("shouts how to be rid of it, and minds it once", () => {
    const guest = seen({ x: hallwayEntrance.x - TILE, y: hallwayEntrance.y })
    expect(guest.says?.line).toBe("sawRaccoon")
    expect(stayOf(guest)?.reasons).toContain("sawRaccoon")
  })

  it("has to be in the same room", () => {
    expect(seen(guestDestination).sawRaccoon).toBeUndefined()
  })
})

describe("the day of the raccoon", () => {
  const { raccoon: rules, fromDay } = CONFIG.troubles
  it("comes now and then, by day, with nothing else wrong", () => {
    let state = createGame(world, { seed: 3, players: ["ann"] })
    const days = Array.from({ length: 300 }, (_, i) => {
      state = at(state, (fromDay + i) * DAY + CONFIG.newDay + 1)
      state = { ...state, ...stepTroubles(world, state, CONFIG) }
      return state.troubles
    })
    const all = days.filter(({ raccoonAt }) => raccoonAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.5)
    expect(share).toBeLessThan(rules.percent * 1.6)
    for (const { raccoonAt, day, rain, mouseAt } of all) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      const comes = raccoonAt! - day * DAY
      expect(comes).toBeGreaterThanOrEqual(rules.comes.from)
      expect(comes).toBeLessThan(rules.comes.to)
    }
  })

  it("must be the day it is drawn for, and not one with a mouse", () => {
    const state = quiet({ troubles: { random: 1, day: 2, raccoonAt: NOON } })
    expect(stateOf(state, world)).toBe(state)
    for (const wrong of [{ raccoonAt: NOON + DAY }, { mouseAt: NOON }]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })
})
