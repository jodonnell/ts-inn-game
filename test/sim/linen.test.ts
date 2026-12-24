import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { withLinenUsed } from "@/src/sim/linen"
import { litterIn } from "@/src/sim/litter"
import { isToMakeUp } from "@/src/sim/makingUp"
import { innWorld as world } from "@/src/sim/rooms"
import type { FixtureState, GameState } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { roomAt, type Place, type Rect } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { Story } from "./play"
import { fridayNight } from "./saturday"
import { towelsOf } from "./towelsOf"
import { dusted } from "../dusted"
import { doorIdOf } from "@/src/sim/buildWorld"

/*
 * The bed of a guest who has checked out: stripped, and made with clean linen. See
 * linen.ts.
 */

const [ROOM, OTHER] = ["room-2", "room-4"]
const CLOSET = "supply-closet"
const bed = bedOf(world, ROOM)!
const shelves = world.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "linens",
)!
const below = ({ x, y, width, height }: Rect): Place => ({
  x: x + Math.round(width / 2),
  y: y + height + CONFIG.playerHalfSize + 1,
})
const BY_SHELVES = below(shelves)
/** By its foot, at the side where nothing else is. */
const besideBed = (room: string): Place => {
  const { x, y, width, height } = bedOf(world, room)!
  const off = CONFIG.playerHalfSize + 1
  return { x: x + width + off, y: y + height - off }
}
const BY_BED = besideBed(ROOM)

const PRESS = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }

const USED: FixtureState = { done: false, work: 0, linen: "used" }
const BARE: FixtureState = { done: false, work: 0, linen: "none" }
const night = fridayNight(world)
/** An inn that nobody stays in, with all done but for these beds. */
const inn = (
  places: Readonly<Record<string, Place>>,
  beds: Readonly<Record<string, FixtureState>> = { [ROOM]: USED },
  linen: GameState["linen"] = {},
): GameState => ({
  ...{ ...night, linen, guests: [], phone: { ...night.phone, calls: [] } },
  ...dusted(world),
  keys: Object.fromEntries(Object.keys(night.keys).map((id) => [id, "rack"])),
  fixtures: {
    ...night.fixtures,
    ...Object.fromEntries(
      Object.entries(beds).map(([room, each]) => [
        bedOf(world, room)!.id,
        each,
      ]),
    ),
  },
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
})
type Is = GameState["linen"][string]["is"]
const heldBy = (by: string, is: Is, n = 1): GameState["linen"] => ({
  [`linen-${n}`]: { kind: "carried", by, is },
})
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const canDo = (state: GameState, id = "ann") =>
  interactionsOf(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  )
/** Presses E and lets go again. */
const press = (state: GameState, ...ids: string[]) =>
  step(step(state, Object.fromEntries(ids.map((id) => [id, PRESS]))))
/** Holds E for as long as it takes one to make a bed, and a little more. */
const holdOn = (start: GameState, ...ids: string[]) => {
  let state = start
  for (let i = 0; i < bed.workSteps + CONFIG.tapSteps + 2; i += 1) {
    const input = i === 0 ? PRESS : HOLD
    state = step(state, Object.fromEntries(ids.map((id) => [id, input])))
  }
  return state
}
const bedIn = ({ fixtures }: Pick<GameState, "fixtures">, room = ROOM) =>
  fixtures[bedOf(world, room)!.id]
const linenIn = ({ linen }: GameState) => Object.values(linen)

