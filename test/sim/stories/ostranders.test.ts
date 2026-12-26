import { beforeAll, describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { thingIdOf } from "@/src/sim/keepsakes"
import { areNeighbors } from "@/src/sim/ostranders"
import { settle } from "@/src/sim/settle"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { DeedId } from "@/src/sim/stories/memory"
import { reasonsOf } from "@/src/sim/stays"
import { STORY_BEATS } from "@/src/sim/stories/list"
import { pinnedIn } from "@/src/sim/stories/board"
import { takeCall } from "@/src/sim/phone"
import { partyAt } from "@/src/sim/weddingParty"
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
const ROOMS = Object.keys(world.guestRooms)
const pairs = ROOMS.flatMap((one) =>
  ROOMS.filter((other) => other !== one).map((other) => [one, other] as const),
)
const NEAR = pairs.find(([one, other]) => areNeighbors(world, one, other))!
const FAR = pairs.find(([one, other]) => !areNeighbors(world, one, other))!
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

describe("both, who come on the same day by chance", () => {
  const { quarrel, softUntil, every } = CONFIG.ostranders
  const past = (...did: DeedId[]) =>
    [CAME, ["ostranders-1"], ["ostranders-2", ...did]] as const
  /** The evening on which both have a room, by what was done before. */
  const evening = ([his, hers]: readonly string[], ...did: DeedId[]) => {
    const start = begun("ostranders-3", { past: past(...did) })
    const both = playedUntil(start, (now) => !!namedIn(now, "carlaAgain"), 60)
    const one = settledIn(both, "neilAgain", his, quarrel.from - 1)
    return settledIn(one, "carlaAgain", hers, quarrel.from - 1)
  }
  /** What the two say in so many minutes, one after another. */
  const saidIn = (start: GameState, minutes: number) => {
    const said: string[] = []
    const end = playedFor(start, minutes, (state) => {
      for (const { named, says } of state.guests)
        if (named && says?.since === state.step) said.push(says.line)
      return state
    })
    return { said, end }
  }

  it("talk softly through the wall if it has gone well so far", () => {
    const { said, end } = saidIn(evening(NEAR, "heAsked"), 5 * every)
    expect(said).toContain("neilAsksIfAsleep")
    expect(said).toContain("carlaSaysYes")
    expect(beatIn(end, "ostranders-3")!.did).toEqual(["neighbors"])
    for (const who of ["neilAgain", "carlaAgain"] as const)
      expect(reasonsOf(namedIn(end, who)!, CONFIG)).not.toContain("quarreled")
    expect(stateOf(end, world)).toBe(end)
  })

  it("do so until late, and not all night", () => {
    const start = evening(NEAR, "heAsked")
    const day = beatIn(start, "ostranders-3")!.day
    const late = at(start, day * DAY + softUntil + 1)
    expect(saidIn(late, 3 * every).said).toEqual([])
  })

  it("shout as on the first night if it hasn't", () => {
    const { said, end } = saidIn(evening(NEAR), 5 * every)
    expect(said).not.toContain("neilAsksIfAsleep")
    expect(said.length).toBeGreaterThan(2)
    expect(beatIn(end, "ostranders-3")!.did).toEqual(["neighbors"])
    expect(reasonsOf(namedIn(end, "neilAgain")!, CONFIG)).toContain("quarreled")
  })

  it("say nothing far apart", () => {
    const { said, end } = saidIn(evening(FAR, "heAsked"), 5 * every)
    expect(said).toEqual([])
    expect(beatIn(end, "ostranders-3")!.did).toEqual([])
  })

  it.each([
    [[], NEAR, "friends"],
    [["heAsked"], NEAR, "marry"],
    [["heAsked"], FAR, "friends"],
    [["heAsked", "umbrellaTaken"], FAR, "marry"],
    [[], FAR, "strangers"],
  ] as const)("come to an end by what was done: %s", (did, rooms, how) => {
    const night = playedFor(evening(rooms, ...did), 3 * every)
    const { day } = beatIn(night, "ostranders-3")!
    const over = playedFor(at(night, (day + 1) * DAY + 13 * 60), 2)
    expect(beatIn(over, "ostranders-3")).toMatchObject({ over: true })
    expect(beatIn(over, "ostranders-3")!.did).toContain(how)
  })
})

const SO_FAR = {
  marry: [CAME, ["ostranders-1"], ["ostranders-2"], ["ostranders-3", "marry"]],
  friends: [
    ...([CAME, ["ostranders-1"], ["ostranders-2"]] as const),
    ["ostranders-3", "friends"],
  ],
  strangers: [
    ...([CAME, ["ostranders-1"], ["ostranders-2"]] as const),
    ["ostranders-3", "strangers"],
  ],
} as const

describe("their second wedding", () => {
  const start = begun("ostranders-4-marry", { past: SO_FAR.marry })
  const theTwo = [CONFIG.named.carla.look, CONFIG.named.neil.look]
  const { wedding } = CONFIG

  it("is asked for by her, and has the two of them in it", () => {
    const [asks] = partyAt(world, start, CONFIG)
    expect(asks.look).toBe(theTwo[0])
    const says = playedUntil(
      start,
      (state) => partyAt(world, state, CONFIG)[0]?.says !== undefined,
      60,
    )
    expect(partyAt(world, says, CONFIG)[0].says!.line).toBe("carlaWantsWedding")
    expect(stateOf(says, world)).toBe(says)
    const day = beatIn(start, "ostranders-4-marry")!.day
    const there = playedFor(at(start, day * DAY + wedding.hour - 20), 1)
    const looks = partyAt(world, there, CONFIG).map(({ look }) => look)
    expect(looks.slice(0, 2)).toEqual(theTwo)
    expect(new Set(looks).size).toBe(looks.length)
  })

  it.each([
    ["wed", "carlaDoesAgain", ["wed"]],
    ["ruined", "carlaKnewIt", []],
  ] as const)("is remembered as it went: %s", (how, line, did) => {
    const day = beatIn(start, "ostranders-4-marry")!.day
    const during = at(start, day * DAY + wedding.hour + 30)
    const over = { how, since: during.step + 1 }
    const state = playedFor(
      { ...during, wedding: { ...during.wedding!, over } },
      1,
    )
    expect(partyAt(world, state, CONFIG)[0].says!.line).toBe(line)
    const gone = playedUntil(state, ({ wedding }) => wedding === null, 120)
    expect(beatIn(gone, "ostranders-4-marry")).toMatchObject({
      ...{ did, over: true },
    })
  })

  it("is held elsewhere if the inn has a wedding already", () => {
    const { wedding: _, ...inn } = innAt(11 * 60, { past: SO_FAR.marry })
    void _
    const other = { booked: 0, hour: 0, seats: [null, null, null] }
    const busy = beginBeat(
      ...([world, { ...inn, wedding: other }] as const),
      ...(["ostranders-4-marry", CONFIG] as const),
    )
    expect(busy.wedding).toBe(other)
    expect(beatIn(playedFor(busy, 1), "ostranders-4-marry")!.over).toBe(true)
  })
})

describe("the Ostranders as friends, or not", () => {
  it.each([
    ["ostranders-4-friends", "friends", "neilFriend", "carlaFriend"],
    ["ostranders-4-strangers", "strangers", "carlaNew", "neilNew"],
  ] as const)("come in twos, and the beat ends: %s", (id, how, one, other) => {
    const come = begun(id, { past: SO_FAR[how] })
    expect(namedIn(come, one)).toBeDefined()
    const both = playedUntil(come, (state) => !!namedIn(state, other), 60)
    expect(stateOf(both, world)).toBe(both)
    const { day } = beatIn(both, id)!
    const later = playedFor(at(both, (day + 1) * DAY + 13 * 60), 2)
    expect(beatIn(later, id)!.over).toBe(true)
  })

  it.each(["heIsTaller", "justLikeYou", "askHerYourself"] as const)(
    "has the first Neil phone about the second: %s",
    (choice) => {
      const come = begun("ostranders-4-strangers", { past: SO_FAR.strangers })
      const { phones } = CONFIG.stories.ostranders
      const { day } = beatIn(come, "ostranders-4-strangers")!
      // Whoever waits at the desk goes first.
      const evening = { ...at(come, day * DAY + phones - 1), guests: [] }
      const rings = playedUntil(
        { ...evening, luggage: {} },
        ({ phone }) => phone.rings !== undefined,
        60,
      )
      const taken = takeCall(standingAt(rings, world.desk), "ann", rings.step)
      expect(taken.players[0].talk?.line).toBe("neilPhones")
      const said = answered(taken, choice)
      expect(said.stories).not.toHaveProperty("calls")
    },
  )

  it("come once a week from then on, if they are friends", () => {
    const { every, comes } = CONFIG.stories.ostranders.regulars
    const inn = innAt(comes - 1, {
      ...{ day: 9 + every },
      past: [...SO_FAR.friends, ["ostranders-4-friends"]],
    })
    const beats = inn.stories!.beats.map((each, i) => ({
      ...{ ...each, day: 9 - 2 * (4 - i) },
    }))
    const again = playedFor({ ...inn, stories: { beats } }, 20)
    expect(namedIn(again, "neilFriend")).toBeDefined()
    expect(namedIn(again, "carlaFriend")).toBeDefined()
    expect(stateOf(again, world)).toBe(again)
  })

  it.each([
    [[...SO_FAR.marry, ["ostranders-4-marry", "wed"]], "photo"],
    [[...SO_FAR.marry, ["ostranders-4-marry"]], "postcard"],
    [[...SO_FAR.friends, ["ostranders-4-friends"]], "postcard"],
    [[...SO_FAR.strangers, ["ostranders-4-strangers"]], "postcard"],
  ] as const)("leave something on the board", (past, kind) => {
    const inn = innAt(12 * 60, { past, day: 20 })
    const beats = inn.stories!.beats.map((each, i) => ({ ...each, day: 2 + i }))
    const later = { ...inn, stories: { beats } }
    expect(pinnedIn(later, CONFIG).map((pin) => pin.kind)).toEqual([kind])
  })
})
