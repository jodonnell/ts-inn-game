import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isRunning, shareDoneOf, type Machine } from "@/src/sim/laundry"
import { withLinenUsed } from "@/src/sim/linen"
import { isToMakeUp } from "@/src/sim/makingUp"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Load } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { type Place, type Rect } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { fridayNight, UP_ALL_NIGHT } from "./saturday"
import { inHandOf, towelsOf } from "./towelsOf"
import { PRESS } from "./states"

/*
 * The washer, the dryer and the shelves of the supply closet: see laundry.ts.
 */

const CLOSET = "supply-closet"
const ROOM = "room-2"
const { spares, washes, dries } = CONFIG.linen
const before = ({ x, y, width, height }: Rect): Place => ({
  x: x + Math.round(width / 2),
  y: y + height + CONFIG.playerHalfSize + 1,
})
const pieceOf = (kind: Machine | "linens" | "towels") =>
  world.rooms[CLOSET].furniture.find((piece) => piece.kind === kind)!
const [WASHER, DRYER, BY_LINENS, BY_TOWELS] = (
  ["washer", "dryer", "linens", "towels"] as const
).map((kind) => before(pieceOf(kind)))
const bed = bedOf(world, ROOM)!
const BATHROOM = world.guestRooms[ROOM].bathroom!
const BY_RAIL = before(world.rooms[BATHROOM].rail!)
const { beside: BY_BED } = wayToBed(
  ...([world, fridayNight(world).doors, ROOM] as const),
  world.guestRooms[ROOM].interiorEntrance,
  CONFIG,
)!
/** The room's own towels. */
const OWN = world.rooms[ROOM].litter.find(({ kind }) => kind === "towels")!.id
const night = fridayNight(world)
type Laundry = GameState["laundry"]
type Is = GameState["linen"][string]["is"]
const inn = (
  places: Readonly<Record<string, Place>>,
  laundry: Partial<Laundry> = {},
  change: Partial<GameState> = {},
): GameState => ({
  ...{ ...night, guests: [], phone: { ...night.phone, calls: [] } },
  keys: Object.fromEntries(Object.keys(night.keys).map((id) => [id, "rack"])),
  laundry: { ...night.laundry, ...laundry },
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  ...change,
})
const sheets = (by: string, is: Is, n = 1): GameState["linen"] => ({
  [`linen-${n}`]: { kind: "carried", by, is },
})
const towels = (by: string, is: Is, count = 1): GameState["towels"] => ({
  "towel-1": inHandOf(by, is, count),
})
/** Both of them, like this, in one player's hands. */
const both = (is: Is, by = "ann") => ({
  ...{ linen: sheets(by, is), towels: towels(by, is) },
})
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs, UP_ALL_NIGHT)
const press = (state: GameState, ...ids: string[]) =>
  step(step(state, Object.fromEntries(ids.map((id) => [id, PRESS]))))
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(
    ...([world, state] as const),
    state.players.find((player) => player.id === id)!,
    CONFIG,
  ).tap
const sheetsIn = ({ linen }: GameState) => Object.values(linen)
const towelsIn = (state: GameState) => Object.values(state.towels)
/** The same once so many minutes have gone by. */
const later = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG),
})
const at = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, place })),
})
const loadOf = (until: number, change: Partial<Load> = {}): Load => ({
  ...{ sheets: 1, towels: 1, until },
  ...change,
})
const ALWAYS = 10 ** 6
const isFine = (state: object) =>
  stateOf(JSON.parse(JSON.stringify(state)), world) !== null

it("starts with a few spare sheets and towels on the shelves, and empty machines", () => {
  const { laundry } = createGame(world, { seed: 1, players: ["ann"] })
  expect(spares).toBe(2)
  expect(laundry).toEqual({
    ...{ sheets: spares, towels: spares, lent: {} },
    ...{ washer: null, dryer: null },
  })
})

