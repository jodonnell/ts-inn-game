import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { bedOf } from "@/src/sim/beds"
import { bitePlayer } from "@/src/sim/bitten"
import { stateOf } from "@/src/sim/check"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { SALLY } from "@/src/sim/housework"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { withLinenUsed } from "@/src/sim/linen"
import { allCarriedBy, litterIn, withoutLitterOf } from "@/src/sim/litter"
import { moneyOf } from "@/src/sim/money"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Linen,
  type Player,
} from "@/src/sim/state"
import { stepStormDamage } from "@/src/sim/stormDamage"
import { whereItGoes } from "@/src/sim/whereTo"
import { isStuck } from "@/src/sim/walking"
import { findRoom, middleOf, type Place } from "@/src/sim/world"
import { spotsIn } from "./chores"
import { frozenTick } from "./frozen"
import { emptyInn, playUntil, withAllLying } from "./sallysDay"
import { DAY, HOUR } from "./saturday"
import { HOLD, PRESS } from "./states"
import { inHandOf } from "./towelsOf"

/*
 * The basket that a player can buy for themselves: see `hasRoomFor` in loose.ts.
 */

const { price, holds } = CONFIG.shop.basket
const DAY_TWO = 1
const OWNS = { owns: ["basket"] } as const

const step = (state: GameState, inputs: Inputs = {}) => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}

it("is sold to one player, whose own it is", () => {
  const { markers } = world.rooms["manager-room"]
  const shopper = { inBed: DAY_TWO, page: "shop", reads: 0 } as const
  const players: readonly Player[] = [
    { id: "ann", place: markers["by-bed"], ...shopper },
    { id: "bob", place: markers["by-daybed"], ...shopper },
  ]
  const start: GameState = {
    ...{ ...emptyInn(DAY_TWO, 22 * HOUR), players },
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4, reasons: [], paidAt: 0 },
        ...{ amount: 2 * price, fullPrice: 2 * price },
      },
    ],
  }
  const bought = step(start, { bob: { ...NO_INPUT, choice: "basket" } })
  expect(bought.players.map(({ owns }) => owns)).toEqual([undefined, OWNS.owns])
  expect(moneyOf(bought)).toBe(price)
})

const cleanOnes = Object.fromEntries(
  ["linen-2", "linen-3"].map((id) => [
    id,
    { kind: "carried", by: "ann", is: "clean" } as const,
  ]),
)
const towelsIn = (count: number) =>
  Array.from({ length: count }, () => inHandOf("ann"))
const later = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG),
})
const [ROOM, OTHER, THIRD] = Object.keys(world.guestRooms)
const CLOSET = "supply-closet"
const BIG_BAG = `big-bag-${CLOSET}-0`

type Things = Pick<GameState, "litter" | "bags" | "towels" | "cups" | "linen">
/** An inn with all done and nobody staying, and these players: with a basket if so. */
const inn = (
  players: Readonly<Record<string, Readonly<{ at: Place; has?: boolean }>>>,
  change: Partial<Omit<GameState, "litter">> & Partial<Things> = {},
): GameState => {
  const empty = emptyInn(DAY_TWO, 12 * HOUR)
  return {
    ...{ ...empty, ...change },
    litter: { ...empty.litter, ...change.litter },
    fixtures: { ...empty.fixtures, ...change.fixtures },
    laundry: { ...empty.laundry, ...change.laundry },
    bins: { ...empty.bins, ...change.bins },
    players: Object.entries(players).map(([id, { at, has = true }]) => ({
      ...{ id, place: at, ...(has && OWNS) },
    })),
  }
}
const press = (state: GameState, ...ids: string[]) =>
  step(step(state, Object.fromEntries(ids.map((id) => [id, PRESS]))))
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  ).tap
const clear = spotsIn("hallway").filter(({ x, y }) =>
  [-1, 0, 1].every((by) => {
    const away = by * CONFIG.playerHalfSize
    const places = [
      { x: x + away, y },
      { x, y: y + away },
    ]
    return places.every(
      (place) =>
        findRoom(world, place) === "hallway" &&
        tapOf(inn({ ann: { at: place } })) === null,
    )
  }),
)
/** Clear of all that a tap could be for, and of walls. */
const NOWHERE = clear[Math.floor(clear.length / 2)]
const pressed = (start: GameState, times: number, id = "ann") => {
  let state = start
  for (let i = 0; i < times; i += 1) state = press(state, id)
  return state
}
const at = (state: GameState, place: Place, id = "ann"): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place } : each,
  ),
})
const carried = (by: string) => ({ kind: "carried", by }) as const
const lyingAt = ({ x, y }: Place) =>
  ({ kind: "floor", x: x - 600, y: y - 600 }) as const
const heldIn = (state: GameState, id = "ann") => allCarriedBy(state, id)
/** The ids of what of a kind belongs to a room, by the kinds in this inn. */
const ofRoom = (room: string, ...kinds: string[]) =>
  world.rooms[room].litter
    .filter(({ kind }) => kinds.includes(kind))
    .map(({ id }) => id)
const all = <T>(ids: readonly string[], each: T): Record<string, T> =>
  Object.fromEntries(ids.map((id) => [id, each]))
const RUBBISH = ["bottle", "tray", "newspaper", "tin", "crisps", "takeaway"]
const rubbishOf = (room: string) => ofRoom(room, ...RUBBISH)

const PUT_AWAY = { kind: "putAway" } as const
const [THEIRS] = rubbishOf(OTHER)

