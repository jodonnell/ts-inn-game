import { afterAll, describe, expect, it } from "vitest"
import { Box3, Mesh, Vector3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { streamThrough } from "@/src/render/flood"
import { toSpace } from "@/src/shared/render/space"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { still } from "./still"

const { firstDay, startMinute, toilet, stepsPerSecond } = CONFIG
const game = createGame(inn, { seed: 1, players: ["ann"] })
const guest = game.guests[0]
const ROOM = "room-3"
const { hallwayEntrance, interiorEntrance } = inn.guestRooms[ROOM]
const bathroomOf = (room: string) =>
  inn.rooms[inn.guestRooms[room].bathroom!].floors[0]
const IN_BATHROOM = middleOf(bathroomOf(ROOM))
const SINCE =
  (game.playFrom ?? 0) + stepsIn(firstDay.pileUp + 1 - startMinute, CONFIG)

/** So long after the toilet of that room ran over, which was worked on for so long. */
const flooded = (
  place: Place,
  work = 0,
  seconds = 20,
  room = ROOM,
): GameState => ({
  ...game,
  ...{ playFrom: game.playFrom ?? 0, mud: [] },
  step: SINCE + Math.round(seconds * stepsPerSecond),
  players: [{ id: "ann", place }],
  guests: [
    {
      ...{ ...guest, room, plan: "stay", doing: "reading" },
      place: inn.guestRooms[room].guestDestination,
      wants: { what: "toilet", since: SINCE, ...(work > 0 && { work }) },
    },
  ],
})

const built = createInnScene(inn)
afterAll(() => built.dispose())
/** All water that is seen: that of a name, or the sheet on the floor of the bathroom. */
const waterIn = (state: GameState, name = "flood", isCalm = false) => {
  built.show(still(state), "ann", isCalm)
  built.scene.updateMatrixWorld()
  const found: Object3D[] = []
  built.scene.traverseVisible((each) => {
    if (each.name === name) found.push(each)
  })
  return found.map((each) => new Box3().setFromObject(each))
}

describe("a blocked toilet", () => {
  const seenIn = (state: GameState) => {
    built.show(still(state), "ann")
    let isSeen = false
    built.scene.traverseVisible(({ name }) => {
      if (name === `blocked toilet of ${ROOM}`) isSeen = true
    })
    return isSeen
  }
  const [guest] = flooded(IN_BATHROOM).guests
  const { wants: _, ...content } = guest
  void _
  const calm = { ...flooded(IN_BATHROOM), step: SINCE + 20, guests: [content] }

  it("is seen to be, with a sign over it, until it is plunged", () => {
    const later = { ...guest, wants: { what: "toilet", since: SINCE } } as const
    expect(seenIn({ ...calm, guests: [later] })).toBe(true)
    expect(seenIn(calm)).toBe(false)
  })

  it("is so too if somebody else than its guest has blocked it", () => {
    const clogged = { [ROOM]: 0 }
    const troubles = { ...calm.troubles, clogged }
    expect(seenIn({ ...calm, troubles })).toBe(true)
  })
})

describe("a flooded bathroom", () => {
  it("has water over its whole floor, to the walls, and over people's feet", () => {
    for (const room of Object.keys(inn.guestRooms)) {
      const floor = bathroomOf(room)
      const [sheet] = waterIn(flooded(middleOf(floor), 0, 20, room))
      const [start, end] = [
        toSpace(floor),
        toSpace({ x: floor.x + floor.width, y: floor.y + floor.height }),
      ]
      expect(sheet.min.x, room).toBeLessThanOrEqual(start.x)
      expect(sheet.min.z).toBeLessThanOrEqual(start.z)
      expect(sheet.max.x).toBeGreaterThanOrEqual(end.x)
      expect(sheet.max.z).toBeGreaterThanOrEqual(end.z)
      expect(sheet.max.y).toBeGreaterThan(0.08)
      // It is still an inch, more or less, and no pool.
      expect(sheet.max.y).toBeLessThan(0.3)
    }
  })

  it("has less and less of it as the toilet is worked on, and none at the end", () => {
    const works = [0, 0.25, 0.5, 0.75, 0.99].map((share) =>
      Math.floor(share * toilet.floodSteps),
    )
    const heights = works.map(
      (work) => waterIn(flooded(IN_BATHROOM, work))[0].max.y,
    )
    expect(heights).toEqual(heights.toSorted((one, other) => other - one))
    expect(new Set(heights).size).toBe(works.length)
    const dry = { ...flooded(IN_BATHROOM), guests: [] }
    for (const name of ["flood", "seep", "spill", "stream"])
      expect(waterIn(dry, name)).toEqual([])
  })

  it("runs over the rim of its toilet, and nowhere else", () => {
    const [spill, ...others] = waterIn(flooded(IN_BATHROOM), "spill")
    expect(others).toEqual([])
    const { x, y, width, height } = inn.rooms[
      inn.guestRooms[ROOM].bathroom!
    ].furniture.find(({ kind }) => kind === "toilet")!
    const [start, end] = [
      toSpace({ x, y }),
      toSpace({ x: x + width, y: y + height }),
    ]
    expect(spill.min.x).toBeGreaterThan(start.x)
    expect(spill.max.x).toBeLessThan(end.x)
    expect(spill.min.z).toBeGreaterThan(start.z)
    expect(spill.max.z).toBeLessThan(end.z + 0.2)
  })

  it("runs out under the door to the hallway, less as the level goes down", () => {
    const doorway = inn.rooms.hallway.markers[`${ROOM}-door`]
    const sizeOf = (work: number) => {
      const seeps = waterIn(flooded(hallwayEntrance, work), "seep")
      expect(seeps).toHaveLength(1)
      const [{ min, max }] = seeps
      // On the side of the hallway only, right at the door
      expect(min.z).toBeLessThan(toSpace(hallwayEntrance).z)
      expect(Math.abs((min.x + max.x) / 2 - toSpace(doorway).x)).toBeLessThan(1)
      return (max.x - min.x) * (max.z - min.z)
    }
    expect(sizeOf(0)).toBeGreaterThan(sizeOf(toilet.floodSteps / 2))
    expect(sizeOf(toilet.floodSteps / 2)).toBeGreaterThan(0.1)
    // And under that of the bathroom into the room
    const inRoom = waterIn(flooded(interiorEntrance), "stream")
    expect(inRoom.length).toBeGreaterThan(0)
  })

  it("runs on through the room, from the door of the bathroom to that of the hallway", () => {
    const streamOf = (room: string, work = 0) => {
      const { interiorEntrance: place } = inn.guestRooms[room]
      return waterIn(flooded(place, work, 20, room), "stream")
    }
    for (const room of Object.keys(inn.guestRooms)) {
      const { hallwayEntrance: outside, bathroom } = inn.guestRooms[room]
      const [stream, ...others] = streamOf(room)
      expect(others, room).toEqual([])
      const doors = inn.rooms[room].doors.filter(({ to }) =>
        [roomAt(inn, outside), bathroom].includes(to.room),
      )
      expect(doors).toHaveLength(2)
      // Right up to both doors, as wide as people are at least
      for (const door of doors) {
        const { x, z } = toSpace(middleOf(door))
        const near = stream.clone().expandByScalar(0.3)
        expect(near.containsPoint(new Vector3(x, stream.min.y, z)), room).toBe(
          true,
        )
      }
    }
    // And none of it once it is gone
    expect(
      waterIn({ ...flooded(interiorEntrance), guests: [] }, "stream"),
    ).toEqual([])
  })

  it("goes round what stands in the room on its way", () => {
    for (const room of Object.keys(inn.guestRooms)) {
      const { furniture } = inn.rooms[room]
      const way = streamThrough(inn, room, CONFIG)
      // As many corners as the graphics card is told of
      expect(way.length, room).toBeLessThanOrEqual(10)
      for (const { x, y } of way)
        for (const thing of furniture)
          expect(
            x > thing.x &&
              x < thing.x + thing.width &&
              y > thing.y &&
              y < thing.y + thing.height,
            `${room}: ${thing.kind}`,
          ).toBe(false)
    }
  })

  it("isn't there where a toilet is only blocked, as on other days", () => {
    const state = flooded(IN_BATHROOM)
    const later = stepsIn(24 * 60, CONFIG)
    const wants = { what: "toilet", since: SINCE + later } as const
    const other = {
      ...{ ...state, step: state.step + later },
      guests: state.guests.map((each) => ({ ...each, wants })),
    }
    for (const name of ["flood", "seep", "spill", "stream"])
      expect(waterIn(other, name)).toEqual([])
  })
})

it("has no shadow of its own, and is there for the graphics card from the start", () => {
  waterIn(flooded(IN_BATHROOM))
  const all: Mesh[] = []
  built.scene.traverse((each) => {
    if (
      each instanceof Mesh &&
      ["flood", "seep", "spill", "stream"].includes(each.name)
    )
      all.push(each)
  })
  expect(all.length).toBeGreaterThan(2)
  for (const mesh of all) {
    expect(mesh.castShadow).toBe(false)
    expect(mesh.frustumCulled).toBe(false)
  }
})