it("has an id for each sheet with more spare ones, so that the last can be taken too", () => {
  const { spares: more } = CONFIG.innShop.spareLinen
  const beds = Object.keys(world.guestRooms).length
  const lying = { kind: "floor", ...BY_BED, is: "used" } as const
  const linen = Object.fromEntries(
    Array.from({ length: beds + more - 1 }, (_, i) => [
      `linen-${i + 1}`,
      lying,
    ]),
  )
  const start = inn(
    { ann: BY_LINENS },
    { sheets: 1, towels: more },
    { linen, innOwns: ["spareLinen"] },
  )
  expect(isFine(start)).toBe(true)
  const taken = press(start, "ann")
  expect(Object.keys(taken.linen)).toHaveLength(beds + more)
  expect(taken.laundry.sheets).toBe(0)
  expect(isFine(taken)).toBe(true)
  // And back it goes, with nothing lost.
  expect(press(taken, "ann").laundry.sheets).toBe(1)
})

it("has sheets and towels replaced in a room, both in hand at once all the way", () => {
  // What a guest has left: a used bed, and used towels on the rail.
  let state = inn({ ann: BY_BED })
  state = { ...state, ...withLinenUsed(world, state, ROOM) }
  expect(state.litter[OWN]).toEqual({ kind: "used" })
  const start = state

  expect(tapOf(state)?.kind).toBe("stripBed")
  state = at(press(state, "ann"), BY_RAIL)
  expect(sheetsIn(state)).toMatchObject([{ is: "used", by: "ann" }])
  expect(tapOf(state)?.kind).toBe("takeUsedTowels")
  state = at(press(state, "ann"), WASHER)
  expect(sheetsIn(state)).toMatchObject([{ is: "used", by: "ann" }])
  expect(towelsIn(state)).toEqual([inHandOf("ann", "used")])
  expect(state.litter[OWN]).toEqual({ kind: "inWash" })

  // Both go in at once.
  expect(tapOf(state)?.kind).toBe("washLinen")
  state = press(state, "ann")
  expect([state.linen, state.towels]).toEqual([{}, {}])

  // Clean ones are on two shelves, and in hand together.
  state = at(state, BY_LINENS)
  expect(tapOf(state)?.kind).toBe("takeLinen")
  state = at(press(state, "ann"), BY_TOWELS)
  expect(towelsIn(state)).toEqual([])
  expect(tapOf(state)?.kind).toBe("takeTowel")
  state = at(press(state, "ann"), BY_BED)
  expect(state.laundry).toMatchObject({
    ...{ sheets: spares - 1, towels: spares - 1 },
  })
  expect(isFine(state)).toBe(true)

  // The bed takes only the sheets, and gives no towels.
  for (let i = 0; i < bed.workSteps + 10; i += 1)
    state = step(state, { ann: { ...PRESS, interactPressed: i === 0 } })
  expect(state.fixtures[bed.id].done).toBe(true)
  expect(state.linen).toEqual({})
  expect(towelsIn(state)).toEqual([inHandOf("ann")])
  expect(isToMakeUp(world, state, ROOM)).toBe(true)

  state = at(step(state), BY_RAIL)
  expect(tapOf(state)?.kind).toBe("hangTowels")
  state = press(state, "ann")
  expect(state.towels).toEqual({})
  expect(state.litter[OWN]).toEqual({ kind: "putAway" })
  expect(isToMakeUp(world, start, ROOM)).toBe(true)
  expect(isToMakeUp(world, state, ROOM)).toBe(false)
})

