import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import {
  foamSpotsOf,
  isInFoam,
  patchesOf,
  SOAPY_WASHER,
  startFoam,
} from "@/src/sim/foam"
import { IN_FOAM } from "@/src/sim/foamMinded"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isRunning } from "@/src/sim/laundry"
import { stayOf } from "@/src/sim/stays"
import { awakeSince, outOfBed } from "./tired"
import { jobsIn, workOn } from "@/src/sim/jobs"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import {
  distance,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type Rect,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, NOBODY_COMES } from "./saturday"
import { HOLD, PRESS } from "./states"

const { foam: rules } = CONFIG
const spots = foamSpotsOf(world)
const CLOSET = spots[0].room
const washer = world.rooms[CLOSET].furniture.find(
  ({ kind }) => kind === "washer",
)!
const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
/** Far from all of it, */
const AWAY = middleOf(world.rooms["manager-room"].floors[0])
/** before the washer, */
const AT_WASHER: Place = {
  x: washer.x + washer.width / 2,
  y: washer.y + washer.height + CONFIG.playerHalfSize + 1,
}
const quiet: GameState = at(
  {
    ...{ ...game, ...NOBODY_COMES, guests: [], mud: [] },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    // Drawn already
    troubles: { random: 0, day: 2 },
    players: ["ann", "bob"].map((id) => ({ id, place: AWAY })),
  },
  2 * DAY + 12 * HOUR,
)
const foaming = startFoam(world, quiet)
const withAnn = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === "ann" ? { ...each, place } : each,
  ),
})
const goOn = (from: GameState, steps: number) => {
  let state = from
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state)
  return state
}
const allPutAway = ({ litter }: GameState): GameState["litter"] =>
  Object.fromEntries(Object.keys(litter).map((id) => [id, { kind: "putAway" }]))
const idsIn = ({ foam }: GameState) => Object.keys(foam?.spots ?? {})
/** Holds E until something is so. */
const holds = (from: GameState, isSo: (state: GameState) => boolean) => {
  let state = frozenTick(world, from, { ann: PRESS })
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 400) throw new Error("It never came to that")
    state = frozenTick(world, state, { ann: HOLD })
  }
  return state
}