describe("picking up", () => {
  const four = rubbishOf(ROOM).slice(0, holds + 1)
  const middle = NOWHERE

  it("goes on until the basket is full, and is one thing without one", () => {
    expect(four.length).toBe(holds + 1)
    const litter = all(four, lyingAt(middle))
    const start = inn(
      { ann: { at: middle }, bob: { at: middle, has: false } },
      { litter },
    )
    expect(heldIn(pressed(start, holds)).length).toBe(holds)
    expect(heldIn(pressed(start, 1, "bob"), "bob").length).toBe(1)
    expect(tapOf(pressed(start, 1, "bob"), "bob")?.kind).toBe("putDown")
  })

  it("takes sheets, towels and litter together", () => {
    const lying = lyingAt(middle)
    const start = inn(
      { ann: { at: middle } },
      {
        litter: { [four[0]]: lying },
        linen: { "linen-1": { ...lying, is: "used" } },
        towels: { "towel-1": { ...lying, is: "wet", count: 2 } },
      },
    )
    const state = pressed(start, holds)
    expect(heldIn(state).toSorted()).toEqual(
      [four[0], "linen-1", "towel-1"].toSorted(),
    )
    expect(state.towels["towel-1"]).toEqual(inHandOf("ann", "wet", 2))
  })

  it.each([
    ["bags", BIG_BAG],
    ["cups", "cup-1"],
  ] as const)("takes %s only with nothing else in hand", (kind, id) => {
    const lying = lyingAt(middle)
    const start = inn(
      { ann: { at: middle } },
      { [kind]: { [id]: lying }, litter: { [four[0]]: carried("ann") } },
    )
    expect(tapOf(start)?.kind).toBe("putDown")
    const other = inn(
      { ann: { at: middle } },
      { [kind]: { [id]: carried("ann") }, litter: { [four[0]]: lying } },
    )
    expect(tapOf(other)?.kind).toBe("putDown")
    const empty = inn({ ann: { at: middle } }, { [kind]: { [id]: lying } })
    expect(heldIn(press(empty, "ann"))).toEqual([id])
  })

  it("gives each thing to one of two who reach for it, with the others in the basket", () => {
    const [first, second, third] = four
    const start = inn(
      { ann: { at: middle }, bob: { at: middle } },
      {
        litter: {
          ...{ [first]: carried("ann"), [second]: carried("bob") },
          [third]: lyingAt(middle),
        },
      },
    )
    const state = press(start, "ann", "bob")
    expect(heldIn(state, "ann").toSorted()).toEqual([first, third].toSorted())
    expect(heldIn(state, "bob")).toEqual([second])
  })

  it("lets go of all of it at once with nothing else to tap", () => {
    const ids = four.slice(0, holds)
    const start = inn(
      { ann: { at: middle } },
      { litter: all(ids, carried("ann")) },
    )
    expect(tapOf(start)).toMatchObject({ kind: "putDown", thing: "basketful" })
    const state = press(start, "ann")
    expect(heldIn(state)).toEqual([])
    for (const id of ids) expect(state.litter[id].kind).toBe("floor")
    expect(heldIn(pressed(state, holds)).toSorted()).toEqual(ids.toSorted())
  })
})

type TapKind = NonNullable<ReturnType<typeof tapOf>>["kind"]
/** Somewhere in a room where Ann's tap does this. */
const spotTo = (state: GameState, room: string, kind: TapKind): Place => {
  const spot = spotsIn(room).find(
    (place) => tapOf(at(state, place))?.kind === kind,
  )
  expect(spot, `to ${kind} in ${room}`).toBeDefined()
  return spot!
}
/** Has Ann go where a tap does this, and press E there. */
const go = (state: GameState, room: string, kind: TapKind) =>
  press(at(state, spotTo(state, room, kind)), "ann")
const linen = (is: Linen["is"], count: number, by = "ann") =>
  Object.fromEntries(
    Array.from({ length: count }, (_, i) => [
      `linen-${i + 1}`,
      { ...carried(by), is },
    ]),
  )
const towels = (is: Linen["is"], ...counts: number[]) =>
  Object.fromEntries(
    counts.map((count, i) => [`towel-${i + 1}`, inHandOf("ann", is, count)]),
  )
const bathroomOf = (room: string) => world.guestRooms[room].bathroom!
const bedIn = (state: GameState, room: string) =>
  state.fixtures[bedOf(world, room)!.id]
const used = (...rooms: string[]) =>
  rooms.reduce((state, room) => withLinenUsed(world, state, room), basketAt())
const basketAt = (change: Parameters<typeof inn>[1] = {}, has = true) =>
  inn({ ann: { at: NOWHERE, has } }, change)

