import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, roomAt, type Rect } from "@/src/sim/world"
import { until } from "./saturday"

const { mudPatches, hallMud } = CONFIG
const LOBBY = roomAt(world, world.desk)
const ROOMS = Object.keys(world.guestRooms)
const HALLWAY = roomAt(world, world.guestRooms[ROOMS[0]].hallwayEntrance)

const roomsOf = ({ mud }: Pick<GameState, "mud">) =>
  mud.map((patch) => roomAt(world, middleOf(patch)))

const isOverlapping = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

/** A new game with only the walk-in in it, and their mud cleaned up. */
const cleaned = (change: Partial<Guest>): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
  const leaks = Object.fromEntries(
    Object.keys(game.leaks).map((room) => [room, "fixed" as const]),
  )
  const guests = [{ ...game.guests[0], ...change }]
  return { ...game, leaks, guests, mud: [], report: null }
}
const isThere = ({ guests: [guest] }: GameState) =>
  guest.plan !== "walk" && guest.plan !== "comeBack"
/** All they leave from the desk to their room. */
const walksTo = (room: string, change: Partial<Guest>) =>
  until(world, cleaned({ plan: "walk", room, ...change }), isThere).at(-1)!
/** All they leave from the front door to their room. */
const comesBackTo = (room: string, change: Partial<Guest>) =>
  until(
    world,
    cleaned({
      ...{ plan: "comeBack", place: world.wayOut!, room, wet: true },
      ...{ sinceMud: 0, ...change },
    }),
    isThere,
  ).at(-1)!

describe("who comes in from the rain", () => {
  const games = Array.from(
    { length: 800 },
    (_, seed) => createGame(world, { seed, players: ["ann"] }).guests[0],
  )
  const inHall = games.flatMap(({ hallMud }) => hallMud ?? [])

  it("seldom has any mud left for the hallway", () => {
    const share = inHall.length / games.length
    expect(share).toBeGreaterThan(0.6 / hallMud.oneIn)
    expect(share).toBeLessThan(1.5 / hallMud.oneIn)
  })

  it("leaves it anywhere along the way, which varies", () => {
    const { from, to } = hallMud.along
    const middle = (from + to) / 2
    expect(inHall.every((at) => at >= from && at < to)).toBe(true)
    expect(inHall.some((at) => at < middle)).toBe(true)
    expect(inHall.some((at) => at >= middle)).toBe(true)
  })
})

describe.each(ROOMS)("a wet guest on their way to %s", (room) => {
  const { from, to } = hallMud.along

  it("leaves all of their mud in the lobby, most often", () => {
    const state = comesBackTo(room, { mudLeft: mudPatches })
    expect(roomsOf(state)).toEqual(Array(mudPatches).fill(LOBBY))
    expect(state.guests[0]).not.toHaveProperty("mudLeft")
  })

  it.each([from, Math.round((from + to) / 2), to - 1])(
    "leaves one patch in the hallway, %i percent along it",
    (percent) => {
      const state = walksTo(room, { hallMud: percent })
      expect(roomsOf(state)).toEqual([HALLWAY])
      expect(state.guests[0]).not.toHaveProperty("hallMud")
      // The same for who comes back, after what they leave in the lobby
      const back = comesBackTo(room, { mudLeft: mudPatches, hallMud: percent })
      expect(roomsOf(back)).toEqual([...Array(mudPatches).fill(LOBBY), HALLWAY])
    },
  )

  it("leaves it further on the further along it is", () => {
    const farOf = (percent: number) => {
      const [patch] = walksTo(room, { hallMud: percent }).mud
      const { x, y } = world.guestRooms[room].hallwayEntrance
      const middle = middleOf(patch)
      return Math.hypot(middle.x - x, middle.y - y)
    }
    expect(farOf(from)).toBeGreaterThan(farOf(to - 1))
  })

  it("leaves none in a doorway, nor where nobody can clean it", () => {
    const { mud, doors } = [from, to - 1]
      .map((percent) =>
        comesBackTo(room, { mudLeft: mudPatches, hallMud: percent }),
      )
      .reduce((one, other) => ({ ...one, mud: [...one.mud, ...other.mud] }))
    const doorways = Object.values(world.rooms).flatMap(({ doors }) =>
      doors.flatMap(({ doorway }) => doorway ?? []),
    )
    for (const patch of mud) {
      expect(doorways.filter((each) => isOverlapping(patch, each))).toEqual([])
      const feet = {
        x: patch.x - CONFIG.mudPatch.x,
        y: patch.y - CONFIG.mudPatch.y,
      }
      expect(isStuckIn(world, doors, feet, CONFIG)).toBe(false)
      expect(isInReach(feet, patch, CONFIG)).toBe(true)
    }
  })
})

it("isn't left by who walks out again", () => {
  const toCome = { mudLeft: mudPatches, hallMud: hallMud.along.from }
  const [room] = ROOMS
  const { hallwayEntrance } = world.guestRooms[room]
  for (const change of [
    { plan: "leave", place: world.desk },
    { plan: "goOut", place: hallwayEntrance, room },
    { plan: "return", place: hallwayEntrance, room },
  ] as const) {
    const isDone = ({ guests: [guest] }: GameState) =>
      guest?.plan !== change.plan
    const states = until(world, cleaned({ ...toCome, ...change }), isDone)
    // They walked through the lobby.
    const rooms = states.flatMap(({ guests }) =>
      guests.map(({ place }) => roomAt(world, place)),
    )
    expect(rooms).toContain(LOBBY)
    expect(states.at(-1)!.mud).toEqual([])
  }
})
