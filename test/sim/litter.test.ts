import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bagIdOf, bigBagIdOf, litterIn, takeOut } from "@/src/sim/litter"
import { isInReach } from "@/src/sim/reach"
import { isStuck } from "@/src/sim/walking"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { NOBODY_COMES } from "./saturday"
import { frozenTick } from "./frozen"
import { inRoom } from "../places"
import { TAP } from "./states"

const pressing = (...ids: string[]): Inputs =>
  Object.fromEntries(ids.map((id) => [id, TAP]))
const putAway = { kind: "putAway" } as const
const carriedBy = (by: string) => ({ kind: "carried", by }) as const

/** Right on top of one of the things on the floor of room 1. */
const onto = (id: string): Place => {
  const thing = innWorld.rooms["room-1"].litter.find((each) => each.id === id)!
  return middleOf(thing)
}
/** In front of the foot of a room's bed, in reach of it. */
const besideBed = (room: string): Place => {
  const [bed] = innWorld.rooms[room].fixtures
  return {
    x: bed.x + bed.width / 2,
    y: bed.y + bed.height + CONFIG.reach / 2,
  }
}
/** In the hallway between the doors of rooms 3 and 1, out of reach of everything. */
const inHallway = {
  x: (["room-3", "room-1"] as const)
    .map((room) => innWorld.guestRooms[room].hallwayEntrance.x)
    .reduce((one, other) => (one + other) / 2),
  y: middleOf(innWorld.rooms.hallway.floors[0]).y,
}

const begun: GameState = {
  ...createGame(innWorld, { seed: 1, players: [] }),
  ...NOBODY_COMES,
  phone: { random: 1, day: 0, calls: [] },
}
/** With a guest who has been told to wait, so they change nothing meanwhile. */
const gameOf = (
  places: Record<string, Place>,
  change: Partial<GameState> = {},
): GameState => ({
  ...begun,
  guests: begun.guests.map((guest) => ({ ...guest, answer: "told" })),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  ...change,
})
/** The same game with the pillow in someone's hands. */
const withPillow = (by: string, state: GameState): GameState => ({
  ...state,
  litter: { ...state.litter, "room-1-pillow": carriedBy(by) },
})

/** A press, let go of in the next step. */
const tapOf = (state: GameState, id: string) => {
  const pressed = frozenTick(innWorld, state, {
    [id]: { ...TAP, interactHeld: true },
  })
  return frozenTick(innWorld, pressed)
}

describe("picking something up", () => {
  it("takes it into the hands with one press, and nothing else", () => {
    // Bob is far enough from the guest at the desk not to be asked.
    const [far] = innWorld.playerStarts
    const start = gameOf({ ann: onto("room-1-towels"), bob: far })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      litter: { ...start.litter, "room-1-towels": carriedBy("ann") },
    })
  })

  it("works with a key in hand, which stays there", () => {
    const keys: GameState["keys"] = {
      ...{ "room-3": "rack", "room-1": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: onto("room-1-towels") }, { keys })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-towels"]).toEqual(carriedBy("ann"))
    expect(next.keys).toBe(keys)
  })

  it("happens once when two press at the same thing at once", () => {
    const beside = {
      ...onto("room-1-towels"),
      x: onto("room-1-towels").x + 2000,
    }
    const start = gameOf({ ann: onto("room-1-towels"), bob: beside })
    const both = frozenTick(innWorld, start, pressing("ann", "bob"))
    const one = frozenTick(innWorld, start, pressing("ann"))
    expect(both).toEqual(one)
    // A press that comes too late finds nothing more there.
    expect(frozenTick(innWorld, both, pressing("bob"))).toEqual({
      ...{ ...both, step: 2 },
    })
  })

  it("works for two at two things in the same step", () => {
    const start = gameOf({
      ann: onto("room-1-bottle"),
      bob: onto("room-1-towels"),
    })
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter).toEqual({
      ...start.litter,
      ...{
        "room-1-bottle": carriedBy("ann"),
        "room-1-towels": carriedBy("bob"),
      },
    })
  })

  it("is a quick tap beside the bed, which holding makes", () => {
    const start = gameOf({
      ann: {
        ...onto("room-1-pillow"),
        y: inRoom("room-1", { x: 0, y: 31000 }).y,
      },
    })
    const held = { ann: { ...NO_INPUT, interactHeld: true } }
    const pressed = frozenTick(innWorld, start, {
      ann: { ...TAP, interactHeld: true },
    })
    const tapped = frozenTick(innWorld, pressed)
    expect(tapped.litter["room-1-pillow"]).toEqual(carriedBy("ann"))
    expect(tapped.fixtures).toBe(start.fixtures)
    let state = pressed
    for (let i = 0; i < 100; i += 1) state = frozenTick(innWorld, state, held)
    expect(state.fixtures["bed-1"].done).toBe(true)
    expect(state.litter).toBe(start.litter)
  })
})

