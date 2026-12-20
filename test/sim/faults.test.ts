import { expect, it } from "vitest"
import { wrongIn } from "@/src/sim/faults"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

it("names what is wrong with a room: its bed, its floor, or both", () => {
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const inRoom2 = (done: boolean, lying: readonly string[]) =>
    wrongIn(
      innWorld,
      {
        fixtures: { ...game.fixtures, "bed-2": { done, work: 0 } },
        litter: Object.fromEntries(
          Object.keys(game.litter).map((id) => [id, lying.includes(id)]),
        ),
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
