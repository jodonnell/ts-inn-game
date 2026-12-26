import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { Bob, GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import {
  distance,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
} from "@/src/sim/world"
import { footOfStairs } from "./downCellar"
import { DUG } from "./dug"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"
import { staying, SUITCASE } from "./withLuggage"

/* What goes on upon the stairs down to the cellar, with all of its junk there. */

const CELLAR = world.cellar!
const TILE = CONFIG.unitsPerTile
const { opensOn } = CONFIG.cellar
const { markers, descent, junk } = world.rooms[CELLAR]
const { landing, steps } = descent!
const { entrance } = markers
const halfway: Place = { x: middleOf(steps).x, y: entrance.y }

const noon = emptyInn(opensOn, 12 * HOUR)
const inn = (
  places: readonly Place[],
  change: Partial<GameState> = {},
): GameState => ({
  ...noon,
  players: places.map((place, i) => ({ id: ["ann", "bob"][i], place })),
  ...change,
})
const goes = (moveX: 1 | -1): PlayerInput => ({ ...NO_INPUT, moveX })
const MOST = 200
/** The state after these go on until it is so. */
const until = (
  start: GameState,
  inputs: (state: GameState) => Inputs,
  isDone: (state: GameState) => boolean,
) => {
  let state = start
  for (let i = 0; !isDone(state); i += 1) {
    if (i > MOST) throw new Error("It never comes to that")
    state = tick(world, state, inputs(state))
  }
  return state
}
const isDown = ({ x }: Place) => x > steps.x + steps.width
const isUp = ({ x }: Place) => x < steps.x

describe("the stairs to the cellar", () => {
  it("are clear of junk, and so is where they end", () => {
    const end = {
      ...steps,
      width: steps.width + 2 * CONFIG.playerHalfSize + TILE / 4,
    }
    for (const piece of junk!)
      for (const area of [landing, end])
        expect(isOverlapping(piece, area), piece.id).toBe(false)
  })

  it("let two pass each other, with a suitcase and with the cart", () => {
    const start = inn([entrance, footOfStairs], {
      guests: [staying()],
      luggage: { [SUITCASE]: { kind: "carried", by: "bob" } },
      cart: { kind: "carried", by: "ann", ahead: { x: 1, y: 0 } },
    })
    const end = until(
      start,
      () => ({ ann: goes(1), bob: goes(-1) }),
      ({ players: [ann, bob] }) => isDown(ann.place) && isUp(bob.place),
    )
    expect(end.cart).toMatchObject({ kind: "carried", by: "ann" })
    expect(end.luggage).toEqual(start.luggage)
  })

  it("keep what is put down on them in reach, and in nobody's way", () => {
    const start = inn([halfway, entrance], {
      guests: [staying()],
      luggage: { [SUITCASE]: { kind: "carried", by: "ann" } },
    })
    const press = { ...NO_INPUT, interactPressed: true }
    const put = tick(world, start, { ann: press })
    expect(put.luggage[SUITCASE].kind).toBe("floor")
    const past = until(
      put,
      () => ({ bob: goes(1) }),
      ({ players: [, bob] }) => isDown(bob.place),
    )
    const taken = tick(world, past, {
      ann: { ...NO_INPUT, interactPressed: true },
    })
    expect(taken.luggage[SUITCASE]).toEqual({ kind: "carried", by: "ann" })
  })

  it("have who is on them at midnight sleep there, and go on in the morning", () => {
    const { falls } = CONFIG.bedtime
    let state: GameState = {
      ...emptyInn(opensOn, falls.at - 1),
      players: [{ id: "ann", place: halfway }],
    }
    while (minutesOf(state) < opensOn * DAY + falls.at + 1)
      state = tick(world, state, {})
    const [{ inBed, place }] = state.players
    expect(inBed).toBe(opensOn)
    expect(place).toEqual(halfway)
    expect(stateOf(state, world)).toBe(state)
    expect(isStuckIn(world, state.doors, place, CONFIG, state.junk)).toBe(false)
  })

  it("have a friend who drops out there come back there", () => {
    const start = inn([entrance, halfway])
    const gone = tick(world, start, { bob: { ...NO_INPUT, away: "forGood" } })
    expect(gone.players[1]).toMatchObject({ away: true, place: halfway })
    const back = until(
      gone,
      () => ({ bob: goes(-1) }),
      ({ players: [, bob] }) => isUp(bob.place),
    )
    expect(back.players[1].away).toBeUndefined()
  })
})

const [door] = world.rooms[CELLAR].doors
/** In the closet, right before the door. */
const inCloset: Place = { x: entrance.x, y: door.y - 3 * TILE }
const WAY = [inCloset, entrance, footOfStairs] as const
const side = (by: number) =>
  Math.abs(by) < CONFIG.playerSpeed ? 0 : (Math.sign(by) as -1 | 0 | 1)

describe.each([
  { goes: "down", way: WAY, to: CELLAR },
  { goes: "up", way: WAY.toReversed(), to: "supply-closet" },
])("on the way $goes, between the closet and the cellar", ({ way, to }) => {
  /** Ann walks it, by the open door, and waits for who comes along while they are behind. */
  const led = (
    change: Partial<GameState>,
    placeIn: (state: GameState) => Place | undefined,
  ) => {
    let next = 1
    return until(
      inn([way[0]], {
        ...{ doors: { ...noon.doors, [door.id]: true }, junk: DUG },
        ...change,
      }),
      (state) => {
        const [{ place }] = state.players
        const by = () => ({
          moveX: side(way[next].x - place.x),
          moveY: side(way[next].y - place.y),
        })
        if (next < way.length - 1 && !by().moveX && !by().moveY) next += 1
        const isNear = distance(place, placeIn(state)!) < 2 * TILE
        return { ann: { ...NO_INPUT, ...(isNear && by()) } }
      },
      (state) => {
        const [{ place }] = state.players
        const along = placeIn(state)!
        const end = way.at(-1)!
        return (
          roomAt(world, along) === to &&
          distance(place, end) < TILE &&
          distance(along, end) < 2 * TILE
        )
      },
    )
  }
  const [from] = way
  const since = noon.step

  it("Bob follows", () => {
    const strayBob: Bob = {
      ...{ look: 1, wife: "jane", place: from, does: "follows", by: "ann" },
      ...{ since, tried: [] },
    }
    const end = led({ strayBob }, (state) => state.strayBob?.place)
    expect(end.strayBob).toMatchObject({ does: "follows", by: "ann" })
  })

  it("the spare bed is pulled along", () => {
    const guest = staying()
    const brokenBed = {
      ...{ guest: guest.id, room: guest.room!, since },
      ...{ spare: from, heldBy: ["ann"] },
    }
    const end = led(
      { guests: [guest], brokenBed },
      (state) => state.brokenBed?.spare,
    )
    expect(end.brokenBed!.heldBy).toEqual(["ann"])
  })
})
