import { describe, expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { isDown } from "@/src/game/sim/spotter/drone"
import { createHelper, withHelper } from "@/src/game/sim/spotter/helper/helper"
import { hunterAt } from "@/src/game/sim/spotter/hunters"
import { isHidden } from "@/src/game/sim/spotter/smoke"
import { boardAt } from "@/src/game/sim/spotter/lock"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import {
  along,
  farBetween,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { CROSSINGS, blockAt } from "@/src/outside/town/sim/map/twisted"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { beginOut, opened } from "../out"

const TILE = 3200
const LONG = 20 * 700
/** One of each that somebody could ask for */
const ANY_WANTED: readonly LootId[] = [
  ...(["medicine", "battery", "tins", "wood"] as const),
  ...(["metal", "littleFuel", "coffee"] as const),
]

/** Both jobs done by helpers, or one of them by nobody, until it is over or as is asked. */
const played = (
  start: SpotterState,
  helpers: readonly ReturnType<typeof createHelper>[],
  isOver: (state: SpotterState) => boolean,
  most = LONG,
): SpotterState => {
  let state = start
  for (let i = 0; i < most && !isOver(state); i += 1)
    state = tickSpotter(
      state,
      Object.fromEntries(helpers.map((each) => [each.id, each.input(state)])),
    )
  return state
}
const isIn = ({ refuge }: SpotterState) => refuge.phase !== "out"
const alone = (state: SpotterState): SpotterState => ({
  ...state,
  // Nobody hunts for a long while
  refuge: { ...state.refuge, since: state.step + 1e6 },
  hunt: { ...state.hunt, shiftsFrom: 1e6, traps: [], slowFrom: 1e6 },
})

describe("a helper who walks", () => {
  it("fetches what the pilot has found, and brings it home", () => {
    const helper = createHelper("p1")
    const start = alone(beginOut(2))
    const over = played(start, [helper, createHelper("p2")], isIn)
    expect(over.refuge.phase).toBe("evening")
    expect(over.refuge.fell).toBeUndefined()
    // More than what lay about at home already
    const many = ({ refuge }: SpotterState) =>
      Object.values(refuge.bag).reduce((sum, each) => sum + each, 0)
    expect(many(over)).toBeGreaterThan(many(start))
  })

  it("throws smoke with somebody right behind them, and stays in it", () => {
    const helper = createHelper("p1")
    const start = alone(beginOut())
    const { p1 } = start.yard.fighters
    const at = { x: p1.x + 4 * TILE, y: p1.y }
    const ears = hunterAt("ears", at, 0, start.step)
    const mind = { ...ears.mind!, mood: "chases" as const, saw: start.step, at }
    const chased: SpotterState = {
      ...start,
      yard: { ...start.yard, foes: { ears: { ...ears, mind } } },
      refuge: { ...start.refuge, made: { owns: [], rounds: 0, smokes: 1 } },
    }
    const thrown = tickSpotter(chased, { p1: helper.input(chased) })
    expect(thrown.hunt.smoke).not.toBeNull()
    const later = played(thrown, [helper], () => false, 20)
    expect(isHidden(later)).toBe(true)
  })

  it("goes where they are sent", () => {
    const helper = createHelper("p1")
    const start = alone(beginOut())
    const { p1 } = start.yard.fighters
    const to = CROSSINGS.toSorted(
      (one, other) => farBetween(p1, one) - farBetween(p1, other),
    )[2]
    helper.send(to, start)
    const isThere = ({ yard }: SpotterState) =>
      yard.fighters.p1 && farBetween(yard.fighters.p1, to) < 2 * TILE
    expect(isThere(played(start, [helper], isThere, 1200))).toBe(true)
  })

  it("waits to be told where to go, as they know of nothing", () => {
    const helper = createHelper("p1")
    const start = alone(beginOut())
    const later = played(start, [helper], () => false, 200)
    const { p1 } = later.yard.fighters
    expect(farBetween(p1, start.yard.fighters.p1)).toBeLessThan(TILE)
    expect(helper.says(later)).toEqual({ line: "waits" })
  })

  it("goes round a trap that the drone is over, as they know of no other", () => {
    const start = alone(beginOut())
    const [from, to] = [CROSSINGS[4], CROSSINGS[5]]
    const { p1 } = start.yard.fighters
    const trap = { x: from.x + 8 * TILE, y: from.y }
    const { drone } = start.hunt
    const state = {
      ...start,
      yard: { ...start.yard, fighters: { p1: { ...p1, ...from } } },
      hunt: { ...start.hunt, traps: [trap], drone: { ...drone, ...trap } },
    }
    const isCaught = ({ hunt }: SpotterState) =>
      hunt.traps[0].shut !== undefined
    const goes = (first: SpotterState) => {
      const helper = createHelper("p1")
      helper.send(to, first)
      return played(first, [helper], isCaught, 150)
    }
    const shown = goes(state)
    expect(isCaught(shown)).toBe(false)
    expect(shown.yard.fighters.p1.x).toBeGreaterThan(trap.x)
    const far = { ...drone, ...CROSSINGS[15] }
    expect(
      isCaught(goes({ ...state, hunt: { ...state.hunt, drone: far } })),
    ).toBe(true)
  })

  it("gets to where a trap that they are told of lies right before it", () => {
    const start = alone(beginOut())
    const { p1 } = start.yard.fighters
    const lock = start.hunt.lock!
    // Each place of the town, and a trap on the way to where one comes in there
    const stuck = [1, 2, 3, 4, 5, 6, 7, 8].filter((block) => {
      const boards = [{ block, isRead: false }]
      const hunt = { ...start.hunt, lock: { ...lock, boards } }
      const to = boardAt({ yard: start.yard, hunt }, 0)
      const [from] = CROSSINGS.toSorted(
        (one, other) => farBetween(to, one) - farBetween(to, other),
      )
      const by = along(wayTo(to, from), 3 * TILE)
      const trap = { x: to.x + by.x, y: to.y + by.y }
      const helper = createHelper("p1")
      const state = {
        ...start,
        yard: { ...start.yard, fighters: { p1: { ...p1, ...from } } },
        hunt: {
          ...start.hunt,
          ...{ traps: [trap], drone: { ...start.hunt.drone, ...trap } },
        },
      }
      helper.send(to, state)
      const isThere = ({ yard }: SpotterState) =>
        farBetween(yard.fighters.p1, to) < 2 * TILE
      return !isThere(played(state, [helper], isThere, 500))
    })
    expect(stuck).toEqual([])
  })

  it("reads what is painted on the way home, and waits before the door", () => {
    const helper = createHelper("p1")
    const start = alone(beginOut())
    helper.send("home", start)
    const isRead = ({ hunt }: SpotterState) =>
      hunt.lock!.boards.every((each) => each.isRead)
    expect(helper.says(tickSpotter(start, {}))?.line).toBe("comesHome")
    const read = played(start, [helper], isRead, 4000)
    expect(isRead(read)).toBe(true)
    const waits = played(
      read,
      [helper],
      () => helper.says(read)?.line === "locked",
      2500,
    )
    expect(waits.refuge.phase).toBe("out")
    expect(helper.says(waits)?.line).toBe("locked")
  })

  it("stays on the way home once it is time to, also with home nearer", () => {
    const helper = createHelper("p1")
    const start = opened(alone(beginOut()))
    const { p1 } = start.yard.fighters
    const night = start.town!.night!
    const spent = { ...night.spent, p1: night.outdoors.p1 - 800 }
    /** So far from home, with little air left */
    const from = (tiles: number): SpotterState => ({
      ...start,
      yard: {
        ...start.yard,
        fighters: { p1: { ...p1, x: p1.x + tiles * TILE } },
      },
      town: { ...start.town!, night: { ...night, spent } },
    })
    helper.input(from(10))
    expect(helper.says(from(10))?.line).toBe("waits")
    helper.input(from(60))
    expect(helper.says(from(60))?.line).toBe("comesHome")
    helper.input(from(10))
    expect(helper.says(from(10))?.line).toBe("comesHome")
  })

  it("gets at a thing that has another close before it", () => {
    const start = alone(beginOut())
    const { map } = start.yard
    const { spots } = mapOf(map)
    const night = start.town!.night!
    const { p1 } = start.yard.fighters
    // All that lies about on the streets, each from the crossing next to it
    const cars = spots.filter(
      (spot) =>
        spot.id.startsWith("car ") && blockAt(map, middleOf(spot)) === -1,
    )
    expect(cars.length).toBeGreaterThan(0)
    const missed = cars.filter(({ id, ...spot }) => {
      const at = middleOf(spot)
      const [from] = CROSSINGS.toSorted(
        (one, other) => farBetween(at, one) - farBetween(at, other),
      )
      const state: SpotterState = {
        ...start,
        yard: { ...start.yard, fighters: { p1: { ...p1, ...from } } },
        town: {
          ...start.town!,
          night: { ...night, lies: { ...night.lies, [id]: ANY_WANTED } },
        },
        hunt: { ...start.hunt, known: { [id]: { shown: 99, took: 0 } } },
      }
      const isAt = ({ town }: SpotterState) =>
        town!.night!.searches.p1?.spot === id
      return !isAt(played(state, [createHelper("p1")], isAt, 500))
    })
    expect(missed.map(({ id }) => id)).toEqual([])
  })

  it("comes home once they are called", () => {
    const helper = createHelper("p1")
    const start = opened(alone(beginOut()))
    helper.send(CROSSINGS[0], start)
    const away = played(
      start,
      [helper],
      ({ yard }) =>
        farBetween(yard.fighters.p1, start.yard.fighters.p1) > 20 * TILE,
      1200,
    )
    expect(away.refuge.phase).toBe("out")
    helper.send("home", away)
    expect(helper.says(away)?.line).toBe("comesHome")
    expect(played(away, [helper], isIn, 1500).refuge.phase).toBe("evening")
  })
})

describe("a helper who flies", () => {
  it("looks into things, and says where there is what is needed", () => {
    const helper = createHelper("p2")
    const start = alone(beginOut(2))
    const found = played(
      start,
      [helper],
      (state) => helper.says(state)?.line === "found",
      4000,
    )
    expect(Object.keys(found.hunt.known).length).toBeGreaterThan(0)
    const said = helper.says(found)!
    const { map } = found.yard
    const spot = mapOf(map).spots.find(
      (each) => farBetween(middleOf(each), said.at!) < 1,
    )!
    expect(found.town!.night!.lies[spot.id]).toContain(said.what)
    expect(said.block).toBe(blockAt(map, said.at!))
  })

  it("gets to look into what has something to set off beside it", () => {
    const start = alone(beginOut())
    const { map } = start.yard
    const isByGadget = (at: Point) =>
      GADGETS.some((_, i) => farBetween(gadgetAt(map, i), at) < 5 * TILE)
    const { spots } = mapOf(map)
    const all = spots
      .filter((spot) => blockAt(map, middleOf(spot)) > 0)
      .filter((spot) => isByGadget(middleOf(spot)))
    const sides = [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x, y })))
    const missed = all.flatMap(({ id, ...spot }) =>
      sides.filter((side) => {
        // It is all that is left to look into.
        const known = Object.fromEntries(
          spots
            .filter((each) => each.id !== id)
            .map((each) => [each.id, { shown: 99, took: 0 }]),
        )
        const at = middleOf(spot)
        // Almost over it already
        const from = {
          x: at.x + 1.1 * side.x * TILE,
          y: at.y + 1.1 * side.y * TILE,
        }
        const drone = { ...start.hunt.drone, ...from }
        const state = { ...start, hunt: { ...start.hunt, known, drone } }
        const isLooking = ({ hunt }: SpotterState) => hunt.scouts === id
        const helper = createHelper("p2")
        return !isLooking(played(state, [helper], isLooking, 100))
      }),
    )
    expect(all.length).toBeGreaterThan(0)
    expect(missed).toEqual([])
  })

  it("draws them away without being hit all the time", () => {
    const helper = createHelper("p2")
    const start = { ...beginOut(), step: 3000 }
    let [state, hits] = [start, 0]
    for (let i = 0; i < 2400 && !isIn(state); i += 1) {
      const next = tickSpotter(state, { p2: helper.input(state) })
      const wasDown = isDown(state.hunt.drone)
      if (!wasDown && isDown(next.hunt.drone)) hits += 1
      state = next
    }
    expect(hits).toBeLessThanOrEqual(1)
  })

  it("warns of who is near before all else", () => {
    const helper = createHelper("p2")
    const state = tickSpotter({ ...beginOut(), step: 3000 }, {})
    const { p1 } = state.yard.fighters
    const { ears } = state.yard.foes
    const foes = { ears: { ...ears, x: p1.x + 8 * TILE, y: p1.y } }
    const near = { ...state, yard: { ...state.yard, foes } }
    expect(helper.says(near)).toEqual({
      ...{ line: "near", at: { x: foes.ears.x, y: foes.ears.y } },
    })
  })
})