describe("the foam", () => {
  it("creeps out from the washer, and under the door along the hallway", () => {
    const soon = goOn(foaming, rules.grows.running)
    expect(idsIn(soon)).toEqual([spots[0].id])
    const later = goOn(foaming, rules.grows.running * 20)
    expect(idsIn(later)).toHaveLength(20)
    const rooms = idsIn(later).map((id) => spots.find((s) => s.id === id)!.room)
    expect(new Set(rooms)).toEqual(new Set([CLOSET, "hallway"]))
  })

  it("begins right at the washer", () => {
    expect(isOverlapping(spots[0], washer)).toBe(true)
  })

  it("can be mopped up by one player alone, before it goes by itself", () => {
    const most = goOn(foaming, rules.grows.running * (rules.most + 1))
    let state = holds(
      withAnn(most, AT_WASHER),
      ({ foam }) => foam?.stopped !== undefined,
    )
    const { stopped } = state.foam!
    while (state.foam) {
      const { place } = state.players[0]
      const farTo = (spot: Rect) => distance(middleOf(spot), place)
      const [next] = patchesOf(world, state).toSorted(
        (one, other) => farTo(one) - farTo(other),
      )
      // As long as it takes to walk there
      state = goOn(state, Math.ceil(farTo(next) / CONFIG.playerSpeed))
      state = holds(
        withAnn(state, middleOf(next)),
        ({ foam }) => !foam || !Object.hasOwn(foam.spots, next.id),
      )
    }
    // With time to spare, or it would hardly be worth it
    expect(state.step - stopped!).toBeLessThan(0.75 * rules.thinsAfter)
  })

  it("hides the floor where it is, and only there", () => {
    const soon = goOn(foaming, rules.grows.running)
    expect(isInFoam(world, soon, middleOf(spots[0]))).toBe(true)
    expect(isInFoam(world, soon, middleOf(spots.at(-1)!))).toBe(false)
    expect(isInFoam(world, quiet, middleOf(spots[0]))).toBe(false)
  })

  it("comes no more once the washer is stopped, but spreads more slowly", () => {
    const full = goOn(foaming, rules.grows.running * 12)
    const stopped = holds(
      withAnn(full, AT_WASHER),
      ({ foam }) => foam?.stopped !== undefined,
    )
    const count = idsIn(stopped).length
    const later = goOn(withAnn(stopped, AWAY), rules.grows.running * 6)
    const more = idsIn(later).length - count
    expect(more).toBeGreaterThan(0)
    expect(more).toBeLessThan(6)
  })

  it("is mopped up a patch at a time, and gone once all of it is", () => {
    const foam = {
      ...{ since: quiet.step, stopped: quiet.step },
      spots: { [spots.at(-1)!.id]: 0 },
    }
    const last = withAnn({ ...quiet, foam }, middleOf(spots.at(-1)!))
    expect(holds(last, (state) => state.foam === null).foam).toBeNull()
  })

  it("goes by itself in the end, if nobody does anything", () => {
    const { lasts, thinsAfter, most, thins } = rules
    const longest = lasts + thinsAfter + (most + 1) * thins
    expect(goOn(foaming, longest).foam).toBeNull()
    const many = goOn(foaming, lasts)
    expect(idsIn(many).length).toBeLessThanOrEqual(most)
  })

  it("is kept by a save, and only as it can be", () => {
    const full = goOn(foaming, rules.grows.running * 3)
    expect(readSave(writeSave(full), { world })).toMatchObject({
      ...{ ok: true, state: { foam: full.foam } },
    })
    expect(readSave(writeSave(quiet), { world })).toMatchObject({
      ...{ ok: true, state: { foam: null } },
    })
    const foam = full.foam!
    for (const wrong of [
      { ...foam, since: full.step + 1 },
      { ...foam, stopped: foam.since - 1 },
      { ...foam, spots: { "foam-street-0-0": 0 } },
      { ...foam, spots: { [spots[0].id]: rules.mopSteps } },
      { ...foam, work: rules.stopSteps },
    ])
      expect(stateOf({ ...full, foam: wrong }, world)).toBeNull()
  })

  it("is seen to be worked on", () => {
    const soon = withAnn(goOn(foaming, rules.grows.running), AT_WASHER)
    const next = frozenTick(world, soon, { ann: PRESS })
    expect(workOn(next, SOAPY_WASHER)).toBe(1)
    const [id] = idsIn(soon)
    const mopped = { ...soon, foam: { ...soon.foam!, spots: { [id]: 7 } } }
    expect(workOn(mopped, id)).toBe(7)
  })

  it("is only in rooms where one can walk", () => {
    for (const spot of spots)
      expect(roomAt(world, middleOf(spot))).toBe(spot.room)
  })
})

