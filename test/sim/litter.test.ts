import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { litterIn } from "@/src/sim/litter"
import { isStuck } from "@/src/sim/walking"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { inRoom } from "../places"

const press = { ...NO_INPUT, interactPressed: true }
const pressing = (...ids: string[]): Inputs =>
  Object.fromEntries(ids.map((id) => [id, press]))
const putAway = { kind: "putAway" } as const
const carriedBy = (by: string) => ({ kind: "carried", by }) as const

/** Right on top of one of the things on the floor of room 2. */
const onto = (id: string): Place => {
  const thing = innWorld.rooms["room-2"].litter.find((each) => each.id === id)!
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
/** In the middle of the hallway, out of reach of everything. */
const inHallway = middleOf(innWorld.rooms.hallway.floors[0])

const gameOf = (
  places: Record<string, Place>,
  change: Partial<GameState> = {},
): GameState => ({
  ...createGame(innWorld, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  ...change,
})
/** The same game with the pillow in someone's hands. */
const withPillow = (by: string, state: GameState): GameState => ({
  ...state,
  litter: { ...state.litter, "pillow-1": carriedBy(by) },
})

/** A press, let go of in the next step. */
const tapOf = (state: GameState, id: string) => {
  const pressed = frozenTick(innWorld, state, {
    [id]: { ...press, interactHeld: true },
  })
  return frozenTick(innWorld, pressed)
}

describe("picking something up", () => {
  it("takes it off the floor with one press, and nothing else", () => {
    const start = gameOf({ ann: onto("tray-1"), bob: innWorld.desk })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...start,
      step: 1,
      litter: { ...start.litter, "tray-1": putAway },
    })
  })

  it("works with a key in hand, which stays there", () => {
    const keys: GameState["keys"] = {
      ...{ "room-1": "rack", "room-2": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: onto("towels-1") }, { keys })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["towels-1"]).toEqual(putAway)
    expect(next.keys).toBe(keys)
  })

  it("happens once when two press at the same thing at once", () => {
    const beside = { ...onto("tray-1"), y: onto("tray-1").y + 2000 }
    const start = gameOf({ ann: onto("tray-1"), bob: beside })
    const both = frozenTick(innWorld, start, pressing("ann", "bob"))
    const one = frozenTick(innWorld, start, pressing("ann"))
    expect(both).toEqual(one)
    // A press that comes too late finds nothing more there.
    expect(frozenTick(innWorld, both, pressing("bob"))).toEqual({
      ...{ ...both, step: 2 },
    })
  })

  it("works for two at two things in the same step", () => {
    const start = gameOf({ ann: onto("bottle-1"), bob: onto("towels-1") })
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter).toEqual({
      ...start.litter,
      ...{ "bottle-1": putAway, "towels-1": putAway },
    })
  })

  it("is a quick tap beside the bed, which holding makes", () => {
    const start = gameOf({
      ann: { ...onto("pillow-1"), y: inRoom("room-2", { x: 0, y: 31000 }).y },
    })
    const held = { ann: { ...NO_INPUT, interactHeld: true } }
    const pressed = frozenTick(innWorld, start, {
      ann: { ...press, interactHeld: true },
    })
    const tapped = frozenTick(innWorld, pressed)
    expect(tapped.litter["pillow-1"]).toEqual(carriedBy("ann"))
    expect(tapped.fixtures).toBe(start.fixtures)
    let state = pressed
    for (let i = 0; i < 100; i += 1) state = frozenTick(innWorld, state, held)
    expect(state.fixtures["bed-2"].done).toBe(true)
    expect(state.litter).toBe(start.litter)
  })
})

