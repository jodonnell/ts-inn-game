import { beforeAll, describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { roomsFreeOn } from "@/src/sim/arrivals"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import {
  answered,
  beatIn,
  begun,
  givenRoom,
  namedIn,
  playedUntil,
} from "./playing"

const { pay } = CONFIG.stories.affair
const freeRoom = (state: GameState) =>
  roomsFreeOn(world, state, todayOf(state, CONFIG), CONFIG)[0]
const atDesk = (state: GameState) =>
  playedUntil(state, (now) => namedIn(now, "smith")?.plan === "wait")
const lineTo = ({ players }: GameState) => players[0].talk?.line

describe("Mr. Smith", () => {
  let waiting: GameState
  /** Once he has been given a room, with his thanks for it under way. */
  let housed: GameState
  beforeAll(() => {
    waiting = atDesk({
      ...begun("affair-1", { rooms: ["room-4"] }),
      noVacancy: true,
    })
    const him = namedIn(waiting, "smith")!
    housed = givenRoom(waiting, him, freeRoom(waiting))
  })

  it("comes for one night, also with the sign out front off", () => {
    const him = namedIn(waiting, "smith")!
    const today = todayOf(waiting, CONFIG)
    expect(him).toMatchObject({ cameOn: today, checksOut: today + 1 })
    expect(him.look).toBe(CONFIG.named.smith.look)
    expect(beatIn(waiting, "affair-1")).toEqual({
      ...{ beat: "affair-1", day: today, did: [] },
    })
    expect(stateOf(waiting, world)).toBe(waiting)
  })

  it("asks for discretion once he has his key, and pays for it", () => {
    expect(lineTo(housed)).toBe("smithAsks")
    const said = answered(housed, "ofCourse")
    expect(beatIn(said, "affair-1")?.did).toEqual(["paid"])
    expect(said.rewards).toEqual([{ amount: pay.silence, paidAt: said.step }])
    expect(lineTo(said)).toBe("smithPays")
    expect(namedIn(said, "smith")).not.toHaveProperty("toTell")
    expect(stateOf(said, world)).toBe(said)
  })

  it("pays nothing if nothing is promised", () => {
    const said = answered(housed, "noGossip")
    expect(beatIn(said, "affair-1")?.did).toEqual([])
    expect(said.rewards).toBeUndefined()
  })

  it("doesn't stand there for good if nobody says anything", () => {
    const { answerWithin } = CONFIG.phone
    const gone = playedUntil(
      housed,
      (state) => state.players[0].talk === undefined,
      answerWithin + 30,
    )
    expect(namedIn(gone, "smith")).toMatchObject({ plan: "walk" })
    expect(namedIn(gone, "smith")).not.toHaveProperty("toTell")
  })
})
