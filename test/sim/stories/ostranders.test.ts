import { beforeAll, describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { thingIdOf } from "@/src/sim/keepsakes"
import { settle } from "@/src/sim/settle"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { STORY_BEATS } from "@/src/sim/stories/list"
import { beginBeat } from "@/src/sim/stories/today"
import { comeIn } from "@/src/sim/stories/visits"
import { DAY, at, minutesOf } from "../saturday"
import {
  answered,
  beatIn,
  begun,
  givenRoom,
  innAt,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  standingAt,
} from "./playing"

const UMBRELLA = thingIdOf("umbrella")
const HERS = "room-1"
const OTHER = "room-3"
const CAME = ["ostranders-0"] as const
const beat = (id: string) => STORY_BEATS.find((each) => each.id === id)!

/** Somebody who has just come in for a story, once they stand at the desk. */
const atDesk = (state: GameState, who: NamedId) =>
  playedUntil(state, (now) => namedIn(now, who)?.plan === "wait")
/** The state in which her room was this one. */
const withHers = (state: GameState, room = HERS): GameState => ({
  ...state,
  stories: { ...state.stories!, herRoom: room },
})
/** What a tap does for the first player beside the wardrobe of a room. */
const atWardrobe = (state: GameState, room = HERS) => {
  const wardrobe = world.rooms[room].furniture.find(
    ({ kind }) => kind === "wardrobe",
  )!
  const { x, y, width, height } = wardrobe
  const beside = { x: x + width / 2, y: y + height + CONFIG.unitsPerTile / 2 }
  const there = standingAt(state, beside)
  const { tap } = interactionsOf(world, there, there.players[0], CONFIG)
  return { there, tap }
}
/** The state once the first player has tapped there. */
const tapped = (state: GameState): GameState => {
  const [player] = state.players
  const { tap } = interactionsOf(world, state, player, CONFIG)
  if (tap?.kind !== "findThing" && tap?.kind !== "giveThing")
    throw new Error("There is nothing of the story there")
  const stepped = [{ player, did: [tap], worked: null }]
  const settled = settle(world, state, stepped, CONFIG)
  return { ...state, ...settled, step: state.step + 1 }
}

describe("the first visit of the Ostranders", () => {
  it("is remembered, with the room that she had", () => {
    const come = comeIn(world, innAt(11 * 60), "carla", CONFIG)
    const seen = playedFor(come, 1)
    expect(beatIn(seen, "ostranders-0")).toMatchObject({ over: true })
    const housed = playedFor(settledIn(seen, "carla", HERS, 12 * 60), 1)
    expect(housed.stories!.herRoom).toBe(HERS)
    expect(stateOf(housed, world)).toBe(housed)
  })

  it("is what the rest follows, some days later", () => {
    expect(beat("ostranders-1").after).toMatchObject({
      ...{ beat: "ostranders-0", days: 3 },
    })
  })
})

describe("Neil, who comes back alone", () => {
  let settled: GameState
  beforeAll(() => {
    const start = withHers(innAt(14 * 60, { past: [CAME] }))
    const come = beginBeat(world, start, "ostranders-1", CONFIG)
    settled = playedFor(settledIn(come, "neilBack", HERS, 17 * 60), 1)
  })

  it("has an umbrella in the wardrobe of the room that she had", () => {
    const { there, tap } = atWardrobe(settled)
    expect(tap).toMatchObject({ kind: "findThing", room: HERS })
    const found = tapped(there)
    expect(found.keepsakes[UMBRELLA]).toMatchObject({ kind: "carried" })
    expect(found.stories).not.toHaveProperty("hidden")
    expect(stateOf(settled, world)).toBe(settled)
    expect(stateOf(found, world)).toBe(found)
    expect(atWardrobe(settled, OTHER).tap?.kind).not.toBe("findThing")
  })

  it("is glad of it", () => {
    const found = tapped(atWardrobe(settled).there)
    const him = namedIn(found, "neilBack")!
    const given = tapped(standingAt(found, him.place))
    expect(beatIn(given, "ostranders-1")!.did).toEqual(["umbrellaGiven"])
    expect(namedIn(given, "neilBack")!.says?.line).toBe("neilGetsUmbrella")
  })

  it("leaves it to the desk if it is still about once he is gone", () => {
    const found = tapped(atWardrobe(settled).there)
    const day = beatIn(found, "ostranders-1")!.day
    const later = playedFor(at(found, (day + 1) * DAY + 13 * 60), 2)
    expect(beatIn(later, "ostranders-1")).toMatchObject({
      ...{ did: ["umbrellaKept"], over: true },
    })
    expect(later.keepsakes).toEqual({})
  })

  it("never finds it if nobody looks", () => {
    const day = beatIn(settled, "ostranders-1")!.day
    const later = playedFor(at(settled, (day + 1) * DAY + 13 * 60), 2)
    expect(beatIn(later, "ostranders-1")).toMatchObject({
      ...{ did: [], over: true },
    })
    expect(later.stories).not.toHaveProperty("hidden")
  })
})

describe("Carla, who comes back alone", () => {
  const PAST = [CAME, ["ostranders-1", "umbrellaKept"]] as const
  const housed = (past: Parameters<typeof innAt>[1]) => {
    const waits = atDesk(begun("ostranders-2", past), "carlaBack")
    return givenRoom(waits, namedIn(waits, "carlaBack")!, HERS)
  }

  it.each([
    ["heAskedForRoom", ["heAsked"]],
    ["notForMeToSay", []],
    ["heLookedWell", ["lookedWell"]],
  ] as const)("asks for him, and is told: %s", (choice, did) => {
    const asked = housed({ past: [CAME, ["ostranders-1"]] })
    expect(asked.players[0].talk?.line).toBe("carlaAsks")
    const said = answered(asked, choice)
    expect(beatIn(said, "ostranders-2")!.did).toEqual(did)
  })

  it("takes his umbrella from the desk, once nobody talks to her", () => {
    const said = answered(housed({ past: PAST }), "heAskedForRoom")
    const taken = playedUntil(
      said,
      (state) => !!beatIn(state, "ostranders-2")?.did.includes("umbrellaTaken"),
      60,
    )
    expect(namedIn(taken, "carlaBack")!.says?.line).toBe("carlaTakesUmbrella")
    expect(stateOf(taken, world)).toBe(taken)
  })

  it("leaves without a word of it if there is none", () => {
    const start = begun("ostranders-2", { past: [CAME, ["ostranders-1"]] })
    const now = minutesOf(start) % DAY
    const later = playedFor(settledIn(start, "carlaBack", HERS, now + 60), 5)
    expect(beatIn(later, "ostranders-2")!.did).toEqual([])
    const { day } = beatIn(later, "ostranders-2")!
    const gone = playedFor(at(later, (day + 1) * DAY + 13 * 60), 2)
    expect(beatIn(gone, "ostranders-2")!.over).toBe(true)
  })
})
