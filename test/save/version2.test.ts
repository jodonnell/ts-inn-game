import { describe, expect, it } from "vitest"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { isStuck } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { inRoom } from "../places"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import { inOneInn } from "./inOneInn"
import { saidAnew } from "./saidAnew"
import saves from "./version2.json"

/*
 * Games saved by version 2, the last in which each room was a map of its own,
 * just as it wrote them. Never change them: people still have such ones.
 */

const MINUTE = 60 * CONFIG.stepsPerSecond

describe.each(Object.entries(saves))("a game of version 2, %s", (_, save) => {
  const read = readSave(JSON.stringify(save))

  it("still opens, with everyone and all mud where they were in the inn", () => {
    expect(read).toEqual({
      ok: true,
      state: saidAnew(inOneInn(save.state)),
      ...("game" in save && { game: save.game }),
    })
  })

  it("goes on for a minute", () => {
    let now = (read.ok ? read.state : null) as GameState
    for (let i = 0; i < MINUTE; i += 1) {
      now = frozenTick(innWorld, now)
      expect(stateOf(now, innWorld)).toBe(now)
    }
  })
})

it("has saves of version 2 with mud, and with people in every room", () => {
  const all = Object.values(saves).map(({ state }) => state)
  expect(all.some(({ mud }) => mud.length > 0)).toBe(true)
  const rooms = new Set(
    all.flatMap(({ players, guests }) =>
      [...players, ...guests].map(({ place }) => place.map),
    ),
  )
  expect([...rooms].sort()).toEqual([
    "hallway",
    "lobby",
    "manager-room",
    "room-1",
    "room-2",
  ])
})

it("moves whoever stood where something is now to the nearest free spot", () => {
  const save = saves["alone, as the report is read"]
  // Where a cabinet of the hallway stands now, by the old window
  const was = { map: "hallway", x: 11.5 * 3200, y: 6.7 * 3200 }
  const [player] = save.state.players
  const players = [{ ...player, place: was }]
  const read = readSave(
    JSON.stringify({ ...save, state: { ...save.state, players } }),
  )
  if (!read.ok) throw new Error(read.problem)
  const { place } = read.state.players[0]
  const there = inRoom("hallway", { x: was.x, y: was.y })
  expect(isStuck(there, innWorld.rooms.hallway, CONFIG)).toBe(true)
  expect(isStuck(place, innWorld.rooms.hallway, CONFIG)).toBe(false)
  expect(roomAt(innWorld, place)).toBe("hallway")
  expect(Math.hypot(place.x - there.x, place.y - there.y)).toBeLessThan(3200)
})
