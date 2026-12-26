import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { canChat } from "@/src/sim/grumbling"
import { interactionsOf } from "@/src/sim/interaction"
import { spotFor } from "@/src/sim/housework"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isSilent } from "@/src/sim/stories/joan"
import { nextWords } from "@/src/sim/stories/quarrels"
import { roomAt } from "@/src/sim/world"
import { stepHandyman } from "@/src/sim/handyman"
import { at, DAY, HOUR } from "../saturday"
import { answered, beatIn, playedFor, playedUntil, standingAt } from "./playing"
import { nextDay, staffBegun, staffTalkedTo, TODAY } from "./staffPlaying"

const { sweepsFrom, silentFor } = CONFIG.stories.sally.joan
const start = staffBegun("sally-1")
const joan = start.stories!.joan!
const webs = Object.entries(world.rooms).flatMap(([room, { webs = [] }]) =>
  webs.map(({ id, on }) => ({ id, on, room })),
)
const web = webs.find(({ id }) => id === joan)!
const spot = spotFor(
  world,
  { at: { ...web.on, width: 0, height: 0 }, room: web.room },
  CONFIG,
)
/** Lyle right at her web once he would sweep it, and Sally gone home. */
const atWeb = (state: GameState): GameState => {
  const later = at(state, TODAY * DAY + sweepsFrom + 1)
  const { here: _, shift: __, ...gone } = later.maid
  void [_, __]
  return {
    ...later,
    maid: gone,
    handyman: { ...later.handyman!, here: { place: spot } },
  }
}
const isSwept = ({ webs }: GameState) => "backAt" in (webs[joan] ?? {})

describe("the spider that Sally knows", () => {
  it("lives in a hallway, and she asks for it to be left there", () => {
    const hallways = Object.values(world.guestRooms).map(
      ({ hallwayEntrance }) => roomAt(world, hallwayEntrance),
    )
    expect(hallways).toContain(web.room)
    expect(isSwept(start)).toBe(false)
    expect(stateOf(start, world)).toBe(start)
    expect(start.stories!.tells).toEqual({ sally: "sallyAsksForJoan" })
  })

  it("is spoken of as she calls a player who is by", () => {
    const calls = playedUntil(
      standingAt(start, start.maid.here!.place),
      ({ maid }) => maid.here?.says?.line === "sallyCalls",
      5,
    )
    const near = standingAt(calls, calls.maid.here!.place)
    const { tap } = interactionsOf(world, near, near.players[0], CONFIG)
    expect(tap).toEqual({ kind: "talk", guest: "sally" })
    expect(stateOf(calls, world)).toBe(calls)
    const talks = staffTalkedTo(calls, "sally")
    expect(talks.players[0].talk).toMatchObject({ guest: "sally" })
    expect(stateOf(talks, world)).toBe(talks)
    const said = answered(talks, "joanCanStay")
    expect(said.stories!.tells?.sally).toBeUndefined()
    // She has stood still for it, and answers.
    expect(said.maid.here!.place).toEqual(talks.maid.here!.place)
    expect(said.players[0].talk?.line).toBe("sallyIsPleased")
  })

  it("is swept by Lyle if nobody says anything", () => {
    const swept = playedUntil(atWeb(start), isSwept, 90)
    const over = nextDay(swept, 13 * HOUR)
    expect(beatIn(over, "sally-1")).toMatchObject({
      ...{ did: ["joanGone"], over: true },
    })
  })

  it("is left alone if he is told to, for good", () => {
    const asks = playedUntil(
      standingAt(start, start.handyman!.here!.place),
      ({ stories }) => stories?.tells?.lyle !== undefined,
      5,
    )
    expect(asks.stories!.tells!.lyle).toBe("lyleAsksOfWeb")
    const told = answered(staffTalkedTo(asks, "lyle"), "leaveThatOne")
    const later = playedFor(atWeb(told), 60)
    expect(isSwept(later)).toBe(false)
    const over = nextDay(later, 13 * HOUR)
    expect(beatIn(over, "sally-1")).toMatchObject({
      ...{ did: expect.arrayContaining(["joanStays"]), over: true },
    })
    // Not on any day after that either
    const busy = { id: joan, steps: 5 }
    const him = {
      ...{ ...over.handyman!, day: TODAY + 1 },
      shift: { from: 0, until: (TODAY + 2) * DAY },
      here: { place: spot, busy },
    }
    const next = stepHandyman(world, { ...over, handyman: him }, CONFIG)
    expect(next.handyman!.here!.busy?.id).not.toBe(joan)
  })

  it("has Sally say nothing for days once her web is gone, and then its name", () => {
    const swept = playedUntil(atWeb(start), isSwept, 90)
    const gone = { ...swept, maid: start.maid }
    expect(isSilent(gone, CONFIG)).toBe(true)
    expect(canChat(gone, gone.players[0], CONFIG)).toBe(false)
    const later = at(gone, (TODAY + silentFor + 1) * DAY + 12 * HOUR)
    expect(isSilent(later, CONFIG)).toBe(false)
    expect(canChat(later, later.players[0], CONFIG)).toBe(true)
    expect(nextWords(later, TODAY + silentFor + 1)).toBe("theWeb")
  })
})