describe("used sheets and towels", () => {
  it("go through the washer and the dryer, and back on their shelves", () => {
    const start = inn({ ann: WASHER }, {}, both("used"))
    const washing = press(start, "ann")
    expect(isRunning(washing, "washer", CONFIG)).toBe(true)
    // Nothing comes out before it is done.
    expect(tapOf(washing)).toBeNull()
    expect(tapOf(later(washing, washes - 5))).toBeNull()

    const washed = later(washing, washes)
    expect(isRunning(washed, "washer", CONFIG)).toBe(false)
    expect(tapOf(washed)?.kind).toBe("takeWash")
    const wet = press(washed, "ann")
    expect(sheetsIn(wet)).toMatchObject([{ is: "wet", by: "ann" }])
    expect(towelsIn(wet)).toEqual([inHandOf("ann", "wet")])
    expect(wet.laundry.washer).toBeNull()

    const byDryer = at(wet, DRYER)
    expect(tapOf(byDryer)?.kind).toBe("dryLinen")
    const drying = press(byDryer, "ann")
    expect([drying.linen, drying.towels]).toEqual([{}, {}])
    expect(tapOf(later(drying, dries - 5))).toBeNull()
    const dry = press(later(drying, dries), "ann")
    expect(sheetsIn(dry)).toMatchObject([{ is: "clean" }])
    expect(towelsIn(dry)).toEqual([inHandOf("ann")])

    // Each on its own.
    const byLinens = at(dry, BY_LINENS)
    expect(tapOf(byLinens)?.kind).toBe("shelveLinen")
    const one = at(press(byLinens, "ann"), BY_TOWELS)
    expect(one.laundry).toMatchObject({ sheets: spares + 1, towels: spares })
    expect(tapOf(one)?.kind).toBe("returnTowel")
    const end = press(one, "ann")
    expect([end.linen, end.towels]).toEqual([{}, {}])
    expect(end.laundry).toEqual({
      ...{ ...start.laundry, sheets: spares + 1, towels: spares + 1 },
    })
    for (const state of [start, washing, wet, drying, dry, one, end])
      expect(isFine(state)).toBe(true)
  })

  it("take a couple of hours to wash", () => {
    expect(washes).toBe(2 * 60)
    expect(dries).toBeGreaterThan(0)
  })

  it("can go in alone too", () => {
    for (const [held, sheetsPut, towelsPut] of [
      [{ linen: sheets("ann", "used") }, 1, 0],
      [{ towels: towels("ann", "used", 2) }, 0, 2],
    ] as const) {
      const put = press(inn({ ann: WASHER }, {}, held), "ann")
      expect(put.laundry.washer).toMatchObject({
        ...{ sheets: sheetsPut, towels: towelsPut },
      })
      const out = press(later(put, washes), "ann")
      expect(sheetsIn(out)).toHaveLength(sheetsPut)
      expect(towelsIn(out)).toHaveLength(towelsPut ? 1 : 0)
    }
  })

  it("aren't taken by the shelves, nor put down before them", () => {
    for (const is of ["used", "wet"] as const)
      for (const place of [BY_LINENS, BY_TOWELS]) {
        const state = inn({ ann: place }, {}, both(is))
        expect(tapOf(state)?.kind).toBe("notClean")
        const after = press(state, "ann")
        expect([after.linen, after.towels]).toEqual([state.linen, state.towels])
        expect(after.laundry).toEqual(state.laundry)
      }
  })

  it("are put down before a machine that runs, all at once, and gone on with later", () => {
    const start = inn({ ann: WASHER }, { washer: loadOf(ALWAYS) })
    const running = { ...start, linen: sheets("ann", "used", 2) }
    const holding = { ...running, towels: towels("ann", "used") }
    expect(tapOf(holding)?.kind).toBe("putDown")
    const down = press(holding, "ann")
    expect(sheetsIn(down)).toMatchObject([{ kind: "floor", is: "used" }])
    expect(towelsIn(down)).toMatchObject([
      { kind: "floor", is: "used", count: 1 },
    ])
    // Two presses for both, one after the other.
    const up = press(press(down, "ann"), "ann")
    expect([up.linen, up.towels]).toEqual([holding.linen, holding.towels])
    const laundry = { ...up.laundry, washer: loadOf(0) }
    const swapped = press({ ...up, laundry }, "ann")
    expect(sheetsIn(swapped)).toMatchObject([{ kind: "carried", is: "wet" }])
    expect(towelsIn(swapped)).toEqual([inHandOf("ann", "wet")])
  })

  it("are swapped for a load that is done, in one press", () => {
    const done = loadOf(0, { towels: 3 })
    for (const [place, machine, from, to, kind] of [
      [WASHER, "washer", "used", "wet", "swapWash"],
      [DRYER, "dryer", "wet", "clean", "swapDry"],
    ] as const) {
      const start = inn({ ann: place }, { [machine]: done }, both(from))
      expect(tapOf(start)?.kind).toBe(kind)
      const after = press(start, "ann")
      expect(sheetsIn(after)).toMatchObject([{ is: to }])
      expect(towelsIn(after)).toEqual([inHandOf("ann", to, 3)])
      expect(after.laundry[machine]).toMatchObject({ sheets: 1, towels: 1 })
      expect(isRunning(after, machine, CONFIG)).toBe(true)
    }
  })

  it("don't come out to hands that have some already", () => {
    const clean = { linen: sheets("ann", "clean") }
    const start = inn({ ann: WASHER }, { washer: loadOf(0) }, clean)
    expect(press(start, "ann").laundry).toEqual(start.laundry)
    // But with only the others in hand they do.
    const only = { washer: loadOf(0, { sheets: 0 }) }
    const out = press(inn({ ann: WASHER }, only, clean), "ann")
    expect(sheetsIn(out)).toMatchObject([{ is: "clean" }])
    expect(towelsIn(out)).toEqual([inHandOf("ann", "wet")])
  })

  it("go in the machine for one of two, and come out for one", () => {
    const places = { ann: WASHER, bob: WASHER }
    const linen = { ...sheets("ann", "used"), ...sheets("bob", "used", 2) }
    const put = press(inn(places, {}, { linen }), "ann", "bob")
    expect(sheetsIn(put)).toMatchObject([{ is: "used", by: "bob" }])
    const out = press(inn(places, { washer: loadOf(0) }), "ann", "bob")
    expect(sheetsIn(out)).toMatchObject([{ is: "wet", by: "ann" }])
  })
})