describe("what a helper who flies has found", () => {
  const helper = createHelper("p2")
  const start = alone(beginOut())
  const night = start.town!.night!
  const wishes = { ...start.refuge.wishes }
  wishes.son = { ...wishes.son, wants: "medicine", met: false }
  wishes.cook = { ...wishes.cook, wants: "food", met: false }
  wishes.mother = { ...wishes.mother, met: true }
  wishes.mechanic = { ...wishes.mechanic, met: true }
  const p1 = { ...start.yard.fighters.p1, ...CROSSINGS[0] }
  const spots = mapOf(start.yard.map)
    .spots.filter((spot) => blockAt(start.yard.map, middleOf(spot)) > 0)
    .toSorted(
      (one, other) =>
        farBetween(p1, middleOf(one)) - farBetween(p1, middleOf(other)),
    )
  const [near, far] = [spots[0], spots.at(-1)!]
  /** That is known to lie near and far, with this in the pack. */
  const says = (first: LootId, last: LootId, pack: readonly LootId[] = []) =>
    helper.says({
      ...start,
      yard: { ...start.yard, fighters: { p1 } },
      refuge: { ...start.refuge, wishes },
      town: {
        ...start.town!,
        night: {
          ...night,
          lies: { ...night.lies, [near.id]: [first], [far.id]: [last] },
          packs: { p1: packOf(pack, 24) },
        },
      },
      hunt: {
        ...start.hunt,
        known: {
          [near.id]: { shown: 1, took: 0 },
          [far.id]: { shown: 1, took: 0 },
        },
      },
    })

  it("is told with the medicine first, unless all else is much nearer", () => {
    expect(says("medicine", "tins")).toMatchObject({ what: "medicine" })
    expect(says("tins", "medicine")).toMatchObject({ what: "tins" })
  })

  it("is no more of what the walker has enough of already", () => {
    const next = says("medicine", "tins", ["medicine"])
    expect(next).toMatchObject({ line: "found", what: "tins" })
    expect(says("medicine", "medicine", ["medicine"])?.line).not.toBe("found")
  })
})

