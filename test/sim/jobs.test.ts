import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import {
  NO_SCENERY,
  box,
  type Fixture,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { inRoom } from "../places"

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const hold = { ...NO_INPUT, interactHeld: true }

const fixture = (id: string, x: number, workSteps: number): Fixture => ({
  ...box(x, 20000, 2000, 2000),
  id,
  type: "bed",
  startsDone: false,
  workSteps,
})

/** The den is to the right of the hall, with a gap. */
const DEN_X = 100000

/** Jobs of 10 and 4 steps in the hall, and one of 10 in the den. */
const world: World = {
  rooms: Object.fromEntries(
    Object.entries({
      hall: {
        x: 0,
        fixtures: [fixture("cot", 20000, 10), fixture("crib", 24000, 4)],
      },
      den: { x: DEN_X, fixtures: [fixture("sofa", DEN_X + 20000, 10)] },
    }).map(([room, { x, fixtures }]): [string, RoomMap] => [
      room,
      {
        ...{
          x,
          y: 0,
          width: 90000,
          height: 60000,
          walls: [],
          furniture: [],
          floors: [],
          windows: [],
          lamps: [],
          scenery: NO_SCENERY,
          markers: {},
          doors: [],
          litter: [],
        },
        fixtures,
      },
    ]),
  ),
  playerStarts: [{ x: 5000, y: 5000 }],
  desk: { x: 5000, y: 5000 },
  seats: [],
  guestRooms: {},
}

const atCot: Place = inRoom("hall", { x: 21000, y: 24000 }, world)
const atCrib: Place = inRoom("hall", { x: 25000, y: 24000 }, world)
const atSofa: Place = inRoom("den", { x: 21000, y: 24000 }, world)
const nowhere: Place = inRoom("hall", { x: 60000, y: 24000 }, world)

const dirt: Mud = {
  ...inRoom("hall", { x: 59000, y: 24000 }, world),
  ...{ width: 2400, height: 1200 },
  id: "dirt",
  work: 0,
}

const gameOf = (
  inWorld: World,
  places: Record<string, Place>,
  mud: Mud[] = [],
): GameState => ({
  ...createGame(inWorld, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  // With them gone, it would come soon, and nobody could walk or tap.
  report: null,
  mud,
})

/** The state after each player presses E, and then holds it, for some steps. */
const holdFor = (
  inWorld: World,
  start: GameState,
  steps: number,
  ids: string[],
) => {
  const all = (input: PlayerInput): Inputs =>
    Object.fromEntries(ids.map((id) => [id, input]))
  let state = start
  for (let i = 0; i < steps; i += 1) {
    state = frozenTick(inWorld, state, all(i === 0 ? press : hold))
  }
  return state
}

/** The work each job has had, or "done". Cleaned mud isn't listed. */
const workIn = ({ fixtures, mud }: GameState) =>
  Object.fromEntries([
    ...Object.entries(fixtures).map(([id, { done, work }]) => {
      if (done) expect(work).toBe(0)
      return [id, done ? "done" : work]
    }),
    ...mud.map(({ id, work }) => [id, work]),
  ])

describe("holding E at a job", () => {
  it("does a step of work from the step E goes down, until it's done", () => {
    const start = gameOf(world, { ann: atCot, bob: atSofa })
    const work = (steps: number) =>
      workIn(holdFor(world, start, steps, ["ann"]))
    expect(work(1)).toEqual({ cot: 1, crib: 0, sofa: 0 })
    expect(work(9)).toEqual({ cot: 9, crib: 0, sofa: 0 })
    expect(work(10)).toEqual({ cot: "done", crib: 0, sofa: 0 })
  })

  it("goes on to the next job in reach, without pressing again", () => {
    const between = { ...atCot, x: 22900 }
    const start = gameOf(world, { ann: between })
    const work = (steps: number) =>
      workIn(holdFor(world, start, steps, ["ann"]))
    expect(work(11)).toEqual({ cot: "done", crib: 1, sofa: 0 })
    expect(work(20)).toEqual({ cot: "done", crib: "done", sofa: 0 })
  })

  it("removes mud once it is clean, and only that mud", () => {
    const other = { ...dirt, id: "other", x: DEN_X + dirt.x }
    const start = gameOf(world, { ann: nowhere }, [dirt, other])
    const almost = CONFIG.mudWorkSteps - 1
    expect(holdFor(world, start, almost, ["ann"]).mud).toEqual([
      { ...dirt, work: almost },
      other,
    ])
    expect(holdFor(world, start, almost + 1, ["ann"]).mud).toEqual([other])
  })

  it("cleans a trail of mud in passing, with E down and no stop", () => {
    // As a guest leaves it, one in the hall and one in the den
    const trailFrom = (x: number) =>
      Array.from({ length: 6 }, (_, i): Mud => ({
        ...{ ...dirt, ...CONFIG.mudPatch, id: `${x}-${i}` },
        ...{ x: x + i * CONFIG.mudEvery, y: dirt.y },
      }))
    const [inHall, inDen] = [30000, DEN_X + 30000].map(trailFrom)
    // They set off and end out of reach of it.
    const ahead = CONFIG.reach + CONFIG.playerSpeed
    const before = (trail: Mud[]) => ({ ...nowhere, x: trail[0].x - ahead })
    const isPast = ({ players }: GameState) =>
      players[0].place.x > inHall.at(-1)!.x + CONFIG.mudPatch.width + ahead
    const walkAlong = (places: Record<string, Place>) => {
      let state = gameOf(world, places, [...inHall, ...inDen])
      for (let input = press; !isPast(state); input = hold) {
        const walking = { ...input, moveX: 1 as const }
        state = frozenTick(world, state, { ann: walking, bob: walking })
      }
      return state.mud
    }
    expect(walkAlong({ ann: before(inHall) })).toEqual(inDen)
    const both = { ann: before(inHall), bob: before(inDen) }
    expect(walkAlong(both)).toEqual([])
  })

  it("never has mud in the way of walking", () => {
    const start = gameOf(world, { ann: { ...nowhere, x: 57000 } }, [dirt])
    let state = start
    for (let i = 0; i < 10; i += 1) {
      state = frozenTick(world, state, { ann: { ...NO_INPUT, moveX: 1 } })
    }
    expect(state.players[0].place).toEqual({ ...nowhere, x: 63000 })
  })

  it("starts on a job walked up to with E already down", () => {
    const start = gameOf(world, {
      ann: inRoom("hall", { x: 14000, y: 21000 }, world),
    })
    let state = frozenTick(world, start, { ann: { ...press, moveX: 1 } })
    for (let i = 0; i < 4; i += 1) {
      expect(workIn(state)).toMatchObject({ cot: 0 })
      state = frozenTick(world, state, { ann: { ...hold, moveX: 1 } })
    }
    // Reach starts at 16800, and five steps of 600 reach 17000.
    expect(workIn(state)).toMatchObject({ cot: 1 })
  })

  it("needs the press to have been seen, and E to still be down", () => {
    const start = gameOf(world, { ann: atCot, bob: atSofa })
    const tap = { ...NO_INPUT, interactPressed: true }
    const next = frozenTick(world, start, { ann: hold, bob: tap })
    expect(next).toEqual({ ...start, step: 1 })
    expect(next.players).toBe(start.players)
    expect(next.fixtures).toBe(start.fixtures)
    expect(next.mud).toBe(start.mud)
  })
})

describe("two players", () => {
  it("finish one job twice as fast, and never past its total", () => {
    const start = gameOf(world, { ann: atCrib, bob: atCrib })
    expect(workIn(holdFor(world, start, 1, ["ann", "bob"]))).toMatchObject({
      crib: 2,
    })
    const started = { ...start.fixtures, crib: { done: false, work: 3 } }
    expect(
      workIn(
        holdFor(world, { ...start, fixtures: started }, 1, ["ann", "bob"]),
      ),
    ).toEqual({ cot: 0, crib: "done", sofa: 0 })
  })

  it("both finish jobs in different rooms on the same step", () => {
    const start = gameOf(world, { ann: atCot, bob: atSofa })
    const work = (steps: number) =>
      workIn(holdFor(world, start, steps, ["ann", "bob"]))
    expect(work(9)).toEqual({ cot: 9, crib: 0, sofa: 9 })
    expect(work(10)).toEqual({ cot: "done", crib: 0, sofa: "done" })
  })

  it("clean the same mud together", () => {
    const start = gameOf(world, { ann: nowhere, bob: nowhere }, [dirt])
    const mudAfter = (steps: number) =>
      workIn(holdFor(world, start, steps, ["ann", "bob"])).dirt
    const steps = Math.ceil(CONFIG.mudWorkSteps / 2)
    expect(mudAfter(steps - 1)).toBe(2 * (steps - 1))
    expect(mudAfter(steps)).toBeUndefined()

    // Together they would go one step past its total.
    const nearlyDone = {
      ...start,
      mud: [{ ...dirt, work: CONFIG.mudWorkSteps - 1 }],
    }
    expect(holdFor(world, nearlyDone, 1, ["ann", "bob"]).mud).toEqual([])
  })

  it("get the same result in either order", () => {
    const ann = { id: "ann", place: atCot }
    const bob = { id: "bob", place: { ...atCot, x: 22900 } }
    const start = gameOf(world, {})
    const run = (players: GameState["players"]) =>
      holdFor(world, { ...start, players }, 11, ["ann", "bob"])
    const [one, other] = [run([ann, bob]), run([bob, ann])]
    expect(workIn(one)).toEqual({ cot: "done", crib: "done", sofa: 0 })
    expect(other).toEqual({ ...one, players: one.players.toReversed() })
  })
})

/** The same state, with this much work already done on some fixtures. */
const withWork = (state: GameState, work: Record<string, number>) => ({
  ...state,
  fixtures: {
    ...state.fixtures,
    ...Object.fromEntries(
      Object.entries(work).map(([id, steps]) => [
        id,
        { done: false, work: steps },
      ]),
    ),
  },
})

describe("a job nobody is working on", () => {
  const start = withWork(
    gameOf(world, { ann: atCot, bob: atSofa }, [{ ...dirt, work: 2 }]),
    { cot: 5, sofa: 1 },
  )

  it("loses a step of work each step, down to none, in every room", () => {
    const one = frozenTick(world, start)
    expect(workIn(one)).toEqual({ cot: 4, crib: 0, sofa: 0, dirt: 1 })
    let state = one
    for (let i = 0; i < 4; i += 1) state = frozenTick(world, state)
    expect(workIn(state)).toEqual({ cot: 0, crib: 0, sofa: 0, dirt: 0 })
    const after = frozenTick(world, state)
    expect(after.fixtures).toBe(state.fixtures)
    expect(after.mud).toBe(state.mud)
  })

  it("loses it while others are worked on, and keeps it when taken over", () => {
    const next = frozenTick(world, start, { bob: press })
    expect(workIn(next)).toEqual({ cot: 4, crib: 0, sofa: 2, dirt: 1 })
    expect(next.fixtures.crib).toBe(start.fixtures.crib)
    const taken = frozenTick(world, next, { ann: press, bob: hold })
    expect(workIn(taken)).toEqual({ cot: 5, crib: 0, sofa: 3, dirt: 0 })
  })

  it("loses nothing when one lets go and the other carries on", () => {
    const both = withWork(gameOf(world, { ann: atCot, bob: atCot }), { cot: 2 })
    const together = frozenTick(world, both, { ann: press, bob: press })
    expect(workIn(together).cot).toBe(4)
    const alone = frozenTick(world, together, { bob: hold })
    expect(workIn(alone).cot).toBe(5)
    expect(workIn(frozenTick(world, alone)).cot).toBe(4)
  })

  it("loses it slowly when whoever was working walks away", () => {
    const away = { ...hold, moveY: 1 } as const
    const atReach = { ...atCot, y: 25200 }
    const working = withWork(gameOf(world, { ann: atReach }), { cot: 5 })
    const next = frozenTick(world, working, { ann: { ...press, moveY: 1 } })
    expect(workIn(next).cot).toBe(4)
    expect(workIn(frozenTick(world, next, { ann: away })).cot).toBe(3)
  })

  it("stays done once it is, and can need doing again", () => {
    const made = holdFor(world, gameOf(world, { ann: atCot }), 10, ["ann"])
    const later = frozenTick(world, made)
    expect(later.fixtures).toBe(made.fixtures)
    const unmade = withWork(later, { cot: 0 })
    expect(workIn(holdFor(world, unmade, 10, ["ann"])).cot).toBe("done")
  })

  it("carries on the same from a copy sent as JSON", () => {
    const halfway = holdFor(world, start, 3, ["ann", "bob"])
    const copy = JSON.parse(JSON.stringify(halfway)) as GameState
    const inputs = { ann: hold }
    const next = frozenTick(world, copy, inputs)
    expect(next).toStrictEqual(frozenTick(world, halfway, inputs))
    expect(workIn(next)).toEqual({ cot: 9, crib: 0, sofa: 3, dirt: 0 })
  })
})

describe("the jobs of the inn", () => {
  // A second is 20 steps.
  it.each<[string, Place, number, number]>([
    ["bed-3", inRoom("room-3", { x: 44800, y: 30400 }), 1, 80],
    ["bed-3", inRoom("room-3", { x: 44800, y: 30400 }), 2, 40],
    ["bed-1", inRoom("room-1", { x: 44500, y: 30400 }), 1, 80],
    ["bed-1", inRoom("room-1", { x: 44500, y: 30400 }), 2, 40],
  ])("%s from %o, by %i, takes %i steps", (id, place, people, steps) => {
    const ids = ["ann", "bob"].slice(0, people)
    const game = gameOf(
      innWorld,
      Object.fromEntries(ids.map((each) => [each, place])),
    )
    const start = {
      ...game,
      fixtures: { ...game.fixtures, [id]: { done: false, work: 0 } },
    }
    const after = (count: number) =>
      holdFor(innWorld, start, count, ids).fixtures[id].done
    expect(after(steps - 1)).toBe(false)
    expect(after(steps)).toBe(true)
  })

  it("fill the empty coffee machine while E is held, and it stays full", () => {
    const { lobby } = innWorld.rooms
    const machine = lobby.fixtures.find(({ type }) => type === "coffee")!
    const place = {
      x: machine.x + machine.width / 2 - 1,
      y: machine.y + machine.height + CONFIG.playerHalfSize + 1,
    }
    const start = gameOf(innWorld, { ann: place })
    const after = (state: GameState, count: number) =>
      holdFor(innWorld, state, count, ["ann"])
    expect(start.fixtures[machine.id].done).toBe(false)
    const almost = after(start, machine.workSteps - 1)
    expect(almost.fixtures[machine.id].done).toBe(false)
    const full = after(start, machine.workSteps)
    expect(full.fixtures[machine.id]).toEqual({ done: true, work: 0 })
    expect(after(full, 5).fixtures[machine.id]).toEqual({ done: true, work: 0 })
  })
})
