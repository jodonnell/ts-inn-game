import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { strayOf } from "@/src/sim/sleepwalking"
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
    expect(stateOf(end, world)).toBe(end)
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

describe.each([
  { goes: "down", from: entrance, moveX: 1, isThere: isDown },
  { goes: "up", from: footOfStairs, moveX: -1, isThere: isUp },
] as const)("on the way $goes to the cellar", ({ from, moveX, isThere }) => {
  /** With all junk gone, Ann walks there, a little ahead of who comes along. */
  const led = (
    change: Partial<GameState>,
    placeIn: (state: GameState) => Place | undefined,
  ) =>
    until(
      inn([from], { junk: DUG, ...change }),
      (state) => {
        const [{ place }] = state.players
        const behind = distance(place, placeIn(state)!)
        const { x, width } = descent!.landing
        const goesOn = behind < 2 * TILE && place.x > x + TILE / 2 && width > 0
        return { ann: goesOn ? goes(moveX) : NO_INPUT }
      },
      (state) => isThere(placeIn(state)!),
    )
  const since = noon.step

  it("Bob follows", () => {
    const strayBob: Bob = {
      ...{ look: 1, wife: "jane", place: from, does: "follows", by: "ann" },
      ...{ since, tried: [] },
    }
    const end = led({ strayBob }, (state) => state.strayBob?.place)
    expect(end.strayBob).toMatchObject({ does: "follows", by: "ann" })
  })

  it("who walks in their sleep follows", () => {
    const { alarm: _, ...sleeper } = staying()
    void _
    const doing = { sleepwalks: "about", steps: 0 } as const
    const guests = [{ ...sleeper, place: from, doing }]
    const { step } = emptyInn(opensOn, 2 * HOUR)
    const end = led({ guests, step }, (state) => strayOf(state)?.place)
    expect(roomAt(world, strayOf(end)!.place)).toBe(CELLAR)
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
