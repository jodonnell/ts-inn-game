import { describe, expect, it } from "vitest"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { roomAt, type World } from "@/src/sim/world"
import { frozenTick } from "../sim/frozen"
import { AT_VERSION_4, innOfVersion4, innWith, movedInto } from "./movedInn"
import saves from "./version4.json"

/*
 * Games saved by version 4, the last that kept places in the inn and not by
 * room, just as it wrote them. Never change them: people still have such ones.
 */

const MINUTE = 60 * CONFIG.stepsPerSecond

type Save = (typeof saves)[keyof typeof saves]

const open = (save: Save, world: World = innWorld) => {
  const read = readSave(JSON.stringify(save), { world })
  if (!read.ok) throw new Error(`It doesn't open: ${read.problem}`)
  return read.state
}

/** The room each player, and then each guest, is in. */
const roomsOf = (world: World, { players, guests }: GameState) =>
  [...players, ...guests].map(({ place }) => roomAt(world, place))

/**
 * Whoever stood in a doorway: a read moves them now as if they were stuck in
 * the wall, to the nearest spot of the same room they can stand on.
 */
const isInDoorway = (place: GameState["players"][number]["place"]) =>
  isStuck(place, innOfVersion4.rooms[roomAt(innOfVersion4, place)], CONFIG)

/** Each room moved far from the others by itself, out of everybody's way. */
const FAR = 100

describe.each(Object.entries(saves))("a game of version 4, %s", (_, save) => {
  const saved = save.state as GameState

  it("still opens, with everybody and all mud in the same spot of the same room", () => {
    const state = open(save)
    const expected = movedInto(innOfVersion4, innWorld, saved)
    const where = (state: GameState) =>
      [...state.players, ...state.guests].map(({ place }, index) =>
        isInDoorway([...saved.players, ...saved.guests][index].place)
          ? roomAt(innWorld, place)
          : place,
      )
    expect(where(state)).toEqual(where(expected))
    const { players: _, guests: __, ...rest } = state
    void [_, __]
    expect({ ...rest, players: [], guests: [] }).toEqual({
      ...expected,
      players: [],
      guests: [],
    })
  })

  it.each(Object.keys(AT_VERSION_4))(
    "has everybody and all mud in the room they were in, once %s alone has moved",
    (room) => {
      const at = AT_VERSION_4[room]
      const world = innWith({
        ...AT_VERSION_4,
        [room]: { ...at, y: at.y + FAR },
      })
      const state = open(save, world)
      expect(roomsOf(world, state)).toEqual(roomsOf(innOfVersion4, saved))
      expect(state.mud).toEqual(movedInto(innOfVersion4, world, saved).mud)
    },
  )

  it("goes on for a minute", () => {
    let now = open(save)
    for (let i = 0; i < MINUTE; i += 1) {
      now = frozenTick(innWorld, now)
      expect(stateOf(now, innWorld)).toBe(now)
    }
  })
})

it.each<[string, (x: number) => unknown]>([
  ["nothing", () => null],
  ["a text", String],
  ["no whole number", (x) => x + 0.5],
])("refuses one with a place across the inn that is %s", (_, change) => {
  const save = Object.values(saves)[0]
  const [player, ...others] = save.state.players
  const place = { ...player.place, x: change(player.place.x) }
  const players = [{ ...player, place }, ...others]
  const text = JSON.stringify({ ...save, state: { ...save.state, players } })
  expect(readSave(text)).toEqual({ ok: false, problem: "damaged" })
})

it("has saves of version 4 with mud, and somebody in a doorway on either side", () => {
  const all = Object.values(saves).map(({ state }) => state as GameState)
  expect(all.some(({ mud }) => mud.length > 0)).toBe(true)
  const inDoorways = all.flatMap(({ players, guests }) =>
    [...players, ...guests]
      .filter(({ place }) => isInDoorway(place))
      .map(({ place }) => roomAt(innOfVersion4, place)),
  )
  expect(new Set(inDoorways)).toEqual(
    new Set(["hallway", "room-2", "manager-room"]),
  )
})