describe("a helper who flies, and the door", () => {
  const boardsOf = (state: SpotterState, isRead: boolean): SpotterState => {
    const lock = state.hunt.lock!
    const boards = lock.boards.map((each) => ({ ...each, isRead }))
    return { ...state, hunt: { ...state.hunt, lock: { ...lock, boards } } }
  }
  const isOpen = ({ hunt }: SpotterState) => hunt.lock!.isOpen
  const start = alone(beginOut())

  it("gives the code once both have been read to them, and not before", () => {
    const helper = createHelper("p2")
    expect(isOpen(played(start, [helper], isOpen, 400))).toBe(false)
    const read = boardsOf(start, true)
    expect(isOpen(played(read, [helper], isOpen, 400))).toBe(true)
  })

  it("says where something is painted to who has what they came for", () => {
    const helper = createHelper("p2")
    const night = start.town!.night!
    const packs = { p1: packOf(["wood"], 24) }
    const has = {
      ...start,
      town: { ...start.town!, night: { ...night, packs } },
    }
    expect(helper.says(has)).toMatchObject({ line: "painted" })
    expect(helper.says(boardsOf(has, true))?.line).toBe("home")
  })
})

describe("a helper who flies, and the air of who walks", () => {
  it("calls them home in time to read what is painted on the way", () => {
    const helper = createHelper("p2")
    const start = alone(beginOut())
    const night = start.town!.night!
    const { p1 } = start.yard.fighters
    // Before the door, where the way home takes nothing, but the clues are far off
    const boards = [0, 1].map((i) => boardAt(start, i))
    const far = Math.min(...boards.map((at) => farBetween(p1, at)))
    const left = Math.round((far / TILE) * 10) + 600
    const spent = { ...night.spent, p1: night.outdoors.p1 - left }
    const late = {
      ...start,
      town: { ...start.town!, night: { ...night, spent } },
    }
    expect(helper.says(start)?.line).toBe("looks")
    expect(helper.says(late)?.line).toBe("painted")
    expect(helper.says(opened(late))?.line).toBe("looks")
  })
})