describe("a trash can", () => {
  const ids = rubbishOf(ROOM).slice(0, holds)

  it("takes all the trash in the basket at once, and nothing else", () => {
    const [forgotten] = ofRoom(ROOM, "shoe", "sock", "book", "cards")
    const two = ids.slice(0, holds - 1)
    const start = basketAt({
      litter: all([...two, forgotten], carried("ann")),
    })
    const state = go(start, ROOM, "throwAway")
    expect(state.bins[ROOM]).toBe(two.length)
    expect(heldIn(state)).toEqual([forgotten])
    for (const id of two) expect(state.litter[id].kind).toBe("putAway")
  })

  it("takes as much as there is room for", () => {
    const start = basketAt({
      litter: all(ids, carried("ann")),
      bins: { [ROOM]: CONFIG.binHolds - 1 },
    })
    const state = go(start, ROOM, "throwAway")
    expect(state.bins[ROOM]).toBe(CONFIG.binHolds)
    expect(heldIn(state).length).toBe(holds - 1)
    expect(tapOf(state)?.kind).toBe("binFull")
  })

  it("takes all of a basket in a bigger bin that would be full else", () => {
    const start = {
      ...basketAt({
        litter: all(ids, carried("ann")),
        bins: { [ROOM]: CONFIG.binHolds - 1 },
      }),
      innOwns: ["biggerBins" as const],
    }
    const state = go(start, ROOM, "throwAway")
    expect(state.bins[ROOM]).toBe(CONFIG.binHolds - 1 + ids.length)
    expect(heldIn(state)).toEqual([])
  })

  it("takes no more in all from two in one step", () => {
    const start = inn(
      { ann: { at: NOWHERE }, bob: { at: NOWHERE } },
      {
        litter: { ...all(ids, carried("ann")), [THEIRS]: carried("bob") },
        bins: { [ROOM]: CONFIG.binHolds - 2 },
      },
    )
    const place = spotTo(start, ROOM, "throwAway")
    const state = press(at(at(start, place), place, "bob"), "bob", "ann")
    expect(state.bins[ROOM]).toBe(CONFIG.binHolds)
    expect(heldIn(state).length + heldIn(state, "bob").length).toBe(
      ids.length + 1 - 2,
    )
  })
})

describe("the bag of a bin", () => {
  const [bottle] = rubbishOf(ROOM)
  const [shoe] = ofRoom(OTHER, "shoe", "sock")

  it("isn't for who has other things in their basket, which stay there", () => {
    const litter = all([bottle, shoe], carried("ann"))
    const thrown = go(basketAt({ litter }), ROOM, "throwAway")
    expect(tapOf(thrown)).toEqual({
      ...{ kind: "needsHands", of: { kind: "takeOut", room: ROOM } },
    })
    const state = press(thrown, "ann")
    expect(heldIn(state)).toEqual([shoe])
    expect(state.bins).toEqual(thrown.bins)
    // It is only about a bag: an empty bin has none.
    const empty = { ...thrown, bins: { ...thrown.bins, [ROOM]: 0 } }
    expect(tapOf(empty)?.kind).not.toBe("needsHands")
  })

  it("has who has no basket put down what they have there, as ever", () => {
    const litter = { [shoe]: carried("ann") }
    const bins = { [ROOM]: 1 }
    const start = basketAt({ litter, bins })
    const place = spotTo(start, ROOM, "needsHands")
    const without = at(basketAt({ litter, bins }, false), place)
    expect(tapOf(without)?.kind).toBe("putDown")
  })

  it("is the same with those in the big can", () => {
    const start = basketAt({ litter: { [shoe]: carried("ann") } })
    const full = { ...start, cans: { ...start.cans, [CLOSET]: 1 } }
    const state = at(full, spotTo(full, CLOSET, "needsHands"))
    expect(tapOf(state)).toMatchObject({ of: { kind: "emptyCan" } })
    expect(heldIn(press(state, "ann"))).toEqual([shoe])
  })
})

describe("what belongs in a room", () => {
  it.each([
    ["wardrobe", ["shoe", "sock"]],
    ["writing-desk", ["book", "cards"]],
  ])("goes in its %s together", (_, kinds) => {
    const ids = ofRoom(ROOM, ...kinds)
    const [strange] = ofRoom(OTHER, ...kinds)
    expect(ids.length).toBeGreaterThan(1)
    const start = basketAt({ litter: all([...ids, strange], carried("ann")) })
    const state = go(start, ROOM, "tidyAway")
    expect(heldIn(state)).toEqual([strange])
    for (const id of ids) expect(state.litter[id].kind).toBe("putAway")
  })

  it("goes back on its bed and its rail, whatever else is in the basket", () => {
    const [pillow] = ofRoom(ROOM, "pillow")
    const [own] = ofRoom(ROOM, "towels")
    const start = basketAt({
      litter: all([pillow, own], carried("ann")),
      linen: linen("used", 1),
    })
    const back = go(start, ROOM, "putBack")
    expect(heldIn(back).toSorted()).toEqual([own, "linen-1"].toSorted())
    expect(heldIn(go(back, bathroomOf(ROOM), "hangBack"))).toEqual(["linen-1"])
  })
})

