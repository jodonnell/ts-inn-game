import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Web } from "@/src/sim/disrepair"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn } from "@/src/sim/jobs"
import { isInReach } from "@/src/sim/reach"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { findRoom, roomAt, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, HOUR } from "./saturday"

const { unitsPerTile: TILE } = CONFIG
const { workSteps, comesBack } = CONFIG.cobweb
const NOW = 12 * HOUR
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}
const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }
const start = createGame(world, { seed: 1, players: ["ann", "bob"] })

/** Everywhere in a room where somebody can stand. */
const spotsIn = (name: string): Place[] => {
  const room = world.rooms[name]
  const all: Place[] = []
  for (let x = room.x; x <= room.x + room.width; x += TILE / 4)
    for (let y = room.y; y <= room.y + room.height; y += TILE / 4)
      if (
        findRoom(world, { x, y }) === name &&
        !isStuck({ x, y }, room, CONFIG)
      )
        all.push({ x, y })
  return all
}
const tidy = (places: Record<string, Place>, change: Partial<GameState> = {}) =>
  at(
    {
      ...{ ...start, mud: [], guests: [] },
      phone: { ...start.phone, day: 0 },
      litter: Object.fromEntries(
        Object.keys(start.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      players: Object.entries(places).map(([id, place]) => ({ id, place })),
      ...change,
    },
    NOW,
  )
const holdAt = (state: GameState, player = state.players[0]) =>
  interactionsOf(world, state, player, CONFIG).hold
/** Where holding E sweeps this one. */
const spotFor = (name: string, { id }: Web) =>
  spotsIn(name).find((place) => holdAt(tidy({ ann: place }))?.id === id)!

const ROOM = "hallway"
const web = world.rooms[ROOM].webs!.find(({ kind }) => kind === "along")!
const BY_WEB = spotFor(ROOM, web)
const ELSEWHERE = world.desk
const hangs = (state: GameState, { id }: Web = web) =>
  jobsIn(world, state, ROOM, CONFIG).some((job) => job.id === id)
const run = (from: GameState, steps: number, inputs: (i: number) => Inputs) => {
  let state = from
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, inputs(i))
  return state
}
const sweep = (from: GameState, ids: readonly string[], steps: number) =>
  run(from, steps, (i) =>
    Object.fromEntries(ids.map((id) => [id, i === 0 ? PRESS : HOLD])),
  )

describe("a cobweb", () => {
  it("is swept away by who holds E long enough, and no other is", () => {
    const from = tidy({ ann: BY_WEB })
    expect(holdAt(from)).toMatchObject({ id: web.id, type: "web" })
    expect(hangs(sweep(from, ["ann"], workSteps - 1))).toBe(true)
    const swept = sweep(from, ["ann"], workSteps)
    expect(hangs(swept)).toBe(false)
    expect(holdAt(swept)?.id).not.toBe(web.id)
    const others = world.rooms[ROOM].webs!.filter(({ id }) => id !== web.id)
    expect(others.every((other) => hangs(swept, other))).toBe(true)
  })

  it("takes two half as long, and is as it was once it is left", () => {
    const both = tidy({ ann: BY_WEB, bob: BY_WEB })
    const steps = Math.ceil(workSteps / 2)
    expect(hangs(sweep(both, ["ann", "bob"], steps - 1))).toBe(true)
    expect(hangs(sweep(both, ["ann", "bob"], steps))).toBe(false)
    const from = tidy({ ann: BY_WEB })
    const begun = sweep(from, ["ann"], 5)
    expect(begun.webs).toEqual({ [web.id]: { work: 5 } })
    expect(run(begun, 5, () => ({})).webs).toEqual({})
  })

  it.each(Object.keys(world.rooms).filter((name) => world.rooms[name].webs))(
    "can be swept, each one of them in %s",
    (name) => {
      const places = spotsIn(name)
      // Those before it are gone, as one can't be got at past another.
      const left = world.rooms[name].webs!.filter((each) => {
        const webs = Object.fromEntries(
          world.rooms[name]
            .webs!.filter(({ id }) => id !== each.id)
            .map(({ id }) => [id, { backAt: 2 * NOW }]),
        )
        const boards = {}
        const near = places.filter((place) => isInReach(place, each, CONFIG))
        return !near.some(
          (place) =>
            holdAt(tidy({ ann: place }, { webs, ...boards }))?.id === each.id,
        )
      })
      expect(left).toEqual([])
    },
  )
})

describe("a cobweb that was swept", () => {
  const swept = sweep(tidy({ ann: BY_WEB }), ["ann"], workSteps)
  const goneOf = (state: GameState) => {
    const gone = state.webs[web.id]
    if (!("backAt" in gone)) throw new Error("It isn't gone")
    return gone.backAt
  }
  const away = { ...swept, players: [{ id: "ann", place: ELSEWHERE }] }

  it("is back after a day or two, by chance", () => {
    expect(comesBack.from).toBeGreaterThanOrEqual(MINUTES_PER_DAY)
    expect(comesBack.to).toBeLessThanOrEqual(2 * MINUTES_PER_DAY)
    const waits = Array.from({ length: 30 }, (_, random) => {
      const from = { ...tidy({ ann: BY_WEB }), random }
      return goneOf(sweep(from, ["ann"], workSteps)) - NOW
    })
    expect(new Set(waits).size).toBeGreaterThan(20)
    for (const wait of waits) {
      expect(wait).toBeGreaterThanOrEqual(comesBack.from)
      expect(wait).toBeLessThanOrEqual(comesBack.to)
    }
  })

  it("hangs there again from then on", () => {
    const before = run(at(away, goneOf(away) - 1), 1, () => ({}))
    expect(hangs(before)).toBe(false)
    const after = run(at(away, goneOf(away)), 1, () => ({}))
    expect(hangs(after)).toBe(true)
    expect(after.webs).toEqual({})
  })

  it("isn't back before the eyes of anybody in the room", () => {
    const watched = run(at(swept, goneOf(swept) + 60), 3, () => ({}))
    expect(roomAt(world, watched.players[0].place)).toBe(ROOM)
    expect(hangs(watched)).toBe(false)
    const left = { ...watched, players: away.players }
    expect(hangs(run(left, 1, () => ({})))).toBe(true)
  })

  it("is so in a save, and so is one that is being swept", () => {
    const begun = sweep(tidy({ ann: BY_WEB }), ["ann"], 5)
    for (const state of [swept, begun]) {
      const read = readSave(writeSave(state))
      expect(read.ok && read.state.webs).toEqual(state.webs)
    }
  })

  it("can only be one of the inn, and swept no more than there is to do", () => {
    const read = (webs: unknown) => stateOf({ ...swept, webs }, world)
    expect(read(swept.webs)).toEqual(swept)
    for (const webs of [
      { "web-nowhere-0": { backAt: 9 } },
      { [web.id]: { work: 0 } },
      { [web.id]: { work: workSteps } },
      { [web.id]: { work: 1, backAt: 9 } },
      { [web.id]: { backAt: -1 } },
      { [web.id]: {} },
      [],
    ])
      expect(read(webs), JSON.stringify(webs)).toBeNull()
  })
})

describe("sweeping", () => {
  const all = Object.keys(world.rooms).flatMap((name) =>
    spotsIn(name).map((place) => ({ name, place })),
  )

  it("is never in the way of a tap", () => {
    for (const { place } of all) {
      const ann = { id: "ann", place }
      const { tap, hold } = interactionsOf(
        ...([world, tidy({ ann: place }), ann, CONFIG] as const),
      )
      if (tap) expect(hold?.type, tap.kind).not.toBe("web")
    }
  })

  it("leaves a door a bit further off as easy to shut, by the same press", () => {
    const doors = Object.fromEntries(
      Object.keys(start.doors).map((id) => [id, true]),
    )
    const both = all.filter(({ place }) => {
      const state = tidy({ ann: place }, { doors })
      const { tap, hold } = interactionsOf(
        ...([world, state, state.players[0], CONFIG] as const),
      )
      return tap?.kind === "door" && tap.isFar && hold?.type === "web"
    })
    expect(both.length).toBeGreaterThan(0)
    const from = tidy({ ann: both[0].place }, { doors })
    const pressed = sweep(from, ["ann"], 2)
    expect(pressed.doors).not.toEqual(doors)
    expect(Object.values(pressed.webs)).toEqual([{ work: 1 }])
  })

  it("comes after any other job in reach", () => {
    const mud = [{ ...BY_WEB, id: "mud-a", width: 2400, height: 1200, work: 0 }]
    expect(holdAt(tidy({ ann: BY_WEB }, { mud }))?.type).toBe("mud")
  })

  it("doesn't take the press of who answers their guest", () => {
    const [guest] = start.guests
    const beside: Guest = { ...guest, place: BY_WEB }
    const state = tidy({ ann: BY_WEB }, { guests: [beside] })
    const talk = { guest: guest.id, line: "needsRoom", since: 0 } as const
    const talks = { ...state.players[0], talk }
    expect(holdAt(state, talks)).toBeNull()
  })
})