describe("how much of it a machine has done", () => {
  it("goes from none to all of it, and is nothing while it is empty", () => {
    const start = inn({ ann: WASHER }, {}, both("used"))
    expect(shareDoneOf(start, "washer", CONFIG)).toBeNull()
    const washing = press(start, "ann")
    const shareAfter = (minutes: number) =>
      shareDoneOf(later(washing, minutes), "washer", CONFIG)
    expect(shareAfter(0)).toBeCloseTo(0, 1)
    expect(shareAfter(washes / 2)).toBeCloseTo(0.5, 1)
    expect(shareAfter(washes + 1)).toBe(1)
    expect(shareAfter(5 * washes)).toBe(1)
  })

  it("goes by how long that machine takes", () => {
    const start = inn({ ann: DRYER }, {}, both("wet"))
    const half = later(press(start, "ann"), dries / 2)
    expect(shareDoneOf(half, "dryer", CONFIG)).toBeCloseTo(0.5, 1)
  })
})

describe("the shelves", () => {
  it("are one for sheets and one for towels, beside each other", () => {
    const [one, other] = [pieceOf("linens"), pieceOf("towels")]
    expect(one.x + one.width).toBe(other.x)
  })

  it("give as long as there are some, and take them back", () => {
    for (const [place, laundry, kind, back] of [
      [BY_LINENS, { sheets: 1 }, "takeLinen", "shelveLinen"],
      [BY_TOWELS, { towels: 1 }, "takeTowel", "returnTowel"],
    ] as const) {
      const start = inn({ ann: place, bob: place }, laundry)
      expect(tapOf(start)?.kind).toBe(kind)
      const taken = press(start, "ann", "bob")
      expect([...sheetsIn(taken), ...towelsIn(taken)]).toMatchObject([
        { is: "clean", by: "ann" },
      ])
      expect(tapOf(taken, "bob")?.kind).toBe("noneClean")
      expect(press(taken, "bob").laundry).toEqual(taken.laundry)
      expect(tapOf(taken)?.kind).toBe(back)
      expect(press(taken, "ann").laundry).toEqual(start.laundry)
    }
  })

  it("give nothing to whose hands are full of something else", () => {
    const bags = { "bag-1": { kind: "carried", by: "ann" } } as const
    for (const place of [BY_LINENS, BY_TOWELS])
      expect(tapOf(inn({ ann: place }, {}, { bags }))?.kind).toBe("putDown")
  })
})