describe("carrying the pillow", () => {
  it("takes it into the hands with one press, and nothing else", () => {
    const start = gameOf({
      ann: onto("room-1-pillow"),
      bob: innWorld.playerStarts[0],
    })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...withPillow("ann", start),
      step: 1,
    })
  })

  it("goes to the first listed of two who reach for it at once", () => {
    const beside = {
      ...onto("room-1-pillow"),
      x: onto("room-1-pillow").x - 2000,
    }
    for (const [first, second] of [
      ["ann", "bob"],
      ["bob", "ann"],
    ]) {
      const start = gameOf({ [first]: onto("room-1-pillow"), [second]: beside })
      const both = frozenTick(innWorld, start, pressing("ann", "bob"))
      expect(both).toEqual(frozenTick(innWorld, start, pressing(first)))
      expect(both.litter["room-1-pillow"]).toEqual(carriedBy(first))
    }
  })

  it("is with a key besides, which stays in hand", () => {
    const keys: GameState["keys"] = {
      ...{ "room-3": "rack", "room-1": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: onto("room-1-pillow") }, { keys })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-pillow"]).toEqual(carriedBy("ann"))
    expect(next.keys).toBe(keys)
  })

  it("is put down at the feet with a press, where it lies like anything else", () => {
    const start = withPillow("ann", gameOf({ ann: inHallway }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    const [lying] = litterIn(innWorld, next, "hallway")
    expect(lying.id).toBe("room-1-pillow")
    const { x, y } = middleOf(lying)
    expect(Math.abs(x - inHallway.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(y - inHallway.y)).toBeLessThanOrEqual(1)
    expect(litterIn(innWorld, next, "room-1").map(({ id }) => id)).toEqual(
      expect.not.arrayContaining(["room-1-pillow"]),
    )
    // And it is picked up again.
    const again = frozenTick(innWorld, next, pressing("ann"))
    expect(again.litter).toEqual(start.litter)
  })

  it("leaves nothing else on the floor to pick up while it is in hand", () => {
    const start = withPillow("ann", gameOf({ ann: onto("room-1-tray") }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-tray"]).toEqual(start.litter["room-1-tray"])
    // It is put down there instead.
    expect(next.litter["room-1-pillow"]).toMatchObject({ kind: "floor" })
  })

  it("is put back on its bed with a quick tap there, and holding makes the bed", () => {
    const start = withPillow("ann", gameOf({ ann: besideBed("room-1") }))
    const tapped = tapOf(start, "ann")
    expect(tapped.litter["room-1-pillow"]).toEqual(putAway)
    expect(tapped.fixtures).toBe(start.fixtures)
    const held = { ann: { ...NO_INPUT, interactHeld: true } }
    let state = frozenTick(innWorld, start, {
      ann: { ...TAP, interactHeld: true },
    })
    for (let i = 0; i < 100; i += 1) state = frozenTick(innWorld, state, held)
    expect(state.fixtures["bed-1"].done).toBe(true)
    expect(state.litter["room-1-pillow"]).toEqual(carriedBy("ann"))
  })

  it("goes back on no bed but its own", () => {
    const start = withPillow("ann", gameOf({ ann: besideBed("room-3") }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-pillow"]).toMatchObject({ kind: "floor" })
    expect(
      roomAt(innWorld, middleOf(litterIn(innWorld, next, "room-3")[0])),
    ).toBe("room-3")
  })

  it("is put down by whoever leaves for good, where they stand", () => {
    const start = withPillow("ann", gameOf({ ann: inHallway }))
    const away = (how: "briefly" | "forGood") =>
      frozenTick(innWorld, start, { ann: { ...NO_INPUT, away: how } }).litter
    expect(away("briefly")).toEqual(start.litter)
    const left = { ...start, litter: away("forGood") }
    expect(litterIn(innWorld, left, "hallway")).toEqual(
      litterIn(
        innWorld,
        frozenTick(innWorld, start, pressing("ann")),
        "hallway",
      ),
    )
  })

  it("is put down where others can pick it up, by whoever leaves for good behind the counter", () => {
    const behind = middleOf(innWorld.counter!.behind)
    const start = withPillow("ann", gameOf({ ann: behind }))
    const left = frozenTick(innWorld, start, {
      ann: { ...NO_INPUT, away: "forGood" },
    })
    const [lying] = litterIn(innWorld, left, innWorld.counter!.room)
    expect(lying.id).toBe("room-1-pillow")
    // Somewhere one can stand
    const bob = { id: "bob", place: middleOf(lying) }
    const room = innWorld.rooms[innWorld.counter!.room]
    expect(isStuck(bob.place, room, CONFIG)).toBe(false)
    const found = { ...left, players: [...left.players, bob] }
    const next = frozenTick(innWorld, found, pressing("bob"))
    expect(next.litter["room-1-pillow"]).toEqual(carriedBy("bob"))
  })

  it("is done by one in one room while another does something in another", () => {
    const start = withPillow(
      "ann",
      gameOf({ ann: inHallway, bob: onto("room-1-tray") }),
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter["room-1-tray"]).toEqual(carriedBy("bob"))
    expect(litterIn(innWorld, next, "hallway").map(({ id }) => id)).toEqual([
      "room-1-pillow",
    ])
  })
})

/** To the left of a room's bin, in reach of it and of nothing else. */
const besideBin = (room: string): Place => {
  const bin = innWorld.rooms[room].bin!
  return { x: bin.x - CONFIG.reach / 2, y: bin.y + bin.height / 2 }
}
/** The same game with these things in these hands. */
const holding = (
  state: GameState,
  held: Record<string, string>,
): GameState => ({
  ...state,
  litter: {
    ...state.litter,
    ...Object.fromEntries(
      Object.entries(held).map(([by, id]) => [id, carriedBy(by)]),
    ),
  },
})
const withBins = (state: GameState, bins: Record<string, number>) => ({
  ...state,
  bins: { ...state.bins, ...bins },
})

/** What a guest forgot, and where in their room it goes. */
const FORGOTTEN = [
  ["shoe", "wardrobe"],
  ["sock", "wardrobe"],
  ["book", "writing-desk"],
  ["cards", "writing-desk"],
] as const

describe.each(FORGOTTEN)("the %s that a guest forgot", (kind, into) => {
  const { id } = innWorld.rooms["room-1"].litter.find(
    (thing) => thing.kind === kind,
  )!
  /** At the front of what it goes in, in reach of it and of nothing else. */
  const beside = (room: string): Place => {
    const { furniture } = innWorld.rooms[room]
    const it = furniture.find((piece) => piece.kind === into)!
    const below = it.y + it.height + CONFIG.playerHalfSize + 1
    return { x: it.x + it.width / 2, y: below }
  }

  it(`goes in or on the ${into} of its room with a press there, and nothing else`, () => {
    const start = holding(gameOf({ ann: beside("room-1") }), { ann: id })
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toEqual({
      ...{ kind: "tidyAway", id, thing: kind, into, room: "room-1" },
    })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      litter: { ...start.litter, [id]: putAway },
    })
  })

  it("goes in no other room's, and in no bin", () => {
    for (const place of [beside("room-3"), besideBin("room-1")]) {
      const start = holding(gameOf({ ann: place }), { ann: id })
      const next = frozenTick(innWorld, start, pressing("ann"))
      expect(next.litter[id]).not.toEqual(putAway)
      expect(next.bins).toBe(start.bins)
    }
  })
})

describe("the towels", () => {
  /** Below a guest room's towel rail, in reach of it, in its bathroom. */
  const belowRail = (room: string): Place => {
    const { bathroom } = innWorld.guestRooms[room]
    const rail = innWorld.rooms[bathroom!].rail!
    const below = rail.y + rail.height + CONFIG.playerHalfSize + 1
    return { x: rail.x + rail.width / 2, y: below }
  }
  const withTowels = (by: string, state: GameState): GameState => ({
    ...state,
    litter: { ...state.litter, "room-1-towels": carriedBy(by) },
  })

  it("are hung back on the rail in room 1's bathroom with a press there, and nothing else", () => {
    const start = withTowels(
      "ann",
      gameOf({ ann: belowRail("room-1"), bob: innWorld.playerStarts[0] }),
    )
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toEqual({
      kind: "hangBack",
      id: "room-1-towels",
      room: "room-1-bathroom",
    })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      litter: { ...start.litter, "room-1-towels": putAway },
    })
  })

  it("hang on no rail but their own room's", () => {
    const start = withTowels("ann", gameOf({ ann: belowRail("room-3") }))
    const [ann] = start.players
    const { tap } = interactionsOf(innWorld, start, ann, CONFIG)
    expect(tap?.kind).not.toBe("hangBack")
    // The door beside it is what a press is for there.
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter).toBe(start.litter)
  })

  it("go in no bin, which they are put down by instead", () => {
    const start = withTowels("ann", gameOf({ ann: besideBin("room-1") }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-towels"]).toMatchObject({ kind: "floor" })
    expect(next.bins).toBe(start.bins)
  })

  it("are hung back by one while another picks up the tray in room 1", () => {
    const start = withTowels(
      "ann",
      gameOf({ ann: belowRail("room-1"), bob: onto("room-1-tray") }),
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter).toEqual({
      ...start.litter,
      ...{ "room-1-towels": putAway, "room-1-tray": carriedBy("bob") },
    })
  })

  it("are hung back once, by who carries them, with another at the rail too", () => {
    const rail = innWorld.rooms[innWorld.guestRooms["room-1"].bathroom!].rail!
    const beside = {
      ...belowRail("room-1"),
      x: belowRail("room-1").x - CONFIG.unitsPerTile,
    }
    expect(isInReach(beside, rail, CONFIG)).toBe(true)
    for (const [first, second] of [
      ["ann", "bob"],
      ["bob", "ann"],
    ]) {
      const places = { [first]: belowRail("room-1"), [second]: beside }
      const start = withTowels("ann", gameOf(places))
      const next = frozenTick(innWorld, start, pressing("ann", "bob"))
      expect(next.litter).toEqual({ ...start.litter, "room-1-towels": putAway })
      expect(next.bins).toBe(start.bins)
      expect(next.bags).toBe(start.bags)
    }
  })
})

describe("rubbish and the bins", () => {
  it("has the bottle and the tray carried, like the pillow", () => {
    for (const id of ["room-1-bottle", "room-1-tray"]) {
      const start = gameOf({ ann: onto(id) })
      const next = frozenTick(innWorld, start, pressing("ann"))
      expect(next.litter).toEqual({ ...start.litter, [id]: carriedBy("ann") })
    }
  })

  it("drops what is in hand into the bin with a press there, and nothing else", () => {
    for (const room of ["room-3", "room-1"]) {
      const start = withBins(
        holding(
          gameOf({ ann: besideBin(room), bob: innWorld.playerStarts[0] }),
          {
            ann: "room-1-bottle",
          },
        ),
        { [room]: 0 },
      )
      expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
        ...start,
        step: 1,
        litter: { ...start.litter, "room-1-bottle": putAway },
        bins: { ...start.bins, [room]: 1 },
      })
    }
  })

  it("takes nothing more once it is full, and says so", () => {
    const start = withBins(
      holding(gameOf({ ann: besideBin("room-1") }), { ann: "room-1-tray" }),
      { "room-1": CONFIG.binHolds },
    )
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toEqual({
      kind: "binFull",
      room: "room-1",
    })
    // Nor is the tray put down there.
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
    })
  })

  it("takes more once the inn has bigger ones, in every room and from anybody", () => {
    const { holds } = CONFIG.innShop.biggerBins
    expect(holds).toBeGreaterThan(CONFIG.binHolds)
    const inHand = {
      "room-1": "room-1-tray",
      "room-3": "room-1-bottle",
    } as const
    const ELSEWHERE = innWorld.rooms.lobby.markers["front-door"]
    for (const [room, id] of Object.entries(inHand)) {
      const withIn = (count: number): GameState => ({
        ...withBins(
          holding(gameOf({ ann: ELSEWHERE, bob: besideBin(room) }), {
            bob: id,
          }),
          { [room]: count },
        ),
        innOwns: ["biggerBins"],
      })
      const start = withIn(CONFIG.binHolds)
      const next = frozenTick(innWorld, start, pressing("bob"))
      expect(next.bins[room]).toBe(CONFIG.binHolds + 1)
      expect(next.litter[id]).toEqual(putAway)
      // It is full in the end as well.
      const full = withIn(holds)
      const { tap } = interactionsOf(innWorld, full, full.players[1], CONFIG)
      expect(tap).toEqual({ kind: "binFull", room })
    }
  })

  it("takes no pillow, which is put down instead", () => {
    const start = holding(gameOf({ ann: besideBin("room-1") }), {
      ann: "room-1-pillow",
    })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["room-1-pillow"]).toMatchObject({ kind: "floor" })
    expect(next.bins).toBe(start.bins)
  })

  it("takes in the first listed of two who drop something in its last space at once", () => {
    const bin = innWorld.rooms["room-1"].bin!
    const below = { x: bin.x + bin.width / 2, y: bin.y + bin.height + 2000 }
    for (const [first, second] of [
      ["ann", "bob"],
      ["bob", "ann"],
    ]) {
      const places = { [first]: besideBin("room-1"), [second]: below }
      const start = withBins(
        holding(gameOf(places), { ann: "room-1-bottle", bob: "room-1-tray" }),
        { "room-1": CONFIG.binHolds - 1 },
      )
      const [ann, bob] = ["ann", "bob"].map((id) =>
        start.players.find((each) => each.id === id)!,
      )
      for (const player of [ann, bob]) {
        const { tap } = interactionsOf(innWorld, start, player, CONFIG)
        expect(tap?.kind).toBe("throwAway")
      }
      const both = frozenTick(innWorld, start, pressing("ann", "bob"))
      expect(both).toEqual(frozenTick(innWorld, start, pressing(first)))
      expect(both.bins["room-1"]).toBe(CONFIG.binHolds)
      const kept = first === "ann" ? "room-1-tray" : "room-1-bottle"
      expect(both.litter[kept]).toEqual(carriedBy(second))
    }
  })

  it("takes from two in two rooms at once", () => {
    const start = holding(
      gameOf({ ann: besideBin("room-3"), bob: besideBin("room-1") }),
      { ann: "room-1-bottle", bob: "room-1-tray" },
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter).toEqual({
      ...start.litter,
      ...{ "room-1-bottle": putAway, "room-1-tray": putAway },
    })
    expect(next.bins).toEqual({
      ...start.bins,
      "room-3": start.bins["room-3"] + 1,
      "room-1": start.bins["room-1"] + 1,
    })
  })
})

