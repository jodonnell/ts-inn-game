import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { lampTapOf } from "@/src/sim/bats"
import { scatterKeys } from "@/src/sim/oldKeys"
import { floorOf } from "@/src/sim/scurrying"
import { startSleepwalk } from "@/src/sim/sleepwalking"
import { isClosed } from "@/src/sim/openRooms"
import { isWithin } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { closetOf } from "@/src/sim/washer"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn, playUntil } from "./sallysDay"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { beforeWalk, walkerOf } from "./sleepwalkNight"

/*
 * The junk cellar, in front of the supply closet: see cellar.ts.
 */

const CELLAR = world.cellar!
const [door] = world.rooms[CELLAR].doors
/** In the closet, right before its door. */
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]

const inn = (day: number): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  players: [{ id: "ann", place: beforeDoor }],
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

const { opensOn } = CONFIG.cellar

describe("the cellar", () => {
  it("is off the supply closet, with one door, and is no guest room", () => {
    expect(world.rooms[CELLAR].doors).toHaveLength(1)
    expect(door.to.room).toBe(closetOf(world))
    expect(door.doorway).toBeDefined()
    expect(Object.keys(world.guestRooms)).not.toContain(CELLAR)
  })

  it("lies lower than its door, with stairs down that take some two seconds with an armful", () => {
    const { descent, markers } = world.rooms[CELLAR]
    const { landing, steps } = descent!
    expect(isWithin(markers.entrance, landing)).toBe(true)
    const walks = (moveX: 1 | -1, from: Place) => {
      let state: GameState = {
        ...inn(opensOn),
        players: [{ id: "ann", place: from }],
        luggage: { "suitcase-1-guest-1": { kind: "carried", by: "ann" } },
      }
      let count = 0
      const isThere = ({ x }: Place) =>
        moveX > 0 ? x > steps.x + steps.width : x < steps.x
      while (!isThere(state.players[0].place)) {
        state = tick(world, state, { ann: { ...NO_INPUT, moveX } })
        count += 1
        if (count > 200) throw new Error("They don't get there")
      }
      return {
        at: state.players[0].place,
        seconds: count / CONFIG.stepsPerSecond,
      }
    }
    const down = walks(1, markers.entrance)
    const up = walks(-1, down.at)
    expect(down.seconds).toBeLessThan(2.5)
    expect(up.seconds).toBeGreaterThan(1)
    expect(up.seconds).toBeLessThan(3)
  })

  it("is open for good from the morning on which it opens, which is Saturday's", () => {
    expect(opensOn).toBe(1)
    const begins = opensOn * DAY + CONFIG.newDay
    const isShutAt = (minutes: number) => {
      const state = at(inn(opensOn), minutes)
      expect(stateOf(state, world)).toBe(state)
      return isClosed(world, state, CELLAR)
    }
    expect(isShutAt(begins - 1)).toBe(true)
    for (const later of [0, HOUR, DAY, 9 * DAY])
      expect(isShutAt(begins + later)).toBe(false)
  })

  it("has a door that any player opens from then on, from both sides", () => {
    const inside = world.rooms[CELLAR].markers.entrance
    for (const place of [beforeDoor, inside]) {
      const state = {
        ...inn(opensOn),
        players: ["ann", "bob"].map((id) => ({ id, place })),
      }
      expect(stateOf(state, world)).toBe(state)
      const press = { ...NO_INPUT, interactPressed: true }
      for (const id of ["ann", "bob"]) {
        const next = frozenTick(world, state, { [id]: press })
        expect(next.doors[door.id]).toBe(true)
        expect(stateOf(next, world)).toBe(next)
      }
    }
  })

  it("is shut on the first day, and nobody can open its door", () => {
    const state = inn(0)
    expect(stateOf(state, world)).toBe(state)
    expect(isClosed(world, state, CELLAR)).toBe(true)
    expect(tapOf(state)?.kind).not.toBe("door")
  })

  it("has nobody in it, nor its door open, while it is shut", () => {
    const state = inn(0)
    const place = world.rooms[CELLAR].markers.entrance
    const inside = { ...state, players: [{ id: "ann", place }] }
    expect(stateOf(inside, world)).toBeNull()
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("has nothing in it to sweep, to mend or to pick up", () => {
    const { webs, boards, litter, fixtures, bin } = world.rooms[CELLAR]
    expect([webs ?? [], boards ?? [], litter, fixtures].flat()).toEqual([])
    expect(bin).toBeUndefined()
    const { doors } = createGame(world, { seed: 1, players: ["ann"] })
    expect(doors[door.id] ?? false).toBe(false)
  })
})

describe("nobody but players", () => {
  const { entrance } = world.rooms[CELLAR].markers
  const middle = middleOf(world.rooms[CELLAR].floors[0])
  const isDown = (place: Parameters<typeof roomAt>[1]) =>
    roomAt(world, place) === CELLAR
  const day = Math.max(opensOn, CONFIG.maid.firstDay)
  const open = { ...emptyInn(day, 12 * HOUR) }
  const wide = { ...open, doors: { ...open.doors, [door.id]: true } }

  it("goes down to clean, whatever players have left there", () => {
    const lying = { kind: "floor", x: middle.x, y: middle.y } as const
    const size = { width: 2400, height: 1200 }
    const [rubbish] = Object.keys(open.litter)
    const start: GameState = {
      ...wide,
      mud: [{ id: "mud", ...middle, ...size, work: 0 }],
      litter: { ...open.litter, [rubbish]: lying },
      linen: { "linen-1": { ...lying, is: "used" } },
    }
    const states = playUntil(start, minutesOf(start) + 3 * HOUR)
    expect(states.some(({ maid }) => maid.here)).toBe(true)
    for (const state of states)
      expect(state.maid.here && isDown(state.maid.here.place)).not.toBe(true)
    // There it is still.
    const { mud, linen } = states.at(-1)!
    expect(mud).toHaveLength(1)
    expect(linen["linen-1"]).toMatchObject(lying)
  })

  it("runs or flies there, nor through its door", () => {
    const { cells, cellAt } = floorOf(world, CONFIG)
    expect(cells.some(({ room, at }) => room === CELLAR || isDown(at))).toBe(
      false,
    )
    expect(cells.some((cell) => cell.door === door.id)).toBe(false)
    // What is after somebody down there gets as far as the door.
    for (const place of [entrance, middle]) {
      const { at: end, room } = cells[cellAt(place)]
      expect(room).toBe(door.to.room)
      expect(distance(end, beforeDoor)).toBeLessThan(CONFIG.unitsPerTile)
    }
  })

  it("has to look for a key there", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { oldKeys } = scatterKeys(world, open, CONFIG, seed)
      for (const key of Object.values(oldKeys))
        expect(key.kind === "floor" && isDown(key)).toBe(false)
    }
  })

  it("follows a player down there in their sleep", () => {
    const config = {
      ...CONFIG,
      cellar: { ...CONFIG.cellar, opensOn: 0 },
      // However far off they are
      sleepwalk: { ...CONFIG.sleepwalk, followTiles: 9 },
    }
    const night = startSleepwalk(world, beforeWalk(entrance), config)
    let state: GameState = {
      ...night,
      guests: night.guests.map((guest) =>
        guest === walkerOf(night) ? { ...guest, place: beforeDoor } : guest,
      ),
      doors: { ...night.doors, [door.id]: true },
    }
    expect(walkerOf(state)).toBeDefined()
    for (let i = 0; i < 20 * CONFIG.stepsPerSecond; i += 1) {
      state = tick(world, state, {}, config)
      expect(state.guests.some(({ place }) => isDown(place))).toBe(false)
    }
  })

  it("is let out by its bulb, which no bat sees", () => {
    const bat = {
      flies: { place: beforeDoor, random: 1, sits: 1 },
      dark: [],
    } as unknown as GameState["bat"]
    const [{ x, y }] = world.rooms[CELLAR].lamps
    const under = { x, y: y + CONFIG.unitsPerTile }
    expect(lampTapOf(world, { bat }, under, CONFIG)).toBeNull()
  })
})
