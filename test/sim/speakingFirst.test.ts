import { describe, expect, it } from "vitest"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { type GameState, type Guest, type Player } from "@/src/sim/state"
import { findRoom, type Place } from "@/src/sim/world"
import { heardOut } from "./heard"
import { frozenTick } from "./frozen"
import {
  DEN_X,
  inHall,
  inDen,
  inside,
  world,
  gus,
  asking,
  atGus,
  below,
  START,
  gameOf,
  press,
  tap,
  pick,
  config,
  run,
  type Line,
  saidOut,
  lastOf,
  idle,
  saying,
  asked,
  talking,
  annHas,
} from "./talkingWithGus"
import { busyMorning } from "./busyMorning"

describe("a guest who speaks first", () => {
  const { unitsPerTile } = config
  const { allTiles } = config.earshot
  /** So many tiles and units down the hall from gus. */
  const downFrom = ({ place }: Guest, tiles: number, units = 0) =>
    inHall(place.x, place.y + tiles * unitsPerTile + units)

  it("starts with a player who comes within earshot's near end", () => {
    const start = gameOf(
      { ann: downFrom(asking, allTiles), bob: downFrom(asking, allTiles, 1) },
      { guests: [asking] },
    )
    const next = run(start, {})
    expect(next.players).toStrictEqual([
      {
        id: "ann",
        place: start.players[0].place,
        ...saying("needsRoomByDay", next.step),
      },
      start.players[1],
    ])
    expect(
      run(
        gameOf({ bob: downFrom(asking, allTiles, 1) }, { guests: [asking] }),
        {},
      ).players[0].talk,
    ).toBeUndefined()
  })

  it("starts with the nearer of two, or the first listed of two as near", () => {
    const far = downFrom(asking, allTiles)
    const near = downFrom(asking, allTiles - 1)
    const talkerIn = (places: Record<string, Place>) =>
      run(gameOf(places, { guests: [asking] }), {}).players.flatMap(
        ({ id, talk }) => (talk ? [id] : []),
      )
    expect(talkerIn({ ann: far, bob: near })).toEqual(["bob"])
    expect(talkerIn({ bob: near, ann: far })).toEqual(["bob"])
    const across = inHall(
      asking.place.x,
      asking.place.y - (near.y - asking.place.y),
    )
    expect(talkerIn({ ann: across, bob: near })).toEqual(["ann"])
    expect(talkerIn({ bob: near, ann: across })).toEqual(["bob"])
  })

  it("starts with nobody who is talking, reading the report or away", () => {
    const near = downFrom(asking, allTiles - 1)
    // Beside bob, who is talking to him
    const pat: Guest = { ...gus, id: "pat", place: near, answer: "given" }
    const far = downFrom(asking, allTiles)
    const busy: Player[] = [
      { id: "bob", place: near, ...saying("settledIn", START, "pat") },
      { id: "cid", place: near, reads: 0 },
      { id: "dee", place: near, away: true },
    ]
    const players = [...busy, { id: "ann", place: far }]
    const gone = { dee: { ...NO_INPUT, away: "briefly" } } as const
    const next = run(gameOf({}, { guests: [asking, pat], players }), gone)
    expect(next.players.map(({ talk }) => talk?.guest)).toEqual([
      "pat",
      undefined,
      undefined,
      "gus",
    ])
  })

  it.each<[string, Partial<Guest>]>([
    ["walking to their room", { plan: "walk", room: "den" }],
    ["looking at their room", { plan: "inspect", room: "den" }],
    ["settled in", { plan: "stay", room: "den" }],
    ["on the way back", { plan: "return", room: "den", wrong: "bed" }],
    ["answered, and waiting for a key", { answer: "given" }],
  ])("doesn't start when %s", (_, change) => {
    const guests = [{ ...asking, ...change }]
    const start = gameOf({ ann: below }, { guests })
    expect(run(start, {}).players).toStrictEqual(start.players)
  })

  it("starts again with nobody after they have been answered", () => {
    const start = gameOf({ ann: below }, { guests: [asking] })
    const spoke = run(start, {})
    const since = spoke.players[0].talk!.since
    const heardAll = run(
      spoke,
      ...idle(asked("needsRoomByDay", since) - spoke.step),
    )
    const answered = run(heardAll, { ann: pick("weHaveRoom") })
    expect(answered.guests[0].answer).toBe("given")
    const heard = heardOut(world, answered, "ann", config)
    expect(heard.players[0].talk).toBeUndefined()
    const later = run(heard, ...idle(saidOut("needsRoomByDay") - START))
    expect(later.players).toStrictEqual(heard.players)
  })

  it("has something to say again once they set off for a room", () => {
    const given = { ...asking, answer: "given" } as const
    const keys = { den: annHas, loft: "rack" } as const
    const keyed = run(gameOf({ ann: below }, { keys, guests: [given] }), {
      ann: press,
    })
    expect(keyed.guests).toStrictEqual([
      { ...asking, plan: "walk", room: "den" },
    ])
    const complaining = { ...given, plan: "complain", room: "den" } as const
    const back = talking("willLookAgain", {
      guests: [complaining],
      ...lastOf("willLookAgain"),
    })
    const sent = run(back, {})
    expect(sent.guests).toStrictEqual([
      { ...asking, plan: "walk", room: "den" },
    ])
  })

  it("leaves a player who brings a key for them to give it", () => {
    const keys = { den: annHas, loft: "rack" } as const
    const places = { ann: below, bob: downFrom(asking, allTiles) }
    const start = gameOf(places, { keys, guests: [asking] })
    const next = run(start, {})
    expect(next.players.map(({ talk }) => talk?.line)).toEqual([
      undefined,
      "needsRoomByDay",
    ])
    const alone = gameOf({ ann: below }, { keys, guests: [asking] })
    const given = run(alone, {}, { ann: press })
    expect(given.guests[0]).toMatchObject({ plan: "walk", room: "den" })
    expect(given.players[0].talk).toEqual(saying("assigned", given.step).talk)
  })

  it("starts with one player each, for two guests in two rooms", () => {
    const dan: Guest = { ...asking, id: "dan", place: inside }
    const places = { ann: below, bob: inDen(inside.x - DEN_X, inside.y + 2000) }
    const next = run(gameOf(places, { guests: [asking, dan] }), {})
    expect(next.players.map(({ talk }) => talk)).toEqual([
      saying("needsRoomByDay", next.step).talk,
      saying("needsRoomByDay", next.step, "dan").talk,
    ])
  })

  it("is ignored when a door that someone else shuts ends the talk", () => {
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "lobby",
    )!
    // Ann in the hallway, talking through the open door to a guest a little
    // into the lobby, and bob in front of the door, to shut it.
    // Both are a little off its doorway, as it can't be shut on them.
    const ann = { x: door.x + door.width / 2 - 1, y: door.y + door.height / 2 }
    const place = { ...ann, x: ann.x + (allTiles - 1 / 2) * unitsPerTile }
    const game = busyMorning(innWorld, { seed: 1, players: ["ann", "bob"] })
    const talk = {
      guest: game.guests[0].id,
      line: "needsRoomByDay",
      since: 0,
    } as const
    const start: GameState = {
      ...game,
      players: [
        { id: "ann", place: ann, talk },
        { id: "bob", place: ann },
      ],
      guests: [{ ...game.guests[0], place }],
      doors: { ...game.doors, [door.id]: true },
    }
    const shut = frozenTick(innWorld, start, { bob: tap })
    expect(shut.doors[door.id]).toBe(false)
    const next = frozenTick(innWorld, shut, {})
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests[0]).toMatchObject({ answer: "none", ignored: true })
  })

  it("never starts through a wall, but does through an open door", () => {
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "lobby",
    )!
    // In front of the door in the hallway, and a little into the lobby
    const ann = { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    const place = { ...ann, x: ann.x + (allTiles - 1 / 2) * unitsPerTile }
    expect([findRoom(innWorld, ann), findRoom(innWorld, place)]).toEqual([
      "hallway",
      "lobby",
    ])
    const game = busyMorning(innWorld, { seed: 1, players: ["ann"] })
    const start = {
      ...game,
      players: [{ id: "ann", place: ann }],
      guests: [{ ...game.guests[0], place }],
    }
    const shut = frozenTick(innWorld, start, {})
    expect(shut.players[0].talk).toBeUndefined()
    const doors = { ...start.doors, [door.id]: true }
    const open = frozenTick(innWorld, { ...start, doors }, {})
    expect(open.players[0].talk?.line).toBe("needsRoom")
  })

  it("does nothing with a press that was still waiting to be a tap or a hold, once it is let go", () => {
    // Mud under her, by the door, so that E waits to tell a tap from a hold.
    const mud = { ...atGus, width: 2000, height: 1000, id: "mud", work: 0 }
    const near = { ...asking, place: downFrom(gus, -1) }
    const start = gameOf({ ann: atGus }, { guests: [near], mud: [mud] })
    const spoke = run(start, { ann: press })
    expect(spoke.players[0]).toStrictEqual({
      id: "ann",
      place: atGus,
      workIn: 0,
      ...saying("needsRoomByDay", spoke.step),
    })
    const heardAll = run(
      spoke,
      ...idle(asked("needsRoomByDay", spoke.step) - spoke.step),
    )
    const answered = run(heardAll, { ann: pick("weHaveRoom") })
    const heard = heardOut(world, answered, "ann", config)
    const after = run(heard, {}, {})
    expect(after.players[0].talk).toBeUndefined()
    expect(after.doors).toBe(start.doors)
    expect(after.mud).toEqual(start.mud)
  })

  it("leaves one who taps the guest to talk, and asks nobody else", () => {
    const places = { ann: below, bob: downFrom(asking, 0, 1000) }
    const start = gameOf(places, { guests: [asking] })
    const next = run(start, { ann: tap })
    expect(next.players).toStrictEqual([
      { id: "ann", place: below, ...saying("needsRoomByDay", next.step) },
      { id: "bob", place: places.bob },
    ])
  })

  describe("left with no answer", () => {
    const { playerSpeed } = config
    const { noneTiles } = config.earshot
    const atEdge = downFrom(asking, noneTiles, -playerSpeed / 2)
    const away = { ann: { ...NO_INPUT, moveY: 1 } } as const
    const complaining: Guest = {
      ...{ ...asking, plan: "complain", room: "den", wrong: "bed" },
    }

    it("is what walking off from their question leaves them", () => {
      const players = [
        { id: "ann", place: atEdge, ...saying("needsRoomByDay", START) },
      ]
      const left = run(gameOf({}, { guests: [asking], players }), away)
      expect(left.players[0].talk).toBeUndefined()
      expect(left.guests[0].answer).toBe("none")
    })

    it.each<[Guest, Line, Line]>([
      [asking, "needsRoomByDay", "needsRoomAgain"],
      [complaining, "complaint", "complaintAgain"],
    ])(
      "has them ask only the short question of whoever comes near: %#",
      (guest, line, again) => {
        const left = { ...guest, answer: "none" } as const
        const near = downFrom(guest, allTiles)
        const asked = run(gameOf({ ann: near }, { guests: [left] }), {})
        expect(asked.players[0].talk).toEqual(saying(again, asked.step).talk)
        expect(DIALOGUE[again].choices).toEqual(DIALOGUE[line].choices)
      },
    )
  })
})