describe("used sheets and towels", () => {
  it("are taken from one room after another until the basket is full", () => {
    let state = used(ROOM, OTHER, THIRD)
    state = go(state, ROOM, "stripBed")
    state = go(state, bathroomOf(ROOM), "takeUsedTowels")
    state = go(state, OTHER, "stripBed")
    expect(Object.values(state.linen)).toEqual([
      { ...carried("ann"), is: "used" },
      { ...carried("ann"), is: "used" },
    ])
    expect(heldIn(state).length).toBe(holds)
    expect(
      spotsIn(THIRD).some(
        (place) => tapOf(at(state, place))?.kind === "stripBed",
      ),
    ).toBe(false)
  })

  it("are one set of each without a basket", () => {
    const start = { ...used(ROOM, OTHER), players: basketAt({}, false).players }
    const state = go(start, ROOM, "stripBed")
    const kinds = spotsIn(OTHER).map((place) => tapOf(at(state, place))?.kind)
    expect(kinds).not.toContain("stripBed")
  })

  it("go in the washer all at once, and come out together", () => {
    const start = basketAt({
      linen: linen("used", 2),
      towels: towels("used", 2),
    })
    const washing = go(start, CLOSET, "washLinen")
    expect(heldIn(washing)).toEqual([])
    expect(washing.laundry.washer).toMatchObject({ sheets: 2, towels: 2 })
    const wet = go(later(washing, CONFIG.linen.washes), CLOSET, "takeWash")
    expect(Object.values(wet.linen).map(({ is }) => is)).toEqual(["wet", "wet"])
    expect(Object.values(wet.towels)).toEqual([inHandOf("ann", "wet", 2)])
    const drying = go(wet, CLOSET, "dryLinen")
    const dry = go(later(drying, CONFIG.linen.dries), CLOSET, "takeDry")
    expect(Object.values(dry.linen).map(({ is }) => is)).toEqual([
      ...["clean", "clean"],
    ])
    expect(dry.laundry).toMatchObject({ washer: null, dryer: null })
  })

  it("leave what is clean in the basket as they go in the washer", () => {
    const start = basketAt({
      linen: {
        ...linen("used", 1),
        "linen-2": { ...carried("ann"), is: "clean" },
      },
      towels: towels("used", 1),
    })
    expect(heldIn(go(start, CLOSET, "washLinen"))).toEqual(["linen-2"])
  })

  it("lie before the machine if they come out for who can't hold them all", () => {
    const load = { sheets: holds, towels: 0, until: 0 }
    const start = inn({
      ann: { at: NOWHERE, has: false },
      bob: { at: NOWHERE },
    })
    const full = { ...start, laundry: { ...start.laundry, washer: load } }
    const state = go(full, CLOSET, "takeWash")
    expect(state.laundry.washer).toBeNull()
    expect(heldIn(state).length).toBe(1)
    const lying = litterIn(world, state, CLOSET)
    expect(lying.map(({ kind }) => kind)).toEqual(
      Array<string>(holds - 1).fill("wetLinen"),
    )
  })

  it("are swapped for those in there, though not all of them fit in the basket", () => {
    const load = { sheets: 2, towels: 3, until: 0 }
    const start = basketAt({
      linen: { ...linen("used", 2) },
      towels: towels("clean", 1),
    })
    const full = { ...start, laundry: { ...start.laundry, washer: load } }
    const state = go(full, CLOSET, "swapWash")
    expect(state.laundry.washer).toMatchObject({ sheets: 2, towels: 0 })
    expect(heldIn(state).length).toBe(holds)
    expect(Object.values(state.linen).every(({ is }) => is === "wet")).toBe(
      true,
    )
    expect(Object.keys(state.linen).length).toBe(2)
    const inAll = Object.values(state.towels).reduce(
      (sum, { count }) => sum + count,
      0,
    )
    expect(inAll).toBe(1 + 3)
  })
})

describe("the shelves", () => {
  it("give clean ones until the basket is full, and then take them all back", () => {
    const messy = used(ROOM, OTHER, THIRD)
    const litter = { ...messy.litter, [rubbishOf(ROOM)[0]]: carried("ann") }
    const start = { ...messy, litter }
    const laundry = { ...start.laundry, sheets: holds, towels: holds }
    const stocked = { ...start, laundry }
    const some = spotTo(stocked, CLOSET, "takeLinen")
    const full = pressed(at(stocked, some), holds - 1)
    expect(heldIn(full).length).toBe(holds)
    expect(tapOf(full)?.kind).toBe("shelveLinen")
    const back = press(full, "ann")
    expect(back.laundry).toEqual(laundry)
    expect(heldIn(back).length).toBe(1)
    const more = pressed(at(back, spotTo(back, CLOSET, "takeTowel")), holds - 1)
    expect(Object.values(more.towels)).toEqual(towelsIn(holds - 1))
    expect(tapOf(more)?.kind).toBe("returnTowel")
    expect(press(more, "ann").laundry).toEqual(laundry)
  })

  it("give one for each bed and rail that needs any, before those are stripped too", () => {
    const start = used(ROOM, OTHER)
    const laundry = { ...start.laundry, sheets: holds, towels: holds }
    const stocked = { ...start, laundry }
    for (const [takes, back] of [
      ["takeLinen", "shelveLinen"],
      ["takeTowel", "returnTowel"],
    ] as const) {
      const place = spotTo(stocked, CLOSET, takes)
      const two = pressed(at(stocked, place), 2)
      expect(heldIn(two).length).toBe(2)
      expect(tapOf(two)?.kind).toBe(back)
      expect(heldIn(press(two, "ann"))).toEqual([])
      // A room behind boards needs none.
      const one = press(at(stocked, place), "ann")
      expect(tapOf(one)?.kind).toBe(takes)
      expect(tapOf({ ...one, closedRooms: [OTHER] })?.kind).toBe(back)
    }
    const three = used(ROOM, OTHER, THIRD)
    const all = { ...three, laundry }
    const got = pressed(at(all, spotTo(all, CLOSET, "takeLinen")), holds)
    expect(heldIn(got).length).toBe(holds)
  })

  it("take clean ones back at once if nothing needs them", () => {
    const start = basketAt({ linen: linen("clean", 2) })
    const back = go(start, CLOSET, "shelveLinen")
    expect(heldIn(back)).toEqual([])
    expect(back.laundry.sheets).toBe(start.laundry.sheets + 2)
    const others = basketAt({ towels: towels("clean", 2) })
    const hung = go(others, CLOSET, "returnTowel")
    expect(hung.laundry.towels).toBe(others.laundry.towels + 2)
    // With none in hand one can be taken all the same.
    expect(heldIn(go(basketAt(), CLOSET, "takeLinen")).length).toBe(1)
  })

  it("take what is left over back once there are no more on them", () => {
    const start = basketAt({ linen: linen("clean", 1) })
    const bare = { ...start, laundry: { ...start.laundry, sheets: 0 } }
    expect(go(bare, CLOSET, "shelveLinen").laundry.sheets).toBe(1)
  })

  it("give clean ones beside used ones, as long as there is room", () => {
    const start = basketAt({ linen: linen("used", 1) })
    const state = go(start, CLOSET, "takeLinen")
    expect(Object.values(state.linen).map(({ is }) => is)).toEqual([
      ...["used", "clean"],
    ])
    const full = basketAt({ linen: linen("used", holds) })
    spotTo(full, CLOSET, "notClean")
  })
})

