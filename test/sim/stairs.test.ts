import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { shutDoorsBetween } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { lengthOfWay, walkToGoal } from "@/src/sim/strolling"
import { tick } from "@/src/sim/tick"
import { walk } from "@/src/sim/walking"
import {
  distance,
  findRoom,
  middleOf,
  type Place,
  type World,
} from "@/src/sim/world"
import { middleOfFloor, stairsInn as world } from "./stairsInn"

const { players, doors, ...game } = createGame(world, {
  seed: 1,
  players: ["ann"],
})
const [ann] = players

const LEFT: PlayerInput = { ...NO_INPUT, moveX: -1 }
const RIGHT: PlayerInput = { ...NO_INPUT, moveX: 1 }

/** The staircase out of a room, up or down. */
const stairsOf = (room: string, leads: "up" | "down") =>
  world.rooms[room].stairs!.find((each) => each.leads === leads)!

/** At the foot of a flight, and at the head of it, in the middle of its width. */
const footOf = (room: string): Place => {
  const { steps } = stairsOf(room, "up")
  return { x: steps.x + steps.width, y: middleOf(steps).y }
}
const headOf = (room: string): Place => {
  const { steps } = stairsOf(room, "down")
  return { x: steps.x, y: middleOf(steps).y }
}

/** Every place somebody is at who keeps walking one way. */
const walked = (inn: World, from: Place, input: PlayerInput, steps: number) => {
  const way: Player[] = [{ ...ann, place: from }]
  for (let i = 0; i < steps; i += 1)
    way.push(walk(inn, doors, way.at(-1)!, input, CONFIG))
  return way.map(({ place }) => place)
}
const roomsOn = (way: readonly Place[]) => [
  ...new Set(way.map((place) => findRoom(world, place))),
]

describe("a player on the stairs", () => {
  const along = Math.ceil(
    stairsOf("cellar", "up").steps.width / CONFIG.playerSpeed,
  )

  it("walks up them to the room above, and out at the head of them", () => {
    const way = walked(world, footOf("cellar"), LEFT, along)
    expect(roomsOn(way)).toEqual(["cellar", "landing"])
    expect(way.at(-1)!.y).toBe(headOf("landing").y)
    expect(way.at(-1)!.x).toBeLessThanOrEqual(headOf("landing").x)
  })

  it("walks down them to the room below", () => {
    const way = walked(world, headOf("landing"), RIGHT, along)
    expect(roomsOn(way)).toEqual(["landing", "cellar"])
    expect(way.at(-1)!.x).toBeGreaterThanOrEqual(footOf("cellar").x)
  })

  it("turns round on them anywhere, and is back where they were", () => {
    for (let steps = 1; steps < along; steps += 1) {
      const up = walked(world, footOf("cellar"), LEFT, steps).at(-1)!
      expect(walked(world, up, RIGHT, steps).at(-1)).toEqual(footOf("cellar"))
    }
  })

  it("stays on them: they have no way off at their sides, nor any in under them", () => {
    const { steps } = stairsOf("cellar", "up")
    const beside = {
      x: steps.x + steps.width / 4,
      y: steps.y - 2 * CONFIG.reach,
    }
    const way = walked(world, beside, { ...NO_INPUT, moveY: 1 }, 40)
    expect(way.at(-1)!.y).toBeLessThan(steps.y)
  })
})

describe("a player with something heavy", () => {
  const state = createGame(world, { seed: 1, players: ["ann"] })
  const held = { kind: "carried", by: "ann" } as const
  /** How far they get along the stairs in a step. */
  const pace = (
    change: Partial<GameState>,
    from: Place,
    input: PlayerInput,
  ) => {
    const players = [{ ...ann, place: from }]
    const next = tick(world, { ...state, ...change, players }, { ann: input })
    return Math.abs(next.players[0].place.x - from.x)
  }
  /** On the lower half of a flight, clear of its middle */
  const { steps } = stairsOf("cellar", "up")
  const onIt = { ...footOf("cellar"), x: steps.x + 0.75 * steps.width }

  it.each<[string, Partial<GameState>]>([
    ["a suitcase", { luggage: { "suitcase-1-guest-1": held } }],
    ["the cart", { cart: { ...held, ahead: { x: -1, y: 0 } } }],
  ])("is slower up the stairs with %s, and only up", (_, change) => {
    const level = pace(change, middleOfFloor("cellar"), LEFT)
    expect(pace(change, onIt, LEFT)).toBeLessThan(level)
    expect(pace(change, onIt, LEFT)).toBeGreaterThan(0)
    expect(pace(change, onIt, RIGHT)).toBe(level)
    expect(pace({}, onIt, LEFT)).toBe(CONFIG.playerSpeed)
  })
})

describe("somebody who goes by themselves", () => {
  const around = { ...game, players: [], guests: [], doors }
  const wayTo = (from: Place, goal: Place) => {
    const way = [from]
    while (distance(way.at(-1)!, goal) > 0) {
      expect(way.length).toBeLessThan(1000)
      const { place } = walkToGoal(
        world,
        around,
        { place: way.at(-1)!, through: undefined },
        goal,
        CONFIG,
      )
      way.push(place)
    }
    return way
  }

  it.each([
    ["cellar", "attic"],
    ["attic", "cellar"],
  ])("finds the way from the %s to the %s by two flights", (from, to) => {
    const way = wayTo(middleOfFloor(from), middleOfFloor(to))
    expect(roomsOn(way)).toEqual([from, "landing", to])
  })

  it("has as far to go as it is to the stairs, along them and from there", () => {
    const [from, to] = [middleOfFloor("cellar"), middleOfFloor("landing")]
    const far = lengthOfWay(
      world,
      { place: from, through: undefined },
      to,
      CONFIG,
    )
    const { steps } = stairsOf("cellar", "up")
    expect(far).toBeGreaterThan(steps.width)
    expect(far).toBeLessThan(6 * steps.width)
  })

  it("has no door on the way", () => {
    expect(shutDoorsBetween(world, doors, "cellar", "attic")).toBe(0)
  })
})