describe("a used bed", () => {
  it("is stripped with E, not made, and its linen is in hand then", () => {
    const start = inn({ ann: BY_BED })
    expect(canDo(start)).toEqual({
      ...{ tap: { kind: "stripBed", room: ROOM, bed: bed.id }, hold: null },
    })
    const after = press(start, "ann")
    expect(bedIn(after)).toEqual(BARE)
    expect(linenIn(after)).toMatchObject([{ by: "ann", is: "used" }])
    expect(stateOf(after, world)).toBe(after)
    expect(bedIn(holdOn(start, "ann")).done).toBe(false)
  })

  it("needs hands without any sheets, but for towels", () => {
    const start = inn({ ann: BY_BED }, { [ROOM]: USED }, heldBy("ann", "clean"))
    expect(canDo(start).tap?.kind).toBe("putDown")
    expect(canDo(start).hold).toBeNull()
    const towels = towelsOf("ann")
    const stripped = press({ ...inn({ ann: BY_BED }), towels }, "ann")
    expect(linenIn(stripped)).toMatchObject([{ by: "ann", is: "used" }])
    expect(stripped.towels).toEqual(towels)
  })

  it("is stripped by one of two", () => {
    const after = press(inn({ ann: BY_BED, bob: BY_BED }), "ann", "bob")
    expect(linenIn(after)).toMatchObject([{ by: "ann", is: "used" }])
  })

  it("has the room to be made up until it is made with clean linen", () => {
    const by = { ann: BY_BED }
    for (const state of [
      inn(by),
      inn(by, { [ROOM]: BARE }, heldBy("ann", "used")),
      inn(by, { [ROOM]: BARE }, heldBy("ann", "clean")),
    ]) {
      expect(wrongIn(world, state, ROOM)).toBe("bed")
      expect(isToMakeUp(world, state, ROOM)).toBe(true)
    }
  })
})

describe("a stripped bed", () => {
  const bare = { [ROOM]: BARE }

  it("tells who has the used linen that it wants clean linen, and takes none of it", () => {
    const start = inn({ ann: BY_BED }, bare, heldBy("ann", "used"))
    expect(canDo(start)).toEqual({
      ...{ tap: { kind: "needsLinen", bed: bed.id }, hold: null },
    })
    const after = press(start, "ann")
    expect(after.linen).toEqual(start.linen)
    expect(bedIn(holdOn(start, "ann"))).toEqual(BARE)
  })

  it("isn't made by who has none, also beside a friend who has", () => {
    const start = inn(
      { ann: BY_BED, bob: BY_BED },
      bare,
      heldBy("bob", "clean"),
    )
    expect(canDo(start)).toEqual({ tap: null, hold: null })
    expect(bedIn(holdOn(start, "ann"))).toEqual(BARE)
  })

  it("is made with clean linen by holding E, which uses it up", () => {
    const start = inn({ ann: BY_BED }, bare, heldBy("ann", "clean"))
    expect(canDo(start)).toMatchObject({ tap: null, hold: { id: bed.id } })
    // A press alone doesn't drop it.
    expect(press(start, "ann").linen).toEqual(start.linen)
    const after = holdOn(start, "ann")
    expect(bedIn(after)).toEqual({ done: true, work: 0 })
    expect(after.linen).toEqual({})
    expect(wrongIn(world, after, ROOM)).toBeNull()
  })

  it("uses up the linen of only one of two who make it", () => {
    const linen = { ...heldBy("ann", "clean"), ...heldBy("bob", "clean", 2) }
    const beds = { [ROOM]: BARE, [OTHER]: BARE }
    const after = holdOn(
      inn({ ann: BY_BED, bob: BY_BED }, beds, linen),
      ...["ann", "bob"],
    )
    expect(bedIn(after).done).toBe(true)
    expect(linenIn(after)).toHaveLength(1)
  })

  it("is made with any clean linen, whichever room it is from", () => {
    const beds = { [ROOM]: { done: true, work: 0 }, [OTHER]: BARE }
    const start = inn({ ann: besideBed(OTHER) }, beds, heldBy("ann", "clean"))
    expect(bedIn(holdOn(start, "ann"), OTHER).done).toBe(true)
  })
})

it("isn't needed for a bed that was only slept in, nor used up by it", () => {
  const beds = { [ROOM]: { done: false, work: 0 }, [OTHER]: BARE }
  const start = inn({ ann: BY_BED }, beds)
  expect(canDo(start)).toMatchObject({ tap: null, hold: { id: bed.id } })
  expect(bedIn(holdOn(start, "ann")).done).toBe(true)
  const held = { ...start, linen: heldBy("ann", "clean") }
  const after = holdOn(held, "ann")
  expect(bedIn(after).done).toBe(true)
  expect(after.linen).toEqual(held.linen)
})

