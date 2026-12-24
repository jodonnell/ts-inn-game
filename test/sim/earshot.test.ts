import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, placeOf, type Place } from "@/src/sim/world"
import { inRoom } from "../places"
import { heardAt } from "@/src/sim/hearing"

const { unitsPerTile } = CONFIG
const { allTiles, noneTiles } = CONFIG.earshot

const allShut = Object.fromEntries(
  Object.values(innWorld.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, false]),
  ),
)
const allOpen = Object.fromEntries(Object.keys(allShut).map((id) => [id, true]))

/** Someone talking in the hallway, in front of room 3's door. */
const talker = placeOf(innWorld.rooms, {
  room: "hallway",
  marker: "room-3-door",
})
/** So many tiles along the hallway from them. */
const along = (tiles: number): Place => ({
  x: talker.x + tiles * unitsPerTile,
  y: talker.y,
})
const heard = (from: Place, doors = allShut) =>
  heardAt(innWorld, doors, from, talker, CONFIG)

describe("how much of what someone says is heard", () => {
  it("is all of it up to earshot's near end", () => {
    expect(heard(talker)).toBe(1)
    expect(heard(along(allTiles))).toBe(1)
  })

  it("is less the further away, down to nothing at its far end", () => {
    const middle = heard(along((allTiles + noneTiles) / 2))
    expect(middle).toBeCloseTo(1 / 2)
    expect(heard(along(noneTiles - 1))).toBeLessThan(middle)
    expect(heard(along(noneTiles - 1))).toBeGreaterThan(0)
    expect(heard(along(noneTiles))).toBe(0)
    expect(heard(along(noneTiles + 1))).toBe(0)
  })

  it("is nothing through a wall, but heard through an open door", () => {
    const inside = placeOf(innWorld.rooms, {
      room: "room-3",
      marker: "entrance",
    })
    expect(heard(inside)).toBe(0)
    expect(heard(inside, allOpen)).toBeGreaterThan(0)
  })

  it("is nothing from a room no open door joins to theirs", () => {
    const inRoom1 = inRoom("room-1", {
      x: 2 * unitsPerTile,
      y: 2 * unitsPerTile,
    })
    expect(heard(inRoom1, allOpen)).toBe(0)
  })
})

describe("how much of a song is heard", () => {
  const song = (from: Place, doors = allShut, line: LineId = "sings") =>
    heardAt(innWorld, doors, from, talker, CONFIG, line)
  const bed = middleOf(
    innWorld.rooms["manager-room"].furniture.find(
      ({ kind }) => kind === "bed",
    )!,
  )

  it("is far more than of talk, and less the further away", () => {
    const along = (tiles: number): Place => ({
      x: talker.x - tiles * unitsPerTile,
      y: talker.y,
    })
    expect(song(talker)).toBe(1)
    const far = song(along(2 * noneTiles))
    expect(far).toBeLessThan(1)
    expect(far).toBeGreaterThan(0.5)
  })

  it("comes through every shut door on the way, as far as the manager's bed", () => {
    const far = song(bed)
    expect(far).toBeGreaterThan(0.1)
    expect(far).toBeLessThan(0.5)
    expect(song(innWorld.desk)).toBeGreaterThan(far)
    expect(song(bed, allOpen)).toBeGreaterThan(song(innWorld.desk))
  })

  it("is much less of one that is sung softly", () => {
    const softly = song(talker, allShut, "singsSoftly")
    expect(softly).toBeLessThan(0.6)
    expect(softly).toBeGreaterThan(0.2)
  })
})