describe("clean sheets and towels", () => {
  const bare = { done: false, work: 0, linen: "none" } as const
  const bed = (room: string) => ({ [bedOf(world, room)!.id]: bare })

  it("make one bed after another, whatever else is in the basket", () => {
    const start = basketAt({
      linen: { "linen-1": { ...carried("ann"), is: "used" }, ...cleanOnes },
      fixtures: { ...bed(ROOM), ...bed(OTHER) },
    })
    const isHere = (place: Place) =>
      interactionsOf(world, start, { ...start.players[0], place }, CONFIG)
    const make = (state: GameState, room: string) => {
      const { id } = bedOf(world, room)!
      const place = spotsIn(room).find((spot) => isHere(spot).hold?.id === id)!
      expect(isHere(place).tap).toBeNull()
      let now = step(at(state, place), { ann: PRESS })
      for (let i = 0; i < 400 && !bedIn(now, room).done; i += 1)
        now = step(now, { ann: HOLD })
      return step(now)
    }
    const one = make(start, ROOM)
    expect(bedIn(one, ROOM).done).toBe(true)
    expect(heldIn(one).length).toBe(holds - 1)
    const both = make(one, OTHER)
    expect(bedIn(both, OTHER).done).toBe(true)
    expect(Object.values(both.linen)).toEqual([
      { ...carried("ann"), is: "used" },
    ])
  })

  it("hang on one rail after another, whatever else is in the basket", () => {
    const start = basketAt({
      litter: {
        ...all(ofRoom(ROOM, "towels"), { kind: "inWash" }),
        ...all(ofRoom(OTHER, "towels"), { kind: "inWash" }),
      },
      towels: {
        "towel-1": inHandOf("ann", "used"),
        "towel-2": inHandOf("ann"),
        "towel-3": inHandOf("ann"),
      },
    })
    const one = go(start, bathroomOf(ROOM), "hangTowels")
    const both = go(one, bathroomOf(OTHER), "hangTowels")
    expect(both.towels).toEqual({ "towel-1": inHandOf("ann", "used") })
  })

  it("go to a guest who wants one, and a used one never does", () => {
    const game = createGame(world, { seed: 1, players: ["ann"] })
    const guest = game.guests.find(({ room, wasHere }) => wasHere && room)!
    const start = basketAt({
      guests: [
        {
          ...guest,
          wants: { what: "towel", since: 0 },
          lateWish: true,
          calledAt: 0,
        },
      ],
      towels: {
        "towel-1": inHandOf("ann", "used"),
        "towel-2": inHandOf("ann"),
      },
    })
    const state = go(start, guest.room!, "leaveTowel")
    expect(state.guests[0].wants).toBeUndefined()
    expect(state.towels).toEqual({ "towel-1": inHandOf("ann", "used") })
    const kinds = spotsIn(guest.room!).map(
      (place) =>
        tapOf(at({ ...start, towels: towels("used", 1) }, place))?.kind,
    )
    expect(kinds).not.toContain("leaveTowel")
  })
})

it("puts no more in a machine than somebody can have brought", () => {
  const isFine = (load: object, has = true) => {
    const start = basketAt({}, has)
    const washer = { sheets: 0, towels: 0, until: 0, ...load }
    const state = { ...start, laundry: { ...start.laundry, washer } }
    return stateOf(state, world) !== null
  }
  expect(isFine({ sheets: holds })).toBe(true)
  expect(isFine({ sheets: holds - 1, towels: 3 })).toBe(true)
  expect(isFine({ sheets: holds, towels: 1 })).toBe(false)
  expect(isFine({ sheets: holds + 1 })).toBe(false)
  expect(isFine({ sheets: 1, towels: 1 }, false)).toBe(true)
  expect(isFine({ sheets: 2 }, false)).toBe(false)
})

