import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { laterDay } from "@/src/sim/laterDay"
import { awaitPercy } from "@/src/sim/percy"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { isTrevorOut } from "@/src/sim/trevor"
import { distance, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { trevorsDay } from "./trevorsDay"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"

const TILE = CONFIG.unitsPerTile
const start = trevorsDay(["ann", "bob"])
const percyIn = ({ guests }: GameState) =>
  guests.find(({ named }) => named === "percy")!
const ROOM = percyIn(start).room!
const { hallwayEntrance: FRONT, interiorEntrance: INSIDE } =
  world.guestRooms[ROOM]
const LOBBY = roomAt(world, world.desk)
const later = (state: GameState, hours = 3) => ({
  latest: minutesOf(state) + hours * HOUR,
})
const placeOf = ({ trevor }: GameState): Place => {
  if (typeof trevor !== "object") throw new Error("He isn't out")
  return trevor.place
}
const goOn = (state: GameState, steps: number, inputs: Inputs = {}) => {
  const states = [state]
  for (let i = 0; i < steps; i += 1)
    states.push(frozenTick(world, states.at(-1)!, inputs))
  return states
}
/** With Ann and Trevor at these places, and Bob where he was. */
const having = (state: GameState, ann: Place, trevor: Place): GameState => ({
  ...state,
  players: [{ id: "ann", place: ann }, state.players[1]],
  trevor: { place: trevor, random: 1, sits: 1 },
})
const beside = ({ x, y }: Place, tiles: number) => ({ x: x + tiles * TILE, y })

const escaping = until(world, start, isTrevorOut, later(start))
const out = escaping.at(-1)!

describe("Trevor, the mouse of the magician", () => {
  it("gets out a little after Percy has settled in, who runs after him", () => {
    expect(isTrevorOut(start)).toBe(false)
    const percy = percyIn(out)
    expect(percy).toMatchObject({
      ...{ doing: "panics", says: { line: "trevorIsOut", since: out.step } },
    })
    const [door] = world.rooms[ROOM].doors.filter(
      ({ to }) => to.room === roomAt(world, FRONT),
    )
    expect(out.doors[door.id]).toBe(true)
    const states = goOn(out, 200)
    expect(roomAt(world, percyIn(states.at(-1)!).place)).toBe(
      roomAt(world, FRONT),
    )
    expect(happinessOf(percyIn(states.at(-1)!))).toBe(happinessOf(percy))
  })

  it("makes for the lobby if the way there is open", () => {
    const doors = { ...start.doors, "hallway/lobby": true }
    const open = until(world, { ...start, doors }, isTrevorOut, later(start))
    const there = until(
      world,
      open.at(-1)!,
      (state) => roomAt(world, placeOf(state)) === LOBBY,
      later(open.at(-1)!),
    )
    expect(isTrevorOut(there.at(-1)!)).toBe(true)
  })

  it("is there in a state that is right, and in a save of it", () => {
    for (const state of [start, ...escaping.slice(-60), ...goOn(out, 100)])
      expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(out), { world })
    expect(read).toMatchObject({ ok: true, state: { trevor: out.trevor } })
    const lost = { ...out, trevor: { ...placeOf(out) } }
    expect(stateOf(lost, world)).toBeNull()
  })

  it("comes to who stands there, and sits up beside them", () => {
    const near = having(out, beside(FRONT, 3), beside(FRONT, 6))
    const states = goOn(near, 100)
    const { players, trevor } = states.at(-1)!
    expect(distance(placeOf(states.at(-1)!), players[0].place)).toBeLessThan(
      2 * TILE,
    )
    expect(trevor).not.toHaveProperty("way")
  })

  it("runs from who runs", () => {
    const near = having(out, beside(FRONT, 6), beside(FRONT, 4))
    const runs: Inputs = { ann: { ...NO_INPUT, moveX: -1, runs: true } }
    const [, , , after] = goOn(near, 3, runs)
    expect(after.trevor).toMatchObject({ flees: true })
    const walks: Inputs = { ann: { ...NO_INPUT, moveX: -1 } }
    for (const { trevor } of goOn(near, 10, walks))
      expect(trevor).not.toHaveProperty("flees")
  })

  it("follows who walks into Percy's room, who has him back and is delighted", () => {
    const near = having(out, FRONT, beside(FRONT, 1.5))
    const moveY = Math.sign(INSIDE.y - FRONT.y) as -1 | 1
    const states = until(world, near, ({ trevor }) => trevor === "home", {
      ...later(near),
      inputs: ({ players: [{ place }] }): Inputs =>
        Math.abs(place.y - FRONT.y) < 5 * TILE
          ? { ann: { ...NO_INPUT, moveY } }
          : {},
    })
    const home = states.at(-1)!
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const percy = percyIn(home)
    expect(roomAt(world, percy.place)).toBe(ROOM)
    expect(percy.says?.line).toBe("trevorIsHome")
    expect(reasonsOf(percy, CONFIG)).toEqual(["trevorHome"])
    expect(happinessOf(percy)).toBe(
      happinessOf(percyIn(out)) + CONFIG.stars.trevorHome,
    )
    const calm = until(
      world,
      home,
      (state) => percyIn(state).doing !== "calmsDown",
      later(home),
    ).at(-1)!
    expect(percyIn(calm).disturbed).toBeUndefined()
    // It happens once.
    for (const state of goOn(at(calm, minutesOf(calm) + HOUR), 1500))
      expect(state.trevor).toBe("home")
  })

  it("is gone for good once he is out in the street, and Percy is heartbroken", () => {
    const outside = having(out, beside(world.wayOut!, -8), world.wayOut!)
    const [, now] = goOn(
      { ...outside, trevor: { place: world.wayOut!, random: 1, sits: 1 } },
      1,
    )
    expect(percyIn(now)).toMatchObject({
      ...{ trevor: "gone", doing: "trembles" },
      says: { line: "trevorIsGone" },
    })
    expect(now.players.map(({ said }) => said?.choice)).toContain("andStayOut")
    expect(reasonsOf(percyIn(now), CONFIG)).toEqual(["trevorGone"])
    expect(happinessOf(percyIn(now))).toBe(
      happinessOf(percyIn(out)) + CONFIG.stars.trevorGone,
    )
    const states = until(
      world,
      now,
      (state) => percyIn(state).doing === "toBed",
      later(now),
    )
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    expect(states.at(-1)!.trevor).toBe("gone")
    expect(roomAt(world, percyIn(states.at(-1)!).place)).toBe(ROOM)
  })

  it("has found his way back by the next day if nobody has seen to him", () => {
    const night = at(out, 3 * DAY + CONFIG.newDay - 1)
    const next = until(
      world,
      night,
      ({ trevor }) => trevor === "home",
      later(night, 1),
    ).at(-1)!
    expect(percyIn(next).trevor).toBeUndefined()
  })

  it("frightens others as any mouse does, but not Percy", () => {
    const { named: _, ...percy } = percyIn(start)
    void _
    const other: Guest = {
      ...{ ...percy, id: "someone", plan: "comeBack", place: FRONT },
    }
    const { doing: __, ...walks } = other
    void __
    const both = having(out, beside(FRONT, 9), beside(FRONT, 2))
    const [, next] = goOn({ ...both, guests: [...both.guests, walks] }, 1)
    expect(next.guests.map(({ sawMouse }) => sawMouse)).toEqual([
      undefined,
      true,
    ])
  })

  it("brings Percy no second time", () => {
    const over = { ...start, guests: [], trevor: "home" as const }
    expect(awaitPercy(world, over)).toBe(over)
    expect(awaitPercy(world, { ...start, guests: [] }).troubles.named).toEqual([
      "percy",
    ])
  })

  it("gets out soon in a game begun to try it out", () => {
    const players = ["ann"]
    const game = laterDay(world, { seed: 1, players, event: "trevor" })
    expect(percyIn(game)).toBeDefined()
    expect(isTrevorOut(game)).toBe(false)
    const states = until(world, game, isTrevorOut, later(game))
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  })
})