describe("linen", () => {
  const start = inn(
    { ann: world.rooms.lobby.markers["hallway-door"], bob: BY_SHELVES },
    { [ROOM]: BARE, [OTHER]: BARE },
    { ...heldBy("ann", "used"), ...heldBy("bob", "clean", 2) },
  )

  it("is put down and picked up like all else, and stays as it is", () => {
    const place = world.guestRooms[ROOM].guestDestination
    const held = inn(
      { ann: place },
      ...([{ [ROOM]: BARE }, heldBy("ann", "used")] as const),
    )
    const down = press(held, "ann")
    expect(linenIn(down)).toMatchObject([{ kind: "floor", is: "used" }])
    expect(litterIn(world, down, ROOM)).toMatchObject([{ kind: "usedLinen" }])
    expect(press(down, "ann").linen).toEqual(held.linen)
    const read = readSave(writeSave(down))
    expect(read).toEqual({ ok: true, state: down })
  })

  it("is kept in a save and between two players, and swaps with them", () => {
    expect(stateOf(JSON.parse(JSON.stringify(start)), world)).toEqual(start)
    expect(readSave(writeSave(start))).toEqual({ ok: true, state: start })
    expect(linenIn(swapPlayers(start))).toMatchObject([
      { by: "bob", is: "used" },
      { by: "ann", is: "clean" },
    ])
  })

  it("is left where they stood by who leaves", () => {
    const after = step(start, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(linenIn(after)[0]).toMatchObject({ kind: "floor", is: "used" })
  })

  it("can't be missing for a bed, nor be anything else, in a state one gets", () => {
    const isFine = (state: object) =>
      stateOf(JSON.parse(JSON.stringify(state)), world) !== null
    expect(isFine(start)).toBe(true)
    // Nor can it all be missing: there is less of it than of stripped beds.
    const laundry = { ...start.laundry, sheets: 0 }
    expect(isFine({ ...start, laundry })).toBe(true)
    const less = { ...start, laundry, linen: heldBy("ann", "used") }
    expect(isFine(less)).toBe(false)
    const [id] = Object.keys(start.linen)
    const with_ = (key: string, change: object) => ({
      ...start,
      linen: { ...start.linen, [key]: { ...start.linen[id], ...change } },
    })
    expect(isFine(with_(id, { is: "old" }))).toBe(false)
    expect(isFine(with_(id, { is: undefined }))).toBe(false)
    expect(isFine(with_(id, { towels: 1 }))).toBe(false)
    expect(isFine(with_("linen", { kind: "floor", ...world.desk }))).toBe(false)
    const withBed = (each: object, key = bed.id) => ({
      ...start,
      fixtures: { ...start.fixtures, [key]: each },
    })
    expect(isFine(withBed({ ...USED, linen: "new" }))).toBe(false)
    expect(isFine(withBed({ ...BARE, done: true }))).toBe(false)
    expect(isFine(withBed({ ...USED, work: 1 }))).toBe(false)
    expect(isFine(withBed({ ...BARE, work: 1 }))).toBe(true)
    expect(isFine(withBed(USED, world.coffee!.machine))).toBe(false)
  })
})

describe("where linen goes", () => {
  const goesFrom = (place: Place, is: Is, open: readonly string[] = []) => {
    const start = inn({ ann: place }, { [ROOM]: BARE }, heldBy("ann", is))
    const doors = Object.fromEntries(
      Object.keys(start.doors).map((id) => [id, open.includes(id)]),
    )
    const state = { ...start, doors }
    return whereItGoes(world, state, state.players[0], CONFIG)
  }
  const doorOf = (room: string) =>
    world.rooms[room].doors.find(({ to }) => to.room === "hallway")!.id

  it("is the closet while it is used", () => {
    expect(goesFrom(BY_BED, "used")).toEqual({
      ...{ goals: [], door: doorOf(ROOM) },
    })
    expect(goesFrom(BY_SHELVES, "used")).toEqual({
      ...{ goals: [{ kind: "washer", id: CLOSET }], door: null },
    })
  })

  it("is the stripped bed once it is clean", () => {
    expect(goesFrom(BY_BED, "clean")).toEqual({
      ...{ goals: [{ kind: "bed", id: bed.id }], door: null },
    })
    const { hallwayEntrance } = world.guestRooms[ROOM]
    expect(goesFrom(hallwayEntrance, "clean").door).toBe(
      doorIdOf("hallway", { to: { room: ROOM, marker: "" } }),
    )
    expect(roomAt(world, hallwayEntrance)).toBe("hallway")
  })
})

it("leaves a bed stripped that a guest had to do with, as its linen is still about", () => {
  const state = inn({}, { [ROOM]: BARE, [OTHER]: { done: true, work: 0 } })
  const linenOf = (room: string) =>
    bedIn(withLinenUsed(world, state, room), room).linen
  expect(linenOf(ROOM)).toBe("none")
  expect(linenOf(OTHER)).toBe("used")
})

describe("the towels of who has left", () => {
  const TOWELS = world.rooms[ROOM].litter.find(({ kind }) => kind === "towels")!
  const beside = world.guestRooms[ROOM].guestDestination
  const withTowels = (
    state: GameState,
    at: GameState["litter"][string],
  ): GameState => ({ ...state, litter: { ...state.litter, [TOWELS.id]: at } })

  it("are used, and on the rail, wherever they were but in a hand", () => {
    const floor = { kind: "floor", x: beside.x, y: beside.y } as const
    const held = { kind: "carried", by: "ann" } as const
    const used = { kind: "used" } as const
    const cases = [
      [{ kind: "putAway" }, used],
      [floor, used],
      [held, held],
      [used, used],
      [{ kind: "inWash" }, { kind: "inWash" }],
    ] as const
    for (const [before, after] of cases)
      // Also if the bed was never made for them
      for (const each of [USED, BARE]) {
        const state = withTowels(inn({ ann: beside }, { [ROOM]: each }), before)
        const { litter } = withLinenUsed(world, state, ROOM)
        expect(litter).toEqual({ ...state.litter, [TOWELS.id]: after })
      }
  })

  it("have the room to be made up until there are clean ones, like the bed", () => {
    const made = { [ROOM]: { done: true, work: 0 } }
    for (const kind of ["used", "inWash"] as const) {
      const state = withTowels(inn({ ann: beside }, made), { kind })
      expect(wrongIn(world, state, ROOM)).toBe("floor")
      expect(isToMakeUp(world, state, ROOM)).toBe(true)
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    }
  })

  it("are the only thing of a room that is ever washed", () => {
    const start = inn({ ann: beside })
    const other = world.rooms[ROOM].litter.find(({ kind }) => kind !== "towels")
    for (const kind of ["used", "inWash"] as const) {
      const litter = { ...start.litter, [other!.id]: { kind } }
      expect(stateOf({ ...start, litter }, world)).toBeNull()
    }
  })
})

describe("players who change the linen", () => {
  const LEFT = ["room-1", "room-4"]
  const start = LEFT.reduce(
    (state, room) => ({ ...state, ...withLinenUsed(world, state, room) }),
    inn(
      { ann: world.guestRooms["room-1"].hallwayEntrance, bob: BY_SHELVES },
      {},
    ),
  )
  const storyOf = (...ids: string[]) => {
    const story = new Story(ids, world)
    const players = start.players.filter(({ id }) => ids.includes(id))
    story.state = { ...start, players }
    return story
  }
  const expectReady = ({ state }: Story) => {
    for (const room of LEFT) {
      expect(wrongIn(world, state, room)).toBeNull()
      expect(isToMakeUp(world, state, room)).toBe(false)
    }
    // What is still to be washed can wait.
    for (const { kind, is } of [
      ...linenIn(state),
      ...Object.values(state.towels),
    ])
      expect([kind, is]).toEqual(["floor", "used"])
  }

  it("have one ready alone before anybody new comes on the first day, and both before they would give up", () => {
    const story = storyOf("ann")
    const took: number[] = []
    story.play({
      *ann(me) {
        for (const room of LEFT) {
          yield* me.makeUp(room)
          took.push(story.state.step - start.step)
        }
      },
    })
    expectReady(story)
    const { arrivals, checkOut, personalities } = CONFIG
    const waits = Object.values(personalities).map(({ patience }) => patience)
    const free = arrivals.comes.from - checkOut.until
    expect(took[0]).toBeLessThan(stepsIn(free, CONFIG))
    expect(took[1]).toBeLessThan(stepsIn(free + Math.min(...waits), CONFIG))
  })

  it("take a room each", () => {
    const story = storyOf("ann", "bob")
    story.play({
      ann: (me) => me.makeUp(LEFT[0]),
      bob: (me) => me.makeUp(LEFT[1]),
    })
    expectReady(story)
  })
})