describe("a full basket", () => {
  const [first, ...others] = rubbishOf(ROOM)
  const inBasket = all(others.slice(0, holds), carried("ann"))

  it("takes nothing more, but isn't emptied beside what one reaches for", () => {
    const litter = { ...inBasket, [first]: lyingAt(NOWHERE) }
    const start = basketAt({ litter })
    expect(tapOf(start)).toEqual({
      ...{ kind: "basketFull", of: { kind: "pickUp", id: first } },
    })
    const state = press(start, "ann")
    expect(state.litter).toEqual(start.litter)
    // Whoever has none puts down what they have there, as ever.
    const one = basketAt(
      {
        litter: {
          ...litter,
          ...all(others, PUT_AWAY),
          [others[0]]: carried("ann"),
        },
      },
      false,
    )
    expect(tapOf(one)?.kind).toBe("putDown")
  })

  it("is no reason to empty it by a used bed or rail either", () => {
    const messy = {
      ...used(ROOM),
      litter: { ...used(ROOM).litter, ...inBasket },
    }
    for (const [room, kind] of [
      [ROOM, "stripBed"],
      [bathroomOf(ROOM), "takeUsedTowels"],
    ] as const) {
      const state = at(messy, spotTo(messy, room, "basketFull"))
      expect(tapOf(state)).toMatchObject({ of: { kind } })
      expect(press(state, "ann").litter).toEqual(state.litter)
    }
  })

  it.each([
    ["trash", { litter: inBasket }],
    ["clean sheets", { linen: linen("clean", holds) }],
    ["used sheets", { linen: linen("used", holds) }],
  ])("isn't emptied beside a machine that is done: %s", (_, held) => {
    const start = basketAt(held)
    const isDone = { sheets: 1, towels: 1, until: 0 }
    const runs = { ...isDone, until: timeOf(start, CONFIG) + 1 }
    const busy = {
      ...start,
      laundry: { ...start.laundry, washer: runs, dryer: isDone },
    }
    const dryer = world.rooms[CLOSET].furniture.find(
      ({ kind }) => kind === "dryer",
    )!
    const beside = spotsIn(CLOSET).filter((place) =>
      isInReach(place, dryer, CONFIG),
    )
    const taps = beside.map((place) => tapOf(at(busy, place)))
    expect(taps).toContainEqual({
      ...{ kind: "basketFull", of: { kind: "takeDry", machine: "dryer" } },
    })
    expect(taps.map((tap) => tap?.kind)).not.toContain("putDown")
    const state = at(busy, spotTo(busy, CLOSET, "basketFull"))
    expect(heldIn(press(state, "ann"))).toEqual(heldIn(state))
    // As one that still runs has nothing to give, all goes on the floor there.
    const both = { ...busy, laundry: { ...busy.laundry, dryer: runs } }
    spotTo(both, CLOSET, "putDown")
  })

  it("isn't emptied beside a shelf with anything on it", () => {
    const start = basketAt({ litter: inBasket })
    const shelves = [
      ["linens", "takeLinen"],
      ["towels", "takeTowel"],
    ] as const
    for (const [shelf, kind] of shelves) {
      const piece = world.rooms[CLOSET].furniture.find(
        (each) => each.kind === shelf,
      )!
      const beside = spotsIn(CLOSET).filter((place) =>
        isInReach(place, piece, CONFIG),
      )
      const tapsOf = (state: GameState) =>
        beside.map((place) => tapOf(at(state, place)))
      expect(tapsOf(start)).toContainEqual({
        ...{ kind: "basketFull", of: { kind } },
      })
      expect(tapsOf(start).map((tap) => tap?.kind)).not.toContain("putDown")
    }
  })

  it("hides nothing that one can do there", () => {
    const start = basketAt({ litter: inBasket })
    const place = spotTo(start, ROOM, "throwAway")
    const lying = { ...inBasket, [first]: lyingAt(place) }
    expect(
      tapOf(at({ ...start, litter: { ...start.litter, ...lying } }, place))
        ?.kind,
    ).toBe("throwAway")
  })
})

