import { expect, it } from "vitest"
import { BOB, JANE } from "@/src/sim/bob"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { hudOf } from "@/src/ui/hud"
import { inFrontOf, lateEvening, ledTo, roomsOf, withBob } from "../sim/bobDay"
import { minutesOf } from "../sim/saturday"
import { beside } from "../sim/shoeDay"

const hudFor = (current: GameState) =>
  hudOf(world, { previous: current, current, alpha: 0 }, "ann", CONFIG)!

const { other, wife } = roomsOf(withBob())
const place = inFrontOf(other)

it("tells who is elsewhere that he knocks, or lies there", () => {
  expect(hudFor(withBob()).bob).toBeNull()
  const knocks = { does: "knocks", to: other, place } as const
  expect(hudFor(withBob(knocks)).bob).toBe("knocks")
  expect(hudFor(withBob({ does: "lies", place })).bob).toBe("lies")
  const beHim = { ann: beside(place) }
  expect(hudFor(withBob({ does: "lies", place }, beHim)).bob).toBeNull()
  expect(hudFor(ledTo("other")).bob).toBeNull()
})

it("shows what he wrote once he has", () => {
  const evening = lateEvening()
  const now = Math.floor(minutesOf(evening))
  expect(hudFor({ ...evening, bobWrites: now + 5 }).bob).toBeNull()
  expect(hudFor({ ...evening, bobWrites: now }).bob).toBe("wrote")
})

it("marks him, or the door that he is to knock at", () => {
  const lies = withBob({ does: "lies", place }, { ann: beside(place) })
  const { tap, marks } = hudFor(asSeen(world, lies, CONFIG))
  expect(tap).toEqual({ kind: "takeBob" })
  expect(marks).toMatchObject([{ kind: "guest", id: BOB }])
  const led = hudFor(ledTo("other"))
  expect(led.tap).toEqual({ kind: "knockForBob" })
  expect(led.marks).toMatchObject([{ kind: "door" }])
})

it("has her say on the phone which room she has", () => {
  const state = withBob()
  const talk = { guest: JANE, line: "lostBob", since: state.step } as const
  const onPhone = {
    ...state,
    players: state.players.map((each) => ({ ...each, talk })),
  }
  const { told } = hudFor(onPhone)
  expect(told).toMatchObject({ line: "lostBob" })
  expect(wife).toContain(String(told!.about.room))
})