describe("the rail of a room", () => {
  const withOwn = (kind: "used" | "inWash", change: Partial<GameState>) =>
    inn(
      { ann: BY_RAIL },
      {},
      { ...change, litter: { ...night.litter, [OWN]: { kind } } },
    )

  it("wants clean towels while it has none, and nothing else is hung there", () => {
    for (const is of ["used", "wet"] as const) {
      const start = withOwn("inWash", { towels: towels("ann", is) })
      expect(tapOf(start)?.kind).toBe("needsTowels")
      expect(press(start, "ann").towels).toEqual(start.towels)
    }
    // Nor is it for empty hands, unlike the door beside it.
    expect(tapOf(withOwn("inWash", {}))?.kind).not.toMatch(/Towels/)
  })

  it("takes one of several, and leaves the others in hand", () => {
    const start = withOwn("inWash", { towels: towels("ann", "clean", 2) })
    const hung = press(start, "ann")
    expect(hung.litter[OWN]).toEqual({ kind: "putAway" })
    expect(towelsIn(hung)).toEqual([inHandOf("ann")])
  })

  it("gives its used ones to one of two", () => {
    const start = withOwn("used", {})
    const players = ["ann", "bob"].map((id) => ({ id, place: BY_RAIL }))
    const taken = press({ ...start, players }, "ann", "bob")
    expect(towelsIn(taken)).toEqual([inHandOf("ann", "used")])
  })
})

describe("a towel that a guest was brought", () => {
  const guest = night.guests.find(({ room }) => room !== null)!
  const start: GameState = {
    ...inn({ ann: BY_BED }, { towels: 1 }),
    towels: towelsOf("ann"),
    guests: [
      {
        ...guest,
        ...{ room: ROOM, plan: "out", place: world.wayOut! },
        wants: { what: "towel", since: night.step },
      },
    ],
  }

  it("is with the used ones of their room once they have left", () => {
    const given = step(start, { ann: PRESS })
    expect(given.towels).toEqual({})
    expect(given.laundry).toMatchObject({ towels: 1, lent: { [ROOM]: 1 } })
    const gone = { ...given, guests: [] }
    const left = { ...gone, ...withLinenUsed(world, gone, ROOM) }
    const taken = press(step(at(left, BY_RAIL)), "ann")
    expect(towelsIn(taken)).toEqual([inHandOf("ann", "used", 2)])
    expect(taken.laundry.lent).toEqual({})
  })
})