describe("all that is in a basket", () => {
  const [litter] = rubbishOf(ROOM)
  const filled = (place = NOWHERE) =>
    inn(
      { ann: { at: place }, bob: { at: NOWHERE } },
      {
        litter: { [litter]: carried("ann"), [THEIRS]: carried("bob") },
        linen: linen("wet", 1),
        towels: towels("clean", 2),
      },
    )
  /** What there is, wherever it is. */
  const stock = ({ linen, towels }: GameState) => [
    Object.values(linen).map(({ is }) => is),
    Object.values(towels).map(({ is, count }) => ({ is, count })),
  ]

  it("is in a save, and is the other's once they swap places", () => {
    const full = filled()
    const load = { sheets: holds, towels: 0, until: 0 }
    const state = { ...full, laundry: { ...full.laundry, washer: load } }
    const read = readSave(writeSave(state))
    expect(read.ok && read.state).toEqual(state)
    const swapped = swapPlayers(state)
    const mine = heldIn(state, state.players[0].id)
    expect(heldIn(swapped, state.players[1].id)).toEqual(mine)
    expect(stateOf(swapped, world)).toBe(swapped)
  })

  it("lies where they were once they leave for good, and is theirs while they are away", () => {
    const start = filled()
    const away = step(start, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(heldIn(away).length).toBe(holds)
    expect(heldIn(step(away)).length).toBe(holds)
    const gone = step(start, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(heldIn(gone)).toEqual([])
    expect(heldIn(gone, "bob")).toEqual([THEIRS])
    expect(litterIn(world, gone, "hallway").length).toBe(holds)
    expect(stock(gone)).toEqual(stock(start))
  })

  it("is dropped by who is bitten", () => {
    const start = filled()
    const bitten = bitePlayer(
      world,
      start,
      "ann",
      start.players[1].place,
      CONFIG,
    )
    expect(heldIn(bitten)).toEqual([])
    expect(litterIn(world, bitten, "hallway").length).toBe(holds)
    expect(stock(bitten)).toEqual(stock(start))
    expect(stateOf(bitten, world)).toBe(bitten)
  })

  it("stays so while the storm closes a room, but for what belongs in there", () => {
    const [room] = Object.keys(world.guestRooms).filter(
      (each) => world.guestRooms[each].closesOn !== undefined,
    )
    const [bottle] = rubbishOf(room)
    const [forgotten] = ofRoom(room, "shoe", "sock", "book", "cards")
    const start = {
      ...basketAt({
        litter: all([bottle, forgotten], carried("ann")),
        linen: linen("used", 1),
      }),
      ...{ stormHit: {}, closedRooms: [], reopensOn: {} },
    }
    const closed = stepStormDamage(world, start, CONFIG)
    expect(closed.closedRooms).toContain(room)
    expect(stateOf(closed, world)).toBe(closed)
    expect(heldIn(closed).toSorted()).toEqual([bottle, "linen-1"].toSorted())
    expect(closed.litter[forgotten].kind).toBe("putAway")
  })

  it("is shown where it goes, each to its place", () => {
    const [shoe] = ofRoom(ROOM, "shoe", "sock")
    const start = basketAt({
      litter: { [litter]: carried("ann"), [shoe]: carried("ann") },
      linen: linen("used", 1),
    })
    const whereTo = (place: Place) => {
      const state = at(start, place)
      return whereItGoes(world, state, state.players[0], CONFIG)
    }
    const { interiorEntrance } = world.guestRooms[ROOM]
    const kinds = whereTo(interiorEntrance).goals.map(({ kind }) => kind)
    expect(kinds).toEqual(expect.arrayContaining(["bin", "wardrobe"]))
    const inCloset = whereTo(world.rooms[CLOSET].markers.entrance)
    expect(inCloset).toMatchObject({ goals: [{ kind: "washer" }], door: null })
    // In the hallway, first towards the room that anything in there is from.
    const doorTo = (room: string) =>
      world.rooms.hallway.doors.find(({ to }) => to.room === room)!.id
    expect(whereTo(NOWHERE).door).toBe(doorTo(ROOM))
    const { players } = at(start, NOWHERE)
    const left = { ...basketAt({ linen: linen("used", 1) }), players }
    expect(whereItGoes(world, left, players[0], CONFIG).door).toBe(
      doorTo(CLOSET),
    )
  })
})

it("shows the way to a guest who wants a towel, also with trash in the basket", () => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const guest = game.guests.find(({ room, wasHere }) => wasHere && room)!
  const start = basketAt({
    guests: [{ ...guest, wants: { what: "towel", since: 0 }, lateWish: true }],
    towels: towels("clean", 1),
  })
  const full = Object.fromEntries(
    Object.keys(start.bins).map((room) => [room, CONFIG.binHolds]),
  )
  const doorOf = (state: GameState) =>
    whereItGoes(world, state, state.players[0], CONFIG).door
  const way = doorOf(start)
  expect(way).not.toBeNull()
  const [bottle] = rubbishOf(guest.room === ROOM ? OTHER : ROOM)
  const litter = { ...start.litter, [bottle]: carried("ann") }
  expect(doorOf({ ...start, litter, bins: full })).toBe(way)
  // Nobody is sent into their room with nothing but trash.
  const others = { ...full, [guest.room!]: 0 }
  expect(doorOf({ ...start, litter, towels: {}, bins: others })).toBeNull()
})

describe("what is put down together", () => {
  const ids = rubbishOf(ROOM).slice(0, holds)
  const dropped = (state: GameState) =>
    withoutLitterOf(world, state, state.players[0], CONFIG)
  const lyingIn = (state: GameState, room: string) =>
    litterIn(world, { ...state, ...dropped(state) }, room)

  it.each([ROOM, OTHER, CLOSET, "hallway", bathroomOf(ROOM)])(
    "lies apart, on the floor of the room and in reach: %s",
    (room) => {
      const start = basketAt({ litter: all(ids, carried("ann")) })
      const one = basketAt({ litter: { [ids[0]]: carried("ann") } })
      for (const place of spotsIn(room)) {
        const lying = lyingIn(at(start, place), room)
        expect(lying.length).toBe(holds)
        const middles = lying.map(middleOf)
        expect(new Set(middles.map(({ x, y }) => `${x} ${y}`)).size).toBe(holds)
        for (const thing of lying)
          expect(isInReach(place, thing, CONFIG)).toBe(true)
        // Nor is any inside a wall or a piece of furniture.
        const thin = { ...CONFIG, playerHalfSize: 0 }
        for (const middle of middles)
          expect(isStuck(middle, world.rooms[room], thin)).toBe(false)
        const alone = lyingIn(at(one, place), room)[0]
        expect(lying).toContainEqual(alone)
      }
    },
  )

  it("can be picked up again one by one", () => {
    const start = basketAt({ linen: linen("used", holds) })
    const state = press(start, "ann")
    expect(heldIn(state)).toEqual([])
    const spots = Object.values(state.linen).map((at) => JSON.stringify(at))
    expect(new Set(spots).size).toBe(holds)
    for (let i = 1; i <= holds; i += 1)
      expect(heldIn(pressed(state, i)).length).toBe(i)
  })

  it("lies apart before a machine too", () => {
    const start = inn({
      ann: { at: NOWHERE, has: false },
      bob: { at: NOWHERE },
    })
    const washer = { sheets: holds, towels: 0, until: 0 }
    const full = { ...start, laundry: { ...start.laundry, washer } }
    const lying = litterIn(world, go(full, CLOSET, "takeWash"), CLOSET)
    expect(new Set(lying.map(({ x, y }) => `${x} ${y}`)).size).toBe(holds - 1)
  })

  it("lies in one place without a basket, as ever", () => {
    const start = basketAt(
      { linen: linen("used", 1), towels: towels("used", 1) },
      false,
    )
    const [one, other] = litterIn(world, press(start, "ann"), "hallway")
    expect(middleOf(one)).toEqual(middleOf(other))
  })
})

describe("Sally, with clean ones on the floor of the closet", () => {
  const { firstDay } = CONFIG.maid
  const empty = emptyInn(firstDay, 9 * HOUR)
  const end = (change: Partial<GameState>, owns: object = OWNS) =>
    playUntil(
      { ...empty, players: [{ ...empty.players[0], ...owns }], ...change },
      firstDay * DAY + 15 * HOUR,
    ).at(-1)!

  it("shelves them all, as somebody with a basket had so many dried", () => {
    const dryer = { sheets: holds, towels: 0, until: 0 }
    const after = end({ laundry: { ...empty.laundry, dryer } })
    expect(after.linen).toEqual({})
    expect(after.laundry.sheets).toBe(empty.laundry.sheets + holds)
  })

  it("leaves them there in a game without a basket, as ever", () => {
    const { entrance } = world.rooms[CLOSET].markers
    const lies = { "linen-1": { ...lyingAt(entrance), is: "clean" } } as const
    expect(end({ linen: lies }, {}).linen).toEqual(lies)
    expect(end({ linen: lies }).linen).toEqual({})
  })
})

it("leaves Sally as she was, who gets through what was more than she can carry", () => {
  const { firstDay } = CONFIG.maid
  const empty = emptyInn(firstDay, 9 * HOUR)
  const start: GameState = {
    ...empty,
    players: [{ ...empty.players[0], ...OWNS }],
    laundry: {
      ...empty.laundry,
      washer: { sheets: holds - 1, towels: holds, until: 0 },
    },
  }
  const { sheets, towels } = empty.laundry
  const states = playUntil(start, firstDay * DAY + 15 * HOUR)
  for (const state of states)
    expect(heldIn(state, SALLY).length).toBeLessThan(3)
  const end = states.at(-1)!
  expect(end.laundry).toMatchObject({
    ...{ washer: null, dryer: null },
    ...{ sheets: sheets + holds - 1, towels: towels + holds },
  })
  expect(end.linen).toEqual({})
})

it.each([1, 2, 3])("never doubles or loses anything, seed %i", (seed) => {
  let random = seedRandom(seed)
  const draw = (max: number) => {
    const next = randomBelow(random, max)
    random = next.random
    return next.value
  }
  const rooms = [ROOM, OTHER, THIRD]
  const where = [...rooms, ...rooms.map(bathroomOf), CLOSET, CLOSET]
  const messy = withAllLying(emptyInn(DAY_TWO, 12 * HOUR), rooms)
  /** Where there is anything to tap at all, to get to it more often. */
  const spots = where.flatMap((room) => {
    const { furniture, fixtures, rail, bin } = world.rooms[room]
    return spotsIn(room).filter((place) =>
      [...furniture, ...fixtures, rail, bin].some(
        (thing) => thing && isInReach(place, thing, CONFIG),
      ),
    )
  })
  let state: GameState = {
    ...messy,
    players: [
      { id: "ann", place: spots[0], ...OWNS },
      { id: "bob", place: spots[0] },
    ],
  }
  const sheetsOf = ({ fixtures, linen, laundry }: GameState) =>
    Object.keys(linen).length +
    laundry.sheets +
    (laundry.washer?.sheets ?? 0) +
    (laundry.dryer?.sheets ?? 0) +
    Object.values(world.guestRooms).length -
    Object.values(fixtures).filter(({ linen }) => linen === "none").length
  const towelsOf = ({ litter, towels, laundry }: GameState) =>
    Object.values(towels).reduce((sum, { count }) => sum + count, 0) +
    laundry.towels +
    (laundry.washer?.towels ?? 0) +
    (laundry.dryer?.towels ?? 0) -
    Object.values(litter).filter(({ kind }) => kind === "inWash").length
  const rubbishIn = ({ litter, bins }: GameState) =>
    Object.keys(world.guestRooms)
      .flatMap(rubbishOf)
      .filter((id) => litter[id].kind !== "putAway").length +
    Object.values(bins).reduce((sum, count) => sum + count, 0)
  const [sheets, towels, rubbish] = [sheetsOf, towelsOf, rubbishIn].map((of) =>
    of(state),
  )
  let most = 0
  for (let i = 0; i < 1500; i += 1) {
    const players = state.players.map((each) =>
      draw(2) ? { ...each, place: spots[draw(spots.length)] } : each,
    )
    const holding = heldIn(state).length + 1
    // Seldom, as all would lie on the floor before long
    const taps = players.map((player) => {
      const tap = interactionsOf(world, state, player, CONFIG).tap?.kind
      return tap !== "door" && (tap !== "putDown" || draw(8 * holding) === 0)
    })
    const hurried = { ...state, players, step: state.step + 200 }
    const inputs = {
      ...(taps[0] && { ann: PRESS }),
      ...(taps[1] && { bob: PRESS }),
    }
    state = step(hurried, inputs)
    // Bags that are taken out are none of the trash any more.
    const bags = Object.keys(state.bags).length
    if (bags > 0) state = { ...state, bags: {} }
    else expect(rubbishIn(state)).toBeLessThanOrEqual(rubbish)
    expect(sheetsOf(state)).toBe(sheets)
    expect(towelsOf(state)).toBe(towels)
    expect(heldIn(state, "bob").length).toBeLessThan(3)
    most = Math.max(most, heldIn(state).length)
  }
  expect(most).toBe(holds)
})
