import { describe, expect, it } from "vitest"
import { KINDS } from "@/scripts/count/fourDays"
import { Keeper } from "@/scripts/count/keeper"
import { Team } from "@/scripts/count/team"
import { roomOf } from "@/src/game/sim/residents"
import { tick } from "@/src/game/sim/tick"
import { innWorld } from "@/src/sim/rooms"
import { lobbySeats } from "@/src/game/sim/places"
import { atTime, begun, emptied, livingHere } from "./days"

/* The bots of the count at the inn, with what only an inn with a town has. */

/** By far enough to fetch a key and bring it. */
const A_WHILE = 1500

describe("a bot that keeps the inn", () => {
  it.each(lobbySeats(innWorld).map(({ id }) => id))(
    "gives a room to somebody who sits in %s",
    (id) => {
      const { down: place } = lobbySeats(innWorld).find(
        (each) => each.id === id,
      )!
      const seated = { thanked: ["ann"], seat: id, place }
      // So late that they stay in
      let state = atTime(
        livingHere(emptied(begun(), "room-1"), { baker: seated }, false),
        21 * 60,
      )
      const ann = new Keeper("ann", true, KINDS.careful, 5, new Team())
      for (let i = 0; i < A_WHILE; i += 1) {
        if (roomOf(state, "baker") !== undefined) break
        state = tick(innWorld, state, { ann: ann.play(state) })
      }
      expect(roomOf(state, "baker")).toBeDefined()
    },
  )
})