describe("bags", () => {
  it("is taken out of a bin with something in it by E with empty hands, which empties it", () => {
    for (const room of ["room-3", "room-1"]) {
      const start = withBins(
        gameOf({ ann: besideBin(room), bob: innWorld.playerStarts[0] }),
        { [room]: 1 },
      )
      const next = frozenTick(innWorld, start, pressing("ann"))
      expect(Object.values(next.bags)).toEqual([carriedBy("ann")])
      expect(next).toEqual({
        ...start,
        step: 1,
        bins: { ...start.bins, [room]: 0 },
        bags: next.bags,
      })
    }
  })

  it("isn't in an empty bin, where E does nothing", () => {
    const start = withBins(gameOf({ ann: besideBin("room-1") }), {
      "room-1": 0,
    })
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toBeNull()
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
    })
  })

  it("is taken out with a key in hand, but not with anything else", () => {
    const keys: GameState["keys"] = {
      ...{ "room-3": "rack", "room-1": { kind: "player", id: "ann" } },
    }
    const start = withBins(gameOf({ ann: besideBin("room-1") }, { keys }), {
      "room-1": 1,
    })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(Object.values(next.bags)).toEqual([carriedBy("ann")])
    expect(next.keys).toBe(keys)
    const withPillowToo = holding(start, { ann: "room-1-pillow" })
    const put = frozenTick(innWorld, withPillowToo, pressing("ann"))
    expect(put.bags).toEqual({})
    expect(put.bins).toBe(start.bins)
    expect(put.litter["room-1-pillow"]).toMatchObject({ kind: "floor" })
  })

  it("goes to the first listed of two who reach for it at once, and is one", () => {
    const bin = innWorld.rooms["room-1"].bin!
    const below = { x: bin.x + bin.width / 2, y: bin.y + bin.height + 2000 }
    for (const [first, second] of [
      ["ann", "bob"],
      ["bob", "ann"],
    ]) {
      const places = { [first]: besideBin("room-1"), [second]: below }
      const start = withBins(gameOf(places), { "room-1": 1 })
      for (const player of start.players) {
        const { tap } = interactionsOf(innWorld, start, player, CONFIG)
        expect(tap).toEqual({ kind: "takeOut", room: "room-1" })
      }
      const both = frozenTick(innWorld, start, pressing("ann", "bob"))
      expect(both).toEqual(frozenTick(innWorld, start, pressing(first)))
      expect(Object.values(both.bags)).toEqual([carriedBy(first)])
    }
  })

  it("isn't lost if another is taken out of the bin in the same step", () => {
    const bags = { [bagIdOf("room-1", 7)]: carriedBy("ann") }
    // Somebody has thrown something in since, and Sally is done with the bin.
    const refilled = { bins: { "room-1": 1 }, bags }
    const tap = { kind: "takeOut", room: "room-1" } as const
    expect(takeOut(refilled, tap, "sally", 7)).toEqual(refilled)
  })

  it("is taken out of two bins in two rooms at once, as two", () => {
    const start = withBins(
      gameOf({ ann: besideBin("room-3"), bob: besideBin("room-1") }),
      { "room-3": 1, "room-1": CONFIG.binHolds },
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.bins).toEqual({ ...start.bins, "room-3": 0, "room-1": 0 })
    expect(Object.values(next.bags)).toEqual([
      carriedBy("ann"),
      carriedBy("bob"),
    ])
  })

  it("is put down at the feet with a press, and taken up again, as one thing at a time", () => {
    const bags = { "bag-a": carriedBy("ann") }
    const start = withBins(
      gameOf({ ann: inHallway, bob: besideBin("room-1") }, { bags }),
      { "room-1": 1 },
    )
    const next = frozenTick(innWorld, start, pressing("ann"))
    const [lying] = litterIn(innWorld, next, "hallway")
    expect(lying).toMatchObject({ id: "bag-a", kind: "bag", ...CONFIG.bagSize })
    const { x, y } = middleOf(lying)
    expect(Math.abs(x - inHallway.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(y - inHallway.y)).toBeLessThanOrEqual(1)
    expect(frozenTick(innWorld, next, pressing("ann")).bags).toEqual(bags)
    // Nor is another taken out with it in hand.
    const atBin = {
      ...start,
      players: [{ id: "ann", place: besideBin("room-1") }],
    }
    const put = frozenTick(innWorld, atBin, pressing("ann"))
    expect(put.bins).toBe(atBin.bins)
    expect(put.bags["bag-a"]).toMatchObject({ kind: "floor" })
  })

  it("is put down by whoever leaves for good, where they stand, with their key hung up", () => {
    const bags = { "bag-a": carriedBy("ann") }
    const keys: GameState["keys"] = {
      ...{ "room-3": "rack", "room-1": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: inHallway }, { bags, keys })
    const left = frozenTick(innWorld, start, {
      ann: { ...NO_INPUT, away: "forGood" },
    })
    expect(left.keys["room-1"]).toBe("rack")
    expect(litterIn(innWorld, left, "hallway")).toEqual(
      litterIn(
        innWorld,
        frozenTick(innWorld, start, pressing("ann")),
        "hallway",
      ),
    )
    expect(left.bags["bag-a"]).toMatchObject({ kind: "floor" })
  })
})

