import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isChore, jobsIn } from "@/src/sim/jobs"
import { stockOf } from "@/src/sim/junk"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { deal, seedRandom } from "@/src/shared/sim/random"
import { isInReach, isWithin } from "@/src/sim/reach"
import { isStuckIn } from "@/src/sim/walking"
import { isOverlapping, middleOf, type Junk, type Place } from "@/src/sim/world"
import { footOfStairs } from "./downCellar"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The junk in the cellar: see src/sim/junk.ts.
 */

const CELLAR = world.cellar!
const room = world.rooms[CELLAR]
const { entrance } = room.markers
const all = room.junk!
const TILE = CONFIG.unitsPerTile

const open = emptyInn(CONFIG.cellar.opensOn, 12 * HOUR)
/** The cellar with these players in it, and these pieces gone. */
const digging = (
  places: Readonly<Record<string, Place>>,
  gone: readonly Junk[] = [],
): GameState => ({
  ...open,
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  junk: Object.fromEntries(gone.map(({ id }) => [id, "gone"])),
})

const isIn = ({ x, y }: Place, piece: Junk) =>
  x > piece.x - CONFIG.playerHalfSize &&
  x < piece.x + piece.width + CONFIG.playerHalfSize &&
  y > piece.y - CONFIG.playerHalfSize &&
  y < piece.y + piece.height + CONFIG.playerHalfSize

/** Every step of somebody who goes on in one direction until they get no further. */
const pushOn = (start: GameState, input: Partial<PlayerInput>) => {
  let state = start
  for (;;) {
    const next = tick(world, state, { ann: { ...NO_INPUT, ...input } })
    const [before, after] = [state, next].map(({ players }) => players[0].place)
    if (before.x === after.x && before.y === after.y) return state
    state = next
  }
}

describe("junk in the cellar", () => {
  it("is on its floor, no piece on another, and clear of who comes in", () => {
    for (const [i, piece] of all.entries()) {
      const [floor] = room.floors
      expect(piece.x).toBeGreaterThanOrEqual(floor.x)
      expect(piece.y).toBeGreaterThanOrEqual(floor.y)
      expect(piece.x + piece.width).toBeLessThanOrEqual(floor.x + floor.width)
      expect(piece.y + piece.height).toBeLessThanOrEqual(floor.y + floor.height)
      for (const other of all.slice(i + 1))
        expect(isOverlapping(piece, other), other.id).toBe(false)
    }
    expect(isStuckIn(world, {}, entrance, CONFIG)).toBe(false)
  })

  it("stands in everybody's way until it is gone", () => {
    const start = digging({ ann: footOfStairs })
    const stopped = pushOn(start, { moveY: 1 }).players[0].place
    const inTheWay = all.filter((piece) =>
      isIn({ ...stopped, y: stopped.y + CONFIG.playerSpeed }, piece),
    )
    expect(inTheWay.length).toBeGreaterThan(0)
    const cleared = digging({ ann: stopped }, inTheWay)
    expect(pushOn(cleared, { moveY: 1 }).players[0].place.y).toBeGreaterThan(
      stopped.y + TILE / 2,
    )
    // It still is while there is only work on it.
    const begun = {
      ...start,
      junk: Object.fromEntries(inTheWay.map(({ id }) => [id, { work: 5 }])),
    }
    expect(pushOn(begun, { moveY: 1 }).players[0].place).toEqual(stopped)
  })

  it("lets nobody stand in any piece, nor leaves any trace once all is gone", () => {
    const gone = digging({}, all).junk
    for (const piece of all) {
      const middle = middleOf(piece)
      expect(isStuckIn(world, {}, middle, CONFIG), piece.id).toBe(true)
      expect(isStuckIn(world, {}, middle, CONFIG, {}), piece.id).toBe(true)
      const isByWall = isStuckIn(world, {}, middle, CONFIG, gone)
      const { x, y, width, height } = room.floors[0]
      const half = CONFIG.playerHalfSize
      expect(isByWall, piece.id).toBe(
        middle.x <= x + half ||
          middle.y <= y + half ||
          middle.x >= x + width - half ||
          middle.y >= y + height - half,
      )
    }
  })

  it("costs nothing to anybody who isn't down there", () => {
    const { hallwayEntrance: place } = Object.values(world.guestRooms)[0]
    const untouched = new Proxy(
      {},
      {
        get: () => {
          throw new Error("Somebody asks for junk")
        },
        ownKeys: () => {
          throw new Error("Somebody goes through junk")
        },
      },
    )
    expect(isStuckIn(world, {}, place, CONFIG, untouched)).toBe(false)
  })

  it("is all there at first, and only pieces that there are can be gone", () => {
    const start = digging({ ann: entrance })
    expect(start.junk).toEqual({})
    const [{ id, kind }] = all
    const { workSteps } = CONFIG.cellar.junk[kind]
    for (const junk of [{}, { [id]: "gone" }, { [id]: { work: 1 } }] as const)
      expect(stateOf({ ...start, junk }, world)).not.toBeNull()
    for (const junk of [
      { nothing: "gone" },
      { [id]: "broken" },
      { [id]: { work: 0 } },
      { [id]: { work: workSteps } },
      null,
    ])
      expect(stateOf({ ...start, junk } as GameState, world)).toBeNull()
    // Nobody has been down there while its door is stuck.
    const shut = emptyInn(CONFIG.cellar.opensOn - 1, 12 * HOUR)
    expect(stateOf(shut, world)).not.toBeNull()
    expect(stateOf({ ...shut, junk: { [id]: "gone" } }, world)).toBeNull()
  })
})