describe("the foam of later days", () => {
  /** What is drawn on each of so many days, of one game. */
  const drawnOn = (seed: number) => {
    let state = createGame(world, { seed, players: ["ann"] })
    return Array.from({ length: 60 }, (_, i) => {
      const day = CONFIG.troubles.fromDay + i
      const morning = at(state, day * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
  }

  it("comes on some of them, by day, with nothing else going wrong", () => {
    const { percent, comes } = CONFIG.troubles.foam
    const days = [1, 2, 3, 4, 5, 6].flatMap(drawnOn)
    const foamy = days.filter(({ foamAt }) => foamAt !== undefined)
    const share = (100 * foamy.length) / days.length
    expect(share).toBeGreaterThan(percent * 0.6)
    expect(share).toBeLessThan(percent * 1.4)
    for (const { day, foamAt, rain, mouseAt } of foamy) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(foamAt! - day * DAY).toBeGreaterThanOrEqual(comes.from)
      expect(foamAt! - day * DAY).toBeLessThan(comes.to)
    }
  })

  it("begins at its time, once, and is kept by a save", () => {
    const foamAt = 2 * DAY + 12 * HOUR + 2
    const due = { ...quiet, troubles: { ...quiet.troubles, foamAt } }
    expect(readSave(writeSave(due), { world })).toMatchObject({
      ...{ ok: true, state: { troubles: due.troubles } },
    })
    const wrong = { ...due.troubles, foamAt: 3 * DAY + 12 * HOUR }
    expect(stateOf({ ...due, troubles: wrong }, world)).toBeNull()
    expect(frozenTick(world, due).foam).toBeNull()
    const begun = goOn(due, stepsIn(3, CONFIG))
    expect(begun.foam).toMatchObject({ spots: {} })
    const over = goOn({ ...begun, foam: null }, stepsIn(3, CONFIG))
    expect(over.foam).toBeNull()
  })
})

describe("what is under the foam", () => {
  const [first] = spots
  const inIt = middleOf(first)
  const foamy: GameState = {
    ...quiet,
    foam: { since: quiet.step, stopped: quiet.step, spots: { [first.id]: 0 } },
  }
  const [thing] = Object.keys(quiet.litter)
  const tapOf = (state: GameState) =>
    interactionsOf(world, state, state.players[0], CONFIG).tap

  it("can't be picked up until it is mopped", () => {
    const litter = {
      ...allPutAway(quiet),
      [thing]: { kind: "floor", ...inIt } as const,
    }
    const picksUp = { kind: "pickUp", id: thing }
    expect(tapOf(withAnn({ ...quiet, litter }, inIt))).toEqual(picksUp)
    expect(tapOf(withAnn({ ...foamy, litter }, inIt))).not.toEqual(picksUp)
  })

  it("is mud that is mopped only after it", () => {
    const patch = { ...first, ...CONFIG.mudPatch, ...inIt, id: "mud", work: 0 }
    const { id, x, y, width, height, work } = patch
    const mud = [{ id, x, y, width, height, work }]
    const jobs = (state: GameState) =>
      jobsIn(world, { ...state, mud }, CLOSET, CONFIG).map(({ type }) => type)
    expect(jobs(quiet)).toContain("mud")
    expect(jobs(foamy)).toContain("foam")
    expect(jobs(foamy)).not.toContain("mud")
  })

  it("is a floor that nobody can run on", () => {
    const runs = { ...NO_INPUT, moveX: 1, runs: true } as const
    const spot = spots.find(({ room }) => room === "hallway")!
    const place = middleOf(spot)
    const foam = { ...foamy.foam!, spots: { [spot.id]: 0 } }
    const farBy = (state: GameState) => {
      const start = withAnn(state, place)
      const [ann] = frozenTick(world, start, { ann: runs }).players
      return ann.place.x - place.x
    }
    expect(farBy(quiet)).toBeGreaterThan(CONFIG.playerSpeed)
    expect(farBy({ ...quiet, foam })).toBe(CONFIG.playerSpeed)
  })

  it("has the washer do no laundry until it is stopped", () => {
    expect(isRunning(quiet, "washer", CONFIG)).toBe(false)
    expect(isRunning(foaming, "washer", CONFIG)).toBe(true)
    expect(isRunning(foaming, "dryer", CONFIG)).toBe(false)
    expect(isRunning(foamy, "washer", CONFIG)).toBe(false)
  })
})

describe("a guest in the foam", () => {
  const spot = spots.find(({ room }) => room === "hallway")!
  const any = game.guests.find(({ room }) => room !== null)!
  const {
    doing: _,
    busyUntil: __,
    ...comes
  } = {
    ...{ ...outOfBed(any), ...awakeSince(2 * DAY + 11 * HOUR) },
    ...{ plan: "comeBack" as const, checksOut: 5, place: middleOf(spot) },
  }
  void [_, __]
  const seenIn = (spots: Record<string, number>) => {
    const foam = { since: quiet.step, stopped: quiet.step, spots }
    return frozenTick(world, { ...quiet, foam, guests: [comes] })
  }

  it("minds it once a stay, and says so", () => {
    const next = seenIn({ [spot.id]: 0 })
    const [guest] = next.guests
    expect(guest).toMatchObject({ inFoam: true, says: { since: next.step } })
    expect(IN_FOAM).toContain(guest.says!.line)
    expect(stayOf(guest)?.reasons).toContain("inFoam")
    const [later] = frozenTick(world, next).guests
    expect(later.says).toEqual(guest.says)
  })

  it("minds none that is elsewhere", () => {
    expect(seenIn({ [spots.at(-1)!.id]: 0 }).guests[0].inFoam).toBeUndefined()
  })
})