describe("the big bin in the street", () => {
  const { street } = innWorld.rooms
  const bigBin = street.dumpster!
  /** Below it, in reach, at so far along it from its west end. */
  const belowBigBin = (along = bigBin.width / 2): Place => ({
    x: bigBin.x + along,
    y: bigBin.y + bigBin.height + CONFIG.playerHalfSize + 1,
  })

  it("takes the bag in hand with a press there, for good, and nothing else", () => {
    const bags = { "bag-a": carriedBy("ann") }
    const start = gameOf(
      { ann: belowBigBin(), bob: innWorld.playerStarts[0] },
      { bags },
    )
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toEqual({
      kind: "dump",
      id: "bag-a",
    })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      bags: {},
    })
  })

  it("takes neither rubbish nor the pillow, which are put down instead", () => {
    for (const id of ["room-1-bottle", "room-1-pillow"]) {
      const start = holding(gameOf({ ann: belowBigBin() }), { ann: id })
      const next = frozenTick(innWorld, start, pressing("ann"))
      expect(next.litter[id]).toMatchObject({ kind: "floor" })
      expect(litterIn(innWorld, next, "street").map((each) => each.id)).toEqual(
        [id],
      )
    }
  })

  it("is nothing to empty hands, nor to a bag out of reach of it", () => {
    const start = gameOf({ ann: belowBigBin() })
    const [ann] = start.players
    expect(interactionsOf(innWorld, start, ann, CONFIG).tap).toBeNull()
    const far = street.markers["front-door"]
    const bags = { "bag-a": carriedBy("ann") }
    const away = gameOf({ ann: far }, { bags })
    expect(isInReach(far, bigBin, CONFIG)).toBe(false)
    const [stillAnn] = away.players
    expect(interactionsOf(innWorld, away, stillAnn, CONFIG).tap).not.toEqual({
      kind: "dump",
      id: "bag-a",
    })
  })

  it("takes the bags of two who throw at once, each once", () => {
    const bags = { "bag-a": carriedBy("ann"), "bag-b": carriedBy("bob") }
    const places = { ann: belowBigBin(0), bob: belowBigBin(bigBin.width) }
    const start = gameOf(places, { bags })
    const both = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(both.bags).toEqual({})
    // And again, with nothing left in hand: nothing more goes, nor is put down.
    const again = frozenTick(innWorld, both, pressing("ann", "bob"))
    expect(again.bags).toEqual({})
    expect(litterIn(innWorld, again, "street")).toEqual([])
  })

  it("takes a bag in the street while another takes one out in room 1", () => {
    const bags = { "bag-a": carriedBy("ann") }
    const start = withBins(
      gameOf({ ann: belowBigBin(), bob: besideBin("room-1") }, { bags }),
      { "room-1": 1 },
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.bins["room-1"]).toBe(0)
    expect(Object.values(next.bags)).toEqual([carriedBy("bob")])
  })
})