/*
 * Where players get to: spots half a tile apart, one of which is next to the last if nothing
 * is in the way of who stands there. As in the game, a piece can be hit from any spot in
 * reach of it.
 */

const STEP = TILE / 2

const reachedWith = (junk: GameState["junk"], from: Place = entrance) => {
  const seen = new Map([[`${from.x},${from.y}`, from]])
  // A map goes on to what is put in it while it is gone through.
  for (const { x, y } of seen.values())
    for (const next of [
      { x: x + STEP, y },
      { x: x - STEP, y },
      { x, y: y + STEP },
      { x, y: y - STEP },
    ]) {
      const key = `${next.x},${next.y}`
      if (seen.has(key) || !isWithin(next, room.floors[0])) continue
      if (isStuckIn(world, {}, next, CONFIG, junk)) continue
      seen.set(key, next)
    }
  return [...seen.values()]
}

/** Digs up everything, each time a piece that is in reach, by this order of them. */
const digUp = (order: readonly Junk[]) => {
  let junk: GameState["junk"] = {}
  let left = order
  while (left.length > 0) {
    const spots = reachedWith(junk)
    const next = left.find((piece) =>
      spots.some((spot) => isInReach(spot, piece, CONFIG)),
    )
    if (!next) return left
    // Whoever stood anywhere still can, and gets back to the door.
    const after = { ...junk, [next.id]: "gone" as const }
    expect(reachedWith(after).length).toBeGreaterThanOrEqual(spots.length)
    junk = after
    left = left.filter((piece) => piece !== next)
  }
  return left
}

describe("digging through the cellar", () => {
  it("gets at every piece in the end, whichever goes first", () => {
    const orders = [
      all,
      all.toReversed(),
      ...Array.from(
        { length: 6 },
        (_, seed) => deal(all, all.length, seedRandom(seed)).dealt,
      ),
    ]
    for (const order of orders) expect(digUp(order)).toEqual([])
  })
})

