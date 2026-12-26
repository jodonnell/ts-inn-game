import { describe, expect, it } from "vitest"
import { faultsIn, isFullyClean, wrongIn } from "@/src/sim/faults"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Whereabouts } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import { lyingOnly } from "./lying"
import { aTowel, towelsOf } from "./towelsOf"

const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const madeUp = (litter: GameState["litter"]) => ({
  fixtures: { ...game.fixtures, "bed-1": { done: true, work: 0 } },
  litter,
  bags: game.bags,
  towels: game.towels,
  cups: game.cups,
  trays: game.trays,
  keepsakes: game.keepsakes,
  linen: game.linen,
  numbers: game.numbers,
})

const EMPTY = Object.fromEntries(
  Object.keys(game.bins).map((room) => [room, 0]),
)

it("names what is wrong with a room: its bed, its floor, or both", () => {
  const inRoom1 = (done: boolean, lying: readonly string[]) =>
    wrongIn(
      innWorld,
      {
        fixtures: { ...game.fixtures, "bed-1": { done, work: 0 } },
        litter: lyingOnly(game.litter, (id) => lying.includes(id)),
        bags: game.bags,
        towels: game.towels,
        cups: game.cups,
        trays: game.trays,
        keepsakes: game.keepsakes,
        linen: game.linen,
        numbers: game.numbers,
      },
      "room-1",
    )
  expect(inRoom1(false, ["tray-1", "towels-1"])).toBe("both")
  expect(inRoom1(false, [])).toBe("bed")
  expect(inRoom1(true, ["tray-1"])).toBe("floor")
  expect(inRoom1(true, [])).toBeNull()
  // Whatever the other room needs
  expect(wrongIn(innWorld, game, "room-3")).toBeNull()
})

describe("what isn't in the room any more", () => {
  const clear = lyingOnly(game.litter)
  const elsewhere = middleOf(innWorld.rooms.hallway.floors[0])
  const AWAY = [
    { kind: "carried", by: "ann" },
    { kind: "floor", ...elsewhere },
  ] as const
  const wrongWith = (id: string, at: Whereabouts) =>
    wrongIn(innWorld, madeUp({ ...clear, [id]: at }), "room-1")

  it("isn't on its floor", () => {
    for (const at of AWAY) expect(wrongWith("tray-1", at)).toBeNull()
  })

  it("is missed if it is the pillow of the bed, or the towels", () => {
    for (const at of AWAY) {
      expect(wrongWith("pillow-1", at)).toBe("pillow")
      expect(wrongWith("towels-1", at)).toBe("towels")
    }
    expect(wrongWith("towels-1", { kind: "used" })).toBe("towels")
    expect(wrongWith("towels-1", { kind: "inWash" })).toBe("towels")
  })

  it("is only told of once the bed is made and the floor is clear", () => {
    const [bed] = innWorld.rooms["room-1"].fixtures
    const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
    const away = { ...clear, "towels-1": { kind: "inWash" } } as const
    const unmade = { ...madeUp(away), fixtures: game.fixtures }
    expect(wrongIn(innWorld, unmade, "room-1")).toBe("bed")
    const lying = madeUp({ ...away, "pillow-1": onFloor })
    expect(wrongIn(innWorld, lying, "room-1")).toBe("floor")
  })

  it("keeps the room from being fully clean all the same", () => {
    for (const at of AWAY) {
      const state = { ...madeUp({ ...clear, "tray-1": at }), bins: EMPTY }
      expect(isFullyClean(innWorld, state, "room-1")).toBe(false)
    }
  })
})

it("has a guest look at the empty rail of the bathroom", () => {
  const litter = lyingOnly(game.litter)
  const state = madeUp({ ...litter, "towels-1": { kind: "inWash" } })
  const { rail } = innWorld.rooms[innWorld.guestRooms["room-1"].bathroom!]
  expect(faultsIn(innWorld, state, "room-1")).toEqual([rail])
  expect(faultsIn(innWorld, madeUp(litter), "room-1")).toEqual([])
})

it("has the floor wrong where a thing of another room lies", () => {
  const [bed] = innWorld.rooms["room-3"].fixtures
  const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
  const state = madeUp({ ...lyingOnly(game.litter), "pillow-1": onFloor })
  expect(wrongIn(innWorld, state, "room-3")).toBe("floor")
})

it("has the floor wrong where a towel from the closet lies, but not for one in hand", () => {
  const [bed] = innWorld.rooms["room-3"].fixtures
  const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
  const clear = madeUp(lyingOnly(game.litter))
  const lying = { ...clear, towels: { "towel-1": aTowel(onFloor) } }
  expect(wrongIn(innWorld, lying, "room-3")).toBe("floor")
  expect(wrongIn(innWorld, lying, "room-1")).toBeNull()
  const held = { ...clear, towels: towelsOf("ann") }
  expect(wrongIn(innWorld, held, "room-3")).toBeNull()
})

it("has the floor wrong where a bag lies, but not for one in hand", () => {
  const [bed] = innWorld.rooms["room-3"].fixtures
  const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
  const clear = madeUp(lyingOnly(game.litter))
  const lying = { ...clear, bags: { "bag-a": onFloor } }
  expect(wrongIn(innWorld, lying, "room-3")).toBe("floor")
  const carried = { kind: "carried", by: "ann" } as const
  const held = { ...clear, bags: { "bag-a": carried } }
  expect(wrongIn(innWorld, held, "room-3")).toBeNull()
  expect(wrongIn(innWorld, held, "room-1")).toBeNull()
})

it("is fully clean only with its bin empty too, whatever is in others", () => {
  const clear = madeUp(lyingOnly(game.litter))
  const isClean = (room: string, change: Partial<GameState> = {}) =>
    isFullyClean(innWorld, { ...clear, bins: EMPTY, ...change }, room)
  expect(isClean("room-1")).toBe(true)
  const bins = { ...EMPTY, "room-1": 1 }
  expect(isClean("room-1", { bins })).toBe(false)
  expect(isClean("room-3", { bins })).toBe(true)
  // Nor is it with anything wrong as a guest sees it
  expect(isClean("room-1", { fixtures: game.fixtures })).toBe(false)
  expect(isClean("room-1", { litter: game.litter })).toBe(false)
})

it("isn't fully clean while anything lies in its bathroom", () => {
  const { bathroom } = innWorld.guestRooms["room-1"]
  const spot = middleOf(innWorld.rooms[bathroom!].floors[0])
  const state = {
    ...{ ...madeUp(lyingOnly(game.litter)), bins: EMPTY },
    bags: { "bag-a": { kind: "floor", ...spot } as const },
  }
  expect(isFullyClean(innWorld, state, "room-1")).toBe(false)
  expect(isFullyClean(innWorld, state, "room-3")).toBe(true)
})