describe("what only the drone sees", () => {
  const helper = createHelper("p2")
  const start = alone(beginOut())
  const { p1 } = start.yard.fighters
  const at = (tiles: number) => ({ x: p1.x + tiles * TILE, y: p1.y })
  const says = (hunt: Partial<SpotterState["hunt"]>) =>
    helper.says({ ...start, hunt: { ...start.hunt, ...hunt } })

  it("is told to who walks, and a trap before their feet first", () => {
    expect(says({ slow: at(8) })).toEqual({ line: "slow", at: at(8) })
    expect(says({ slow: at(8), traps: [at(3)] })).toEqual({
      ...{ line: "trap", at: at(3) },
    })
    expect(says({ traps: [{ ...at(3), shut: 1 }] })?.line).toBe("looks")
    expect(says({ slow: at(60), traps: [at(20)] })?.line).toBe("looks")
  })
})

describe("in the diner", () => {
  it("a helper has always eaten, and takes none of what there is", () => {
    const { own, ...state } = beginSpotter({ seed: 5, players: ["p1", "p2"] })
    const hungry = { ...state, own: { ...own, p2: { ate: false } } }
    expect(withHelper(hungry, "p2").own.p2.ate).toBe(true)
    expect(withHelper(hungry, "p2").refuge).toEqual(state.refuge)
  })

  it("a helper stays where they are, and says nothing", () => {
    const helper = createHelper("p2")
    const state = beginSpotter({ seed: 5, players: ["p1", "p2"] })
    expect(helper.input(state)).toEqual(NO_INPUT)
    expect(helper.says(state)).toBeNull()
  })
})