describe("breaking up junk", () => {
  /** Beside the piece that is nearest to who comes in, with nothing else in reach. */
  const spots = reachedWith({})
  const byOne = (piece: Junk, junk: GameState["junk"] = {}) =>
    spots.find(
      (spot) =>
        interactionsOf(
          world,
          { ...digging({ ann: spot }), junk },
          { id: "ann", place: spot },
          CONFIG,
        ).hold?.id === piece.id,
    )
  const reached = all.filter((piece) => byOne(piece))
  const [piece] = reached
  const spot = byOne(piece)!
  const { workSteps } = CONFIG.cellar.junk[piece.kind]
  const HOLDS = { ...NO_INPUT, interactHeld: true }
  const PRESSES = { ...HOLDS, interactPressed: true }

  /** The same after so many steps in which these hold E, and each has pressed it at first. */
  const after = (
    start: GameState,
    steps: number,
    who: readonly string[] = ["ann"],
  ) => {
    let state = start
    for (let i = 0; i < steps; i += 1)
      state = tick(
        world,
        state,
        Object.fromEntries(who.map((id) => [id, i === 0 ? PRESSES : HOLDS])),
      )
    return state
  }

  it("takes as long as that kind does, and then it is gone for good", () => {
    const start = digging({ ann: spot })
    const begun = after(start, workSteps - 1)
    expect(begun.junk).toEqual({ [piece.id]: { work: workSteps - 1 } })
    const done = after(begun, 1)
    expect(done.junk).toEqual({ [piece.id]: "gone" })
    expect(tick(world, done, {}).junk).toBe(done.junk)
  })

  it("goes twice as fast with two", () => {
    const start = digging({ ann: spot, bob: spot })
    const both = after(start, workSteps / 2, ["ann", "bob"])
    expect(both.junk).toEqual({ [piece.id]: "gone" })
  })

  it("keeps the work that a piece has had, for as long as it is left", () => {
    const begun = after(digging({ ann: spot }), 10)
    let left = begun
    for (let i = 0; i < 40; i += 1) left = tick(world, left, {})
    expect(left.junk).toBe(begun.junk)
    expect(after(left, 5).junk).toEqual({ [piece.id]: { work: 15 } })
  })

  it("can begin right at the door, where a press still opens that", () => {
    expect(reached.length).toBeGreaterThan(1)
    const door = room.doors[0]
    for (const place of spots) {
      if (!isInReach(place, door, CONFIG)) continue
      const { tap } = interactionsOf(
        world,
        digging({ ann: place }),
        { id: "ann", place },
        CONFIG,
      )
      expect(tap).toMatchObject({ kind: "door", door: door.id })
    }
  })

  it("is no work for Lyle, nor for anybody who cleans", () => {
    const jobs = jobsIn(world, open, CELLAR, CONFIG)
    expect(jobs.map(({ id }) => id)).toEqual(all.map(({ id }) => id))
    expect(jobs.filter(isChore)).toEqual([])
  })
})

describe("wood and metal", () => {
  const withJunk = (junk: GameState["junk"], spent = NONE): GameState => ({
    ...open,
    junk,
    junkSpent: spent,
  })
  const NONE = { wood: 0, metal: 0, paid: 0 }
  const allGone = digging({}, all).junk

  it("are there for each piece that is gone, and not before", () => {
    expect(stockOf(world, withJunk({}), CONFIG)).toEqual({ wood: 0, metal: 0 })
    for (const { id, kind } of all) {
      const { wood, metal } = CONFIG.cellar.junk[kind]
      expect(wood + metal).toBeGreaterThan(0)
      const begun = withJunk({ [id]: { work: 1 } })
      expect(stockOf(world, begun, CONFIG)).toEqual({ wood: 0, metal: 0 })
      const gone = withJunk({ [id]: "gone" })
      expect(stockOf(world, gone, CONFIG)).toEqual({ wood, metal })
    }
  })

  it("are less by what has been spent of them", () => {
    const { wood, metal } = stockOf(world, withJunk(allGone), CONFIG)
    const spent = { wood: 5, metal: 1, paid: 2 }
    expect(stockOf(world, withJunk(allGone, spent), CONFIG)).toEqual({
      wood: wood - 5,
      metal: metal - 1,
    })
  })

  it("are never spent before there are any", () => {
    const { wood, metal } = stockOf(world, withJunk(allGone), CONFIG)
    const start = digging({ ann: entrance }, all)
    const isRight = (junkSpent: GameState["junkSpent"]) =>
      stateOf({ ...start, junkSpent }, world) !== null
    expect(isRight({ wood, metal, paid: 0 })).toBe(true)
    expect(isRight({ wood: wood + 1, metal, paid: 0 })).toBe(false)
    expect(isRight({ wood, metal: metal + 1, paid: 0 })).toBe(false)
    expect(isRight({ wood: -1, metal, paid: 0 })).toBe(false)
  })
})
