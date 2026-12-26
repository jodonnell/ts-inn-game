import { beforeAll, describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { STORY_LOOKS } from "@/src/sim/config/storyPeople"
import { doorOf } from "@/src/sim/doors"
import { startleGuests } from "@/src/sim/intruding"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { giveKeepsakeTapOf, thingIdOf } from "@/src/sim/keepsakes"
import { takeCall } from "@/src/sim/phone"
import { toldFor } from "@/src/ui/hud/saying"
import { asSeen } from "@/src/sim/uproar"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { tick } from "@/src/sim/tick"
import { at, DAY } from "../saturday"
import { asleepSince } from "../tired"
import { roomsFreeOn } from "@/src/sim/arrivals"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import {
  answered,
  beatIn,
  begun,
  castIn,
  givenRoom,
  innAt,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  standingAt,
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

describe("Bianca", () => {
  const { bianca } = CONFIG.stories.affair
  const room = "room-5"
  /** Mr. Smith in his room, right before she comes. */
  const before = (change = {}) =>
    settledIn(
      ...([
        begun("affair-1"),
        "smith",
        room,
        bianca.comes - 1,
        change,
      ] as const),
    )
  const isIn = (state: GameState) => {
    const her = castIn(state, "bianca")
    return her?.does === "visits"
  }
  const visiting = (change = {}) => playedUntil(before(change), isIn, 90)
  const gone = (state: GameState) => castIn(state, "bianca") === undefined
  const door = doorOf(world, room)!.id

  it("asks for him at the desk, goes up and shuts his door behind her", () => {
    const start = before()
    expect(stateOf(start, world)).toBe(start)
    expect(castIn(start, "bianca")).toBeUndefined()
    const asks = playedUntil(start, (now) => !!castIn(now, "bianca")?.says, 30)
    const her = castIn(asks, "bianca")!
    expect(her.says?.line).toBe("biancaArrives")
    expect(roomAt(world, her.place)).toBe(roomAt(world, world.desk))
    expect(stateOf(asks, world)).toBe(asks)
    const seen = asSeen(world, asks, CONFIG).guests
    expect(seen.find(({ id }) => id === "bianca")?.look).toBe(
      STORY_LOOKS.bianca,
    )
    expect(readSave(writeSave(asks))).toEqual({ ok: true, state: asks })

    const inside = playedUntil(asks, isIn, 90)
    const shut = playedFor(inside, 2)
    expect(shut.doors[door]).toBeFalsy()
    expect(roomAt(world, castIn(shut, "bianca")!.place)).toBe(room)
    expect(namedIn(shut, "smith")).toMatchObject({ plan: "stay", room })
    expect(stateOf(shut, world)).toBe(shut)
  })

  it("leaves after two hours, though he would long be asleep, and bills him", () => {
    const later = bianca.comes + bianca.stays - 3
    const late = at(visiting(), 9 * DAY + later)
    expect(isIn(playedFor(late, 1))).toBe(true)
    const out = playedUntil(
      late,
      (now) => castIn(now, "bianca")?.says !== undefined,
      90,
    )
    expect(castIn(out, "bianca")?.says?.line).toBe("biancaLeaves")
    playedUntil(out, gone, 60)
  })

  it.each([
    ["is asleep", asleepSince(9 * DAY + bianca.comes - 30)],
    ["is out", { plan: "out", place: world.wayOut }],
  ])("leaves as he %s, which is billed too", (_, change) => {
    const out = playedUntil(
      before(change),
      (now) => castIn(now, "bianca")?.says?.line === "biancaNoShow",
      30,
    )
    playedUntil(out, gone, 60)
  })

  it("comes out again as soon as he isn't with her any more", () => {
    const inside = playedFor(visiting(), 2)
    const without = {
      ...inside,
      guests: inside.guests.filter(({ named }) => named !== "smith"),
      keys: { ...inside.keys, [room]: "rack" as const },
    }
    const out = tick(world, without, {})
    expect(castIn(out, "bianca")?.does).toBe("leaves")
    expect(gone(playedUntil(out, gone, 90))).toBe(true)
  })

  it("is gone in the end, however she is held up", () => {
    const leaving = playedUntil(
      at(visiting(), 9 * DAY + bianca.comes + bianca.stays + 1),
      (now) => castIn(now, "bianca")?.does === "leaves",
      90,
    )
    const { place } = castIn(leaving, "bianca")!
    const stuck = playedUntil(leaving, gone, 3 * 60, (state) => ({
      ...state,
      stories: {
        ...state.stories!,
        cast: state.stories!.cast?.map((each) => ({ ...each, place })),
      },
    }))
    expect(stateOf(stuck, world)).toBe(stuck)
  })

  it("is only seen over a brochure by who walks in on them", () => {
    const inside = playedFor(visiting(), 2)
    const outside = standingAt(inside, world.guestRooms[room].hallwayEntrance)
    const guests = startleGuests(
      ...([
        world,
        outside.players,
        standingAt(outside, world.guestRooms[room].interiorEntrance),
        CONFIG,
      ] as const),
    )
    const him = guests.find(({ named }) => named === "smith")!
    expect(him.says?.line).toBe("itsABrochure")
    expect(him.doing).toMatchObject({ upset: 0 })
  })
})

describe("the earring", () => {
  const { bianca, settledBy } = CONFIG.stories.affair
  const room = "room-5"
  const EARRING = thingIdOf("earring")
  let left: GameState
  beforeAll(() => {
    const visited = playedUntil(
      settledIn(begun("affair-1"), "smith", room, bianca.comes - 1),
      (state) => castIn(state, "bianca")?.does === "visits",
      90,
    )
    left = playedUntil(
      at(visited, 9 * DAY + bianca.comes + bianca.stays),
      (state) => castIn(state, "bianca")?.does === "leaves",
      90,
    )
  })
  /** The same with a player who has it in hand, and stands there. */
  const heldAt = (place: Place): GameState => ({
    ...standingAt(left, place),
    keepsakes: { [EARRING]: { kind: "carried", by: "ann" } },
  })
  const tapped = (state: GameState) => {
    const press = { ann: { ...NO_INPUT, interactPressed: true } }
    return tick(world, state, press)
  }
  const tapOf = (state: GameState) =>
    interactionsOf(world, state, state.players[0], CONFIG).tap
  const didIn = (state: GameState) => beatIn(state, "affair-1")!.did

  it("is left on the floor of his room, where it can be picked up", () => {
    const at = left.keepsakes[EARRING]
    if (at?.kind !== "floor") throw new Error("It isn't there")
    expect(roomAt(world, at)).toBe(room)
    expect(stateOf(left, world)).toBe(left)
    expect(tapOf(standingAt(left, { x: at.x, y: at.y }))).toEqual({
      ...{ kind: "pickUp", id: EARRING },
    })
  })

  it("is given to him, who pays for that", () => {
    const him = namedIn(left, "smith")!
    const near = heldAt(him.place)
    expect(tapOf(near)).toMatchObject({ kind: "giveThing", guest: him.id })
    const after = tapped(near)
    expect(after.keepsakes).toEqual({})
    expect(didIn(after)).toEqual(["earringGiven"])
    expect(after.rewards).toMatchObject([{ amount: pay.earring }])
    expect(namedIn(after, "smith")?.says?.line).toBe("smithGetsEarring")
    expect(stateOf(after, world)).toBe(after)
  })

  it("is kept at the desk, or thrown out", () => {
    const { counter } = world
    const behind = { ...middleOf(counter!.behind) }
    expect(didIn(tapped(heldAt(behind)))).toEqual(["earringKept"])
    const { bin } = world.rooms[room]
    const byBin = heldAt({ x: bin!.x + bin!.width / 2, y: bin!.y })
    // Out of reach of him
    const alone = { ...byBin, guests: [] }
    expect(tapOf(alone)).toMatchObject({ kind: "binThing" })
    const after = tapped(alone)
    expect(after.keepsakes).toEqual({})
    expect(didIn(after)).toEqual(["earringBinned"])
  })

  it("is at the desk by the next evening, wherever it was left", () => {
    const next = 10 * DAY + settledBy
    for (const state of [left, heldAt(world.desk)]) {
      const later = tick(world, at(state, next), {})
      expect(later.keepsakes).toEqual({})
      expect(beatIn(later, "affair-1")).toMatchObject({
        ...{ did: ["earringKept"], over: true },
      })
    }
  })

  it("is none of the things that Priscilla Oake gave away", () => {
    const held = heldAt(world.desk)
    const her = held.guests[0]
    const priscilla = {
      guest: her.id,
      since: 0,
      wants: true as const,
      took: [],
    }
    const given = giveKeepsakeTapOf(
      world,
      { ...standingAt(held, her.place), priscilla },
      standingAt(held, her.place).players[0],
      CONFIG,
    )
    expect(given).toBeNull()
  })
})

describe("Mrs. Pell on the phone", () => {
  const { tries } = CONFIG.stories.calls
  const isRinging = ({ phone }: GameState) => phone.rings !== undefined
  const didIn = (state: GameState) => beatIn(state, "affair-2")!.did
  let ringing: GameState
  let asking: GameState
  beforeAll(() => {
    ringing = playedUntil(
      begun("affair-2", { past: [["affair-1"]] }),
      isRinging,
      5,
    )
    asking = takeCall(ringing, "ann", ringing.step)
  })

  it("rings the desk, and is a caller like any other", () => {
    expect(stateOf(ringing, world)).toBe(ringing)
    expect(stateOf(asking, world)).toBe(asking)
    expect(asking.phone.rings).toBeUndefined()
    expect(lineTo(asking)).toBe("helenPhones")
    expect(readSave(writeSave(ringing))).toEqual({ ok: true, state: ringing })
    const told = toldFor(world, asking, asking.players[0], CONFIG)
    expect(told).toMatchObject({ line: "helenPhones" })
    expect(told?.phone).toBeDefined()
  })

  it.each([
    ["nobodyByThatName", "lied", "helenBelieves"],
    ["noGossip", "hinted", "helenUnderstands"],
    ["heWasHere", "told", "helenIsTold"],
  ] as const)("takes %s for an answer: she was %s", (choice, did, line) => {
    const said = answered(asking, choice)
    expect(didIn(said)).toEqual([did])
    expect(lineTo(said)).toBe(line)
    expect(beatIn(said, "affair-2")?.over).toBe(true)
    expect(stateOf(said, world)).toBe(said)
    const later = playedFor(said, CONFIG.stories.calls.again + 30)
    expect(later.phone.rings).toBeUndefined()
    expect(later.players[0].talk).toBeUndefined()
  })

  it("tries again so often, and then has understood", () => {
    let state = ringing
    for (let i = 1; i < tries; i += 1) {
      state = playedUntil(state, (now) => !isRinging(now), 90)
      expect(didIn(state)).toEqual([])
      state = playedUntil(state, isRinging, 90)
    }
    const over = playedUntil(state, (now) => !isRinging(now), 90)
    expect(didIn(over)).toEqual(["hinted"])
    expect(beatIn(over, "affair-2")?.over).toBe(true)
    expect(playedFor(over, 90).phone.rings).toBeUndefined()
  })

  it("hangs up on who says nothing, and tries again", () => {
    const { answerWithin } = CONFIG.phone
    const hungUp = playedUntil(
      asking,
      ({ players }) => players[0].talk === undefined,
      answerWithin + 60,
    )
    expect(didIn(hungUp)).toEqual([])
    playedUntil(hungUp, isRinging, 90)
  })

  it("waits while somebody else is on the line", () => {
    const waiting = begun("affair-2", { past: [["affair-1"]] })
    const guests = [{ ...innAt(600, { rooms: ["room-4"] }).guests[0] }]
    const busy = { ...waiting, guests: [{ ...guests[0], plan: "wait" }] }
    const kept = (state: GameState) => ({
      ...state,
      guests: busy.guests as GameState["guests"],
    })
    expect(isRinging(playedFor(kept(waiting), 10, kept))).toBe(false)
  })
})