describe("where it goes", () => {
  const goesFrom = (
    place: Place,
    change: Partial<GameState>,
    laundry: Partial<Laundry> = {},
  ) => {
    const state = inn({ ann: place }, laundry, change)
    return whereItGoes(world, state, state.players[0], CONFIG)
  }
  const goals = (is: Is, laundry: Partial<Laundry> = {}) =>
    goesFrom(BY_LINENS, both(is), laundry).goals

  it("is the washer, then the dryer, and then its shelf if no room needs it", () => {
    expect(goals("used")).toEqual([{ kind: "washer", id: CLOSET }])
    expect(goals("wet")).toEqual([{ kind: "dryer", id: CLOSET }])
    expect(goals("clean")).toEqual([
      { kind: "linens", id: CLOSET },
      { kind: "towels", id: CLOSET },
    ])
    // A machine that runs takes nothing.
    expect(goals("used", { washer: loadOf(ALWAYS) })).toEqual([])
  })

  it("is the bed for clean sheets, and the rail for clean towels, where there are none", () => {
    const bare = {
      ...both("clean"),
      fixtures: {
        ...night.fixtures,
        [bed.id]: { done: false, work: 0, linen: "none" },
      },
      litter: { ...night.litter, [OWN]: { kind: "inWash" } },
    } as const
    expect(goesFrom(BY_BED, bare).goals).toEqual([{ kind: "bed", id: bed.id }])
    expect(goesFrom(BY_RAIL, bare).goals).toContainEqual({
      ...{ kind: "rail", id: BATHROOM },
    })
    const only = { ...bare, linen: {} }
    expect(goesFrom(BY_BED, only).door).toBe(
      world.rooms[ROOM].doors.find(({ to }) => to.room === BATHROOM)!.id,
    )
  })
})

describe("the laundry of a game", () => {
  const now = 6 * 60
  const busy: Partial<Laundry> = {
    ...{ sheets: 0, towels: 1, lent: { [ROOM]: 1 } },
    ...{ washer: loadOf(now), dryer: loadOf(0, { sheets: 0, towels: 2 }) },
  }

  it("is kept in a save, which says nothing of it as it starts", () => {
    for (const state of [
      inn({ ann: WASHER }),
      inn({ ann: WASHER }, busy),
      inn({ ann: WASHER }, {}, both("wet")),
      press(inn({ ann: BY_BED }, {}, both("clean")), "ann"),
    ])
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const saved = JSON.parse(writeSave(inn({ ann: WASHER }))) as {
      state: object
    }
    expect(saved.state).not.toHaveProperty("laundry")
  })

  it("can only be as it can come to be, in a state one gets", () => {
    const withIt = (laundry: object) => inn({ ann: WASHER }, laundry)
    expect(isFine(withIt(busy))).toBe(true)
    for (const wrong of [
      { sheets: -1 },
      { sheets: 1000 },
      { towels: 0.5 },
      { towels: 10 ** 6 },
      { lent: { lobby: 1 } },
      { lent: { [ROOM]: 0 } },
      { washer: { until: 0 } },
      { washer: loadOf(0, { sheets: 0, towels: 0 }) },
      { washer: loadOf(0, { towels: -1 }) },
      { dryer: loadOf(ALWAYS) },
      { iron: null },
    ])
      expect(isFine(withIt(wrong)), JSON.stringify(wrong)).toBe(false)
  })

  it("has one of each at most in a hand, and nothing else with them", () => {
    const place = { ann: WASHER }
    expect(isFine(inn(place, {}, both("used")))).toBe(true)
    const linen = { ...sheets("ann", "used"), ...sheets("ann", "wet", 2) }
    expect(isFine(inn(place, {}, { linen }))).toBe(false)
    const bags = { "bag-1": { kind: "carried", by: "ann" } } as const
    expect(isFine(inn(place, {}, { ...both("used"), bags }))).toBe(false)
    const none = { towels: towels("ann", "used", 0) }
    expect(isFine(inn(place, {}, none))).toBe(false)
  })

  it("has towels for every rail that has none", () => {
    const litter = { ...night.litter, [OWN]: { kind: "inWash" } } as const
    const place = { ann: WASHER }
    expect(isFine(inn(place, { towels: 1 }, { litter }))).toBe(true)
    expect(isFine(inn(place, { towels: 0 }, { litter }))).toBe(false)
    const used = towels("ann", "used")
    expect(isFine(inn(place, { towels: 0 }, { litter, towels: used }))).toBe(
      true,
    )
  })
})
