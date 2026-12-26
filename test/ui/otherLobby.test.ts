import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { LINES_OF, WAITS, waiterAt } from "@/src/sim/otherLobby"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { hudOf } from "@/src/ui/hud"
import { answered, onLine, waitingInLobby } from "../sim/otherLobbyDay"
import { beside, placed, playUntil, step } from "../sim/shoeDay"

const HALL = Object.values(world.guestRooms)[0].hallwayEntrance
const hudFor = (current: GameState) =>
  hudOf(world, { previous: current, current, alpha: 0 }, "ann", CONFIG)!

it("has who rings speak on the phone, and what they see come out of it", () => {
  const { first, sees } = LINES_OF.mill
  const rung = hudFor(onLine())
  expect(rung.told).toMatchObject({ line: first })
  expect(rung.saying).toMatchObject([{ line: first }])
  const { told } = hudFor(answered(onLine(), "whatDoYouSee"))
  expect(told).toMatchObject({ line: sees })
  expect(told!.phone).toBeDefined()
})

it("tells who can't see them that somebody waits, until the other is found", () => {
  const start = waitingInLobby({}, { ann: HALL })
  const there = step(
    playUntil(start, (each) => waiterAt(world, each, CONFIG)?.does === "waits"),
  )
  expect(hudFor(start).isLobbyWaitedIn).toBe(false)
  expect(hudFor(there).isLobbyWaitedIn).toBe(true)
  const { ringsAt: _, ...known } = there.otherLobby!
  void _
  const found = { ...there, otherLobby: { ...known, found: there.step } }
  expect(hudFor(found).isLobbyWaitedIn).toBe(false)
  const at = waiterAt(world, there, CONFIG)!.place
  const hud = hudFor(asSeen(world, placed(there, beside(at)), CONFIG))
  expect(hud.isLobbyWaitedIn).toBe(false)
  expect(hud.saying).toMatchObject([{ line: "meetsInLobby" }])
  expect(hud.tap).toEqual({ kind: "calmWaiting" })
  expect(hud.marks).toMatchObject([{ kind: "guest", id: WAITS }])
})
