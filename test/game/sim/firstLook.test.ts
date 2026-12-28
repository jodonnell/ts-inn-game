import { expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { after, begun, withAt } from "./days"

/* The quiet word on the first morning that there is a supply closet to look into. */

const morning = firstMorning(innWorld, { seed: 5, players: ["ann", "bob"] })
const isTold = (state: ReturnType<typeof begun>, id: string) =>
  homeHudOf(innWorld, state, id)!.isToLook

it("is there for both until one of them has been in there", () => {
  const later = after(morning, 100)
  for (const id of ["ann", "bob"]) expect(isTold(later, id)).toBe(true)
  const place = placeOf(innWorld.rooms, {
    ...{ room: "supply-closet", marker: "entrance" },
  })
  const seen = after(withAt(later, place, "bob"), 1)
  for (const id of ["ann", "bob"]) expect(isTold(seen, id)).toBe(false)
  const back = after(withAt(seen, later.players[1].place, "bob"), 5)
  expect(isTold(back, "bob")).toBe(false)
  expect(stateOf(later, innWorld)).not.toBeNull()
})

it("is there in no other game", () => {
  expect(isTold(begun(), "ann")).toBe(false)
})
