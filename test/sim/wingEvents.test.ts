import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { looksOut } from "@/src/sim/lookingOut"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { grownInn, wing } from "./grownInn"

/* What goes on along the hallway of the inn as before, once a wing has one of its own. */

it("has nobody of the wing look out at children who run along the other hallway", () => {
  const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
  const inRoom = (room: string) => ({
    ...{ ...guest, id: `in-${room}`, room },
    place: grownInn.guestRooms[room].guestDestination,
  })
  const guests = [wing.guestRooms[0], "room-3"].map(inRoom)
  const rooms = looksOut(grownInn, { guests }, CONFIG).map(({ room }) => room)
  expect(rooms).toEqual(["room-3"])
})