describe("carrying the pillow", () => {
  it("takes it into the hands with one press, and nothing else", () => {
    const start = gameOf({ ann: onto("pillow-1"), bob: innWorld.desk })
    expect(frozenTick(innWorld, start, pressing("ann"))).toEqual({
      ...withPillow("ann", start),
      step: 1,
    })
  })

  it("goes to the first listed of two who reach for it at once", () => {
    const beside = { ...onto("pillow-1"), x: onto("pillow-1").x - 2000 }
    for (const [first, second] of [
      ["ann", "bob"],
      ["bob", "ann"],
    ]) {
      const start = gameOf({ [first]: onto("pillow-1"), [second]: beside })
      const both = frozenTick(innWorld, start, pressing("ann", "bob"))
      expect(both).toEqual(frozenTick(innWorld, start, pressing(first)))
      expect(both.litter["pillow-1"]).toEqual(carriedBy(first))
    }
  })

  it("is with a key besides, which stays in hand", () => {
    const keys: GameState["keys"] = {
      ...{ "room-1": "rack", "room-2": { kind: "player", id: "ann" } },
    }
    const start = gameOf({ ann: onto("pillow-1") }, { keys })
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["pillow-1"]).toEqual(carriedBy("ann"))
    expect(next.keys).toBe(keys)
  })

  it("is put down at the feet with a press, where it lies like anything else", () => {
    const start = withPillow("ann", gameOf({ ann: inHallway }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    const [lying] = litterIn(innWorld, next, "hallway")
    expect(lying.id).toBe("pillow-1")
    const { x, y } = middleOf(lying)
    expect(Math.abs(x - inHallway.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(y - inHallway.y)).toBeLessThanOrEqual(1)
    expect(litterIn(innWorld, next, "room-2").map(({ id }) => id)).toEqual(
      expect.not.arrayContaining(["pillow-1"]),
    )
    // And it is picked up again.
    const again = frozenTick(innWorld, next, pressing("ann"))
    expect(again.litter).toEqual(start.litter)
  })

  it("leaves nothing else on the floor to pick up while it is in hand", () => {
    const start = withPillow("ann", gameOf({ ann: onto("tray-1") }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["tray-1"]).toEqual(start.litter["tray-1"])
    // It is put down there instead.
    expect(next.litter["pillow-1"]).toMatchObject({ kind: "floor" })
  })

  it("is put back on its bed with a quick tap there, and holding makes the bed", () => {
    const start = withPillow("ann", gameOf({ ann: besideBed("room-2") }))
    const tapped = tapOf(start, "ann")
    expect(tapped.litter["pillow-1"]).toEqual(putAway)
    expect(tapped.fixtures).toBe(start.fixtures)
    const held = { ann: { ...NO_INPUT, interactHeld: true } }
    let state = frozenTick(innWorld, start, {
      ann: { ...press, interactHeld: true },
    })
    for (let i = 0; i < 100; i += 1) state = frozenTick(innWorld, state, held)
    expect(state.fixtures["bed-2"].done).toBe(true)
    expect(state.litter["pillow-1"]).toEqual(carriedBy("ann"))
  })

  it("goes back on no bed but its own", () => {
    const start = withPillow("ann", gameOf({ ann: besideBed("room-1") }))
    const next = frozenTick(innWorld, start, pressing("ann"))
    expect(next.litter["pillow-1"]).toMatchObject({ kind: "floor" })
    expect(
      roomAt(innWorld, middleOf(litterIn(innWorld, next, "room-1")[0])),
    ).toBe("room-1")
  })

  it("is put down by whoever leaves for good, where they stand", () => {
    const start = withPillow("ann", gameOf({ ann: inHallway }))
    const away = (how: "briefly" | "forGood") =>
      frozenTick(innWorld, start, { ann: { ...NO_INPUT, away: how } }).litter
    expect(away("briefly")).toEqual(start.litter)
    expect(litterIn(innWorld, { litter: away("forGood") }, "hallway")).toEqual(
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
    expect(lying.id).toBe("pillow-1")
    // Somewhere one can stand
    const bob = { id: "bob", place: middleOf(lying) }
    const room = innWorld.rooms[innWorld.counter!.room]
    expect(isStuck(bob.place, room, CONFIG)).toBe(false)
    const found = { ...left, players: [...left.players, bob] }
    const next = frozenTick(innWorld, found, pressing("bob"))
    expect(next.litter["pillow-1"]).toEqual(carriedBy("bob"))
  })

  it("is done by one in one room while another does something in another", () => {
    const start = withPillow(
      "ann",
      gameOf({ ann: inHallway, bob: onto("tray-1") }),
    )
    const next = frozenTick(innWorld, start, pressing("ann", "bob"))
    expect(next.litter["tray-1"]).toEqual(putAway)
    expect(litterIn(innWorld, next, "hallway").map(({ id }) => id)).toEqual([
      "pillow-1",
    ])
  })
})
