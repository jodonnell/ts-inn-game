import { expect, it } from "vitest"
import { wrongIn } from "@/src/sim/faults"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import { lyingOnly } from "./lying"

const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const madeUp = (litter: GameState["litter"]) => ({
  fixtures: { ...game.fixtures, "bed-2": { done: true, work: 0 } },
  litter,
  bags: game.bags,
})

it("names what is wrong with a room: its bed, its floor, or both", () => {
  const inRoom2 = (done: boolean, lying: readonly string[]) =>
    wrongIn(
      innWorld,
      {
        fixtures: { ...game.fixtures, "bed-2": { done, work: 0 } },
        litter: lyingOnly(game.litter, (id) => lying.includes(id)),
        bags: game.bags,
      },
      "room-2",
    )
  expect(inRoom2(false, ["tray-1", "towels-1"])).toBe("both")
  expect(inRoom2(false, [])).toBe("bed")
  expect(inRoom2(true, ["tray-1"])).toBe("floor")
  expect(inRoom2(true, [])).toBeNull()
  // Whatever the other room needs
  expect(wrongIn(innWorld, game, "room-1")).toBeNull()
})

it("has the floor wrong while a thing of the room is in hand or lies elsewhere", () => {
  const clear = lyingOnly(game.litter)
  const elsewhere = middleOf(innWorld.rooms.hallway.floors[0])
  for (const id of ["pillow-1", "towels-1"]) {
    for (const at of [
      { kind: "carried", by: "ann" },
      { kind: "floor", ...elsewhere },
    ] as const) {
      const state = madeUp({ ...clear, [id]: at })
      expect(wrongIn(innWorld, state, "room-2")).toBe("floor")
    }
  }
})

it("has the floor wrong where a thing of another room lies", () => {
  const [bed] = innWorld.rooms["room-1"].fixtures
  const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
  const state = madeUp({ ...lyingOnly(game.litter), "pillow-1": onFloor })
  expect(wrongIn(innWorld, state, "room-1")).toBe("floor")
})

it("has the floor wrong where a bag lies, but not for one in hand", () => {
  const [bed] = innWorld.rooms["room-1"].fixtures
  const onFloor = { kind: "floor", x: bed.x, y: bed.y + bed.height } as const
  const clear = madeUp(lyingOnly(game.litter))
  const lying = { ...clear, bags: { "bag-a": onFloor } }
  expect(wrongIn(innWorld, lying, "room-1")).toBe("floor")
  const carried = { kind: "carried", by: "ann" } as const
  const held = { ...clear, bags: { "bag-a": carried } }
  expect(wrongIn(innWorld, held, "room-1")).toBeNull()
  expect(wrongIn(innWorld, held, "room-2")).toBeNull()
})