describe("the big can in the supply closet", () => {
  const [CLOSET, { can, furniture }] = Object.entries(innWorld.rooms).find(
    ([, room]) => room.can,
  )!
  const { canHolds } = CONFIG
  const linens = furniture.find(({ kind }) => kind === "towels")!
  /** Two places in reach of it: left of it, and by its corner. */
  const leftOf = {
    x: can!.x - CONFIG.playerHalfSize - 1,
    y: can!.y + can!.height / 2 - 1,
  }
  const byCorner = {
    x: can!.x - CONFIG.playerHalfSize - 1,
    y: can!.y - CONFIG.playerHalfSize / 4,
  }
  const both = (one: string, other: string) => ({
    [one]: leftOf,
    [other]: byCorner,
  })
  const withCan = (
    places: Record<string, Place>,
    count: number,
    bags: GameState["bags"] = {},
  ) => gameOf(places, { cans: { [CLOSET]: count }, bags })
  const tapFor = (state: GameState, id = "ann") =>
    interactionsOf(
      innWorld,
      state,
      state.players.find((player) => player.id === id)!,
      CONFIG,
    ).tap
  const next = (state: GameState, ...ids: string[]) =>
    frozenTick(innWorld, state, pressing(...ids))
  const orders = [
    ["ann", "bob"],
    ["bob", "ann"],
  ] as const
  const bag = { "bag-a": carriedBy("ann") }
  const BIG = bigBagIdOf(CLOSET, 0)
  const bigBag = { [BIG]: carriedBy("ann") }

  it("is empty at first, holds 8 bags, and there is one", () => {
    expect(begun.cans).toEqual({ [CLOSET]: 0 })
    expect(canHolds).toBe(8)
  })

  it("takes the bag in hand with a press there, and nothing else, also as others are elsewhere", () => {
    for (const bob of [innWorld.playerStarts[0], besideBin("room-1")])
      for (const count of [0, canHolds - 1]) {
        const start = withCan({ ann: leftOf, bob }, count, bag)
        expect(tapFor(start)).toEqual({
          ...{ kind: "putInCan", id: "bag-a", room: CLOSET },
        })
        expect(next(start, "ann")).toEqual({
          ...start,
          step: 1,
          cans: { [CLOSET]: count + 1 },
          bags: {},
        })
      }
  })

  it("takes nothing more once it is full, and says so", () => {
    const start = withCan({ ann: leftOf }, canHolds, bag)
    expect(tapFor(start)).toEqual({ kind: "canFull", room: CLOSET })
    expect(next(start, "ann")).toEqual({ ...start, step: 1 })
  })

  it("gives all its bags as one big bag to empty hands, and is empty again", () => {
    for (const count of [1, canHolds]) {
      const start = withCan({ ann: leftOf }, count)
      expect(tapFor(start)).toEqual({ kind: "emptyCan", room: CLOSET })
      expect(next(start, "ann")).toEqual({
        ...start,
        step: 1,
        cans: { [CLOSET]: 0 },
        bags: count > 1 ? { [BIG]: { ...carriedBy("ann"), count } } : bigBag,
      })
    }
  })

  it("is nothing to empty hands while it is empty", () => {
    const start = withCan({ ann: leftOf }, 0)
    expect(tapFor(start)).toBeNull()
    expect(next(start, "ann")).toEqual({ ...start, step: 1 })
  })

  it("takes neither the big bag back, nor rubbish, nor the pillow, which are put down instead", () => {
    const start = withCan({ ann: leftOf }, 1, bigBag)
    expect(tapFor(start)).toEqual({
      ...{ kind: "putDown", id: BIG, thing: "bigBag" },
    })
    const down = next(start, "ann")
    expect(down.cans).toBe(start.cans)
    expect(down.bags[BIG]).toMatchObject({ kind: "floor" })
    for (const id of ["room-1-bottle", "room-1-pillow"]) {
      const held = holding(withCan({ ann: leftOf }, 1), { ann: id })
      expect(tapFor(held)?.kind).toBe("putDown")
    }
  })

  it("has its big bag lie at one's feet as large as it is, and picked up again", () => {
    const start = withCan({ ann: inHallway }, 0, bigBag)
    const down = next(start, "ann")
    const [lying] = litterIn(innWorld, down, "hallway")
    expect(lying).toMatchObject({
      ...{ id: BIG, kind: "bigBag", ...CONFIG.bigBagSize },
    })
    const middle = middleOf(lying)
    expect(Math.abs(middle.x - inHallway.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(middle.y - inHallway.y)).toBeLessThanOrEqual(1)
    expect(next(down, "ann").bags).toEqual(bigBag)
    // And whoever leaves for good puts it down there too.
    const left = frozenTick(innWorld, start, {
      ann: { ...NO_INPUT, away: "forGood" },
    })
    expect(left.bags).toEqual(down.bags)
    const { width, height } = CONFIG.bagSize
    expect(CONFIG.bigBagSize.width).toBeGreaterThan(width)
    expect(CONFIG.bigBagSize.height).toBeGreaterThan(height)
  })

  it("takes the first listed of two who put a bag in its last space at once", () => {
    for (const [first, second] of orders) {
      const bags = { "bag-a": carriedBy("ann"), "bag-b": carriedBy("bob") }
      const start = withCan(both(first, second), canHolds - 1, bags)
      for (const id of [first, second])
        expect(tapFor(start, id)?.kind).toBe("putInCan")
      const after = next(start, "ann", "bob")
      expect(after.cans).toEqual({ [CLOSET]: canHolds })
      expect(Object.values(after.bags)).toEqual([carriedBy(second)])
    }
  })

  it("gives one big bag to the first listed of two who empty it at once", () => {
    for (const [first, second] of orders) {
      const start = withCan(both(first, second), 3)
      const after = next(start, "ann", "bob")
      expect(after.cans).toEqual({ [CLOSET]: 0 })
      expect(after.bags).toEqual({ [BIG]: { ...carriedBy(first), count: 3 } })
    }
  })

  it("loses no bag as one puts one in and another empties it at once", () => {
    for (const [first, second] of orders) {
      const start = withCan(both(first, second), 3, bag)
      const after = next(start, "ann", "bob")
      // Ann's is in the big one if she was first, and else in the can.
      expect(after.cans).toEqual({ [CLOSET]: first === "ann" ? 0 : 1 })
      const count = first === "ann" ? 4 : 3
      expect(after.bags).toEqual({ [BIG]: { ...carriedBy("bob"), count } })
    }
  })

  it("isn't emptied twice in a step, by a third after another bag has gone in", () => {
    const places = { bob: leftOf, ann: byCorner, cat: leftOf }
    const after = next(withCan(places, 3, bag), "ann", "bob", "cat")
    expect(after.cans).toEqual({ [CLOSET]: 1 })
    expect(after.bags).toEqual({ [BIG]: { ...carriedBy("bob"), count: 3 } })
  })

  it("leaves the towels and the door to who stands by them, full or not", () => {
    const { entrance } = innWorld.rooms[CLOSET].markers
    const byTowels = {
      x: linens.x + linens.width / 2,
      y: linens.y + linens.height + CONFIG.playerHalfSize + 1,
    }
    for (const count of [0, canHolds]) {
      expect(tapFor(withCan({ ann: byTowels }, count))).toEqual({
        kind: "takeTowel",
      })
      expect(tapFor(withCan({ ann: entrance }, count))?.kind).toBe("door")
      expect(tapFor(withCan({ ann: entrance }, count, bag))?.kind).toBe("door")
    }
  })

  it("has its big bag go in the big bin in the street, and a single one still", () => {
    const { dumpster } = innWorld.rooms.street
    const below = {
      x: dumpster!.x + dumpster!.width / 2,
      y: dumpster!.y + dumpster!.height + CONFIG.playerHalfSize + 1,
    }
    for (const bags of [bag, bigBag]) {
      // While bob empties the can, in the closet
      const start = withCan({ ann: below, bob: leftOf }, 2, bags)
      expect(tapFor(start)).toMatchObject({ kind: "dump" })
      const alone = next(start, "ann")
      expect(alone.bags).toEqual({})
      expect(alone.cans).toBe(start.cans)
    }
    const start = withCan({ ann: below, bob: leftOf }, 2, bag)
    const after = next(start, "ann", "bob")
    expect(after.bags).toEqual({ [BIG]: { ...carriedBy("bob"), count: 2 } })
    expect(after.cans).toEqual({ [CLOSET]: 0 })
  })
})
