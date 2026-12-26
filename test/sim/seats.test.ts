import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isWithin } from "@/src/sim/reach"
import { innPlan, innWorld as world } from "@/src/sim/rooms"
import { takenSeats } from "@/src/sim/seats"
import { createGame } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, roomAt } from "@/src/sim/world"
import { buildWorld } from "@/src/sim/buildWorld"

const LOBBY = roomAt(world, world.desk)
const { seats } = world
const shut = Object.fromEntries(
  Object.values(world.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, false]),
  ),
)
const pieceOf = ({ id }: { id: string }) => {
  const [kind, number] = id.split("-")
  const pieces = world.rooms[LOBBY].furniture.filter(
    (piece) => piece.kind === kind,
  )
  return kind === "armchair" ? pieces[Number(number) - 1] : pieces[0]
}

describe("the seats of the lobby", () => {
  it("are one in each armchair, and two each on the sofa and at the games table", () => {
    const kinds = seats.map(({ kind }) => kind)
    const { furniture } = world.rooms[LOBBY]
    const count = (kind: string) =>
      furniture.filter((piece) => piece.kind === kind).length
    expect(count("armchair")).toBeGreaterThan(0)
    for (const [kind, each] of [
      ["armchair", 1],
      ["settee", 2],
      ["games", 2],
    ] as const)
      expect(kinds.filter((one) => one === kind)).toHaveLength(
        each * count(kind),
      )
    expect(new Set(seats.map(({ id }) => id)).size).toBe(seats.length)
  })

  it.each(seats.map((seat) => [seat.id, seat] as const))(
    "have %s in its furniture, with a place to stand right beside it",
    (_, seat) => {
      const { down, beside } = seat
      const piece = pieceOf(seat)
      expect(isWithin(down, piece)).toBe(true)
      expect(isStuckIn(world, shut, beside, CONFIG)).toBe(false)
      const far = Math.hypot(beside.x - down.x, beside.y - down.y)
      expect(far).toBeLessThan(1.5 * CONFIG.unitsPerTile)
      // Nobody waits at the desk or walks along it there.
      expect(isWithin(beside, world.counter!.front)).toBe(false)
    },
  )

  it("look the way their furniture does: at each other over the board", () => {
    const facing = (kind: string) =>
      seats.filter((seat) => seat.kind === kind).map((seat) => seat.facing)
    expect(facing("armchair").every((way) => way === "east")).toBe(true)
    expect(facing("settee")).toEqual(["south", "south"])
    const [one, other] = seats
      .filter(({ kind }) => kind === "games")
      .toSorted((a, b) => a.down.y - b.down.y)
    expect([one.facing, other.facing]).toEqual(["south", "north"])
  })

  it("leave out one that nobody could stand beside", () => {
    const { lobby } = innPlan.rooms
    const chair = lobby.furniture.findLast(({ kind }) => kind === "armchair")!
    const inFront = { x: chair.x + 1, y: chair.y, width: 1, height: 1 }
    const blocked = buildWorld({
      ...innPlan,
      rooms: {
        ...innPlan.rooms,
        lobby: {
          ...lobby,
          furniture: [...lobby.furniture, { ...inFront, kind: "plant" }],
        },
      },
    })
    expect(blocked.seats).toHaveLength(seats.length - 1)
  })

  it("are all somewhere else", () => {
    const spots = seats.map(({ down }) => `${down.x} ${down.y}`)
    expect(new Set(spots).size).toBe(seats.length)
    for (const { down } of seats) expect(roomAt(world, down)).toBe(LOBBY)
    // Two on the sofa have a side each of its middle.
    const sofa = world.rooms[LOBBY].furniture.find(
      ({ kind }) => kind === "settee",
    )!
    const [one, other] = seats.filter(({ kind }) => kind === "settee")
    const middle = middleOf(sofa)
    expect((one.down.x - middle.x) * (other.down.x - middle.x)).toBeLessThan(0)
  })
})

it("counts a seat as taken that is kept for somebody else", () => {
  const state = createGame(world, { seed: 1, players: ["ann"] })
  const [{ id }, other] = seats.filter(
    (seat) => !takenSeats(state).has(seat.id),
  )
  const taken = takenSeats({ ...state, keptSeats: [id] })
  expect(taken).toContain(id)
  expect(taken).not.toContain(other.id)
})
