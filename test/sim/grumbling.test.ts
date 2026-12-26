import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, timeOf, weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { GRUMBLES } from "@/src/sim/grumbling"
import { type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import { middleOf } from "@/src/sim/world"
import type { GameState, Maid } from "@/src/sim/state"
import { frozenTick } from "./frozen"
import { dayWith } from "./sallysDay"
import { lineSteps } from "@/src/sim/speech"
import { tick } from "@/src/sim/tick"
import { bodyOf } from "@/src/sim/standing"
import { DAY } from "./saturday"
import { PRESS } from "./states"

const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const press = (state: GameState) => step(state, { ann: PRESS })
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const saysOf = ({ maid }: GameState) => maid.here?.says

/** The same with Ann right by her. */
const beside = (state: GameState): GameState => ({
  ...state,
  players: [{ id: "ann", place: state.maid.here!.place }],
})

const day = dayWith(["room-1"])

type When = (here: NonNullable<Maid["here"]>, isLate: boolean) => boolean

/** The first moment like this at which there is nothing else for E to do by her. */
const whenShe = (isSo: When): GameState => {
  const found = day.find((state) => {
    const { here, shift } = state.maid
    if (!here || here.through || !shift) return false
    const isLate = minutesAt(playStepAt(state), CONFIG) >= shift.until
    return isSo(here, isLate) && tapOf(beside(state))?.kind === "chat"
  })
  return beside(found!)
}

const smoking = whenShe(({ smokes }) => typeof smokes === "number")
const working = whenShe(
  ({ room, smokes }) => room !== undefined && smokes === undefined,
)
const leaving = whenShe(({ room }, isLate) => isLate && room === undefined)

/** Every state from a press on, for so many steps. */
const after = (state: GameState, steps: number) => {
  const states = [press(state)]
  while (states.length < steps) states.push(step(states.at(-1)!))
  return states
}

describe("talking to Sally", () => {
  it("has the player say something kind, and her grumble back once it is said", () => {
    const next = press(smoking)
    const since = smoking.step + 1
    expect(next.players[0].said).toMatchObject({ since })
    expect(saysOf(next)?.since).toBe(since + CONFIG.replySteps)
  })

  it.each([
    ["smokes", smoking, GRUMBLES.smoking],
    ["works", working, GRUMBLES.working],
    ["goes home", leaving, GRUMBLES.leaving],
  ] as const)("gets a line that fits when she %s", (_, state, lines) => {
    expect(lines).toContain(saysOf(press(state))?.line)
  })

  it("gets told of the garbage truck until it has been, but not twice in a row", () => {
    const now = timeOf(working, CONFIG)
    /** With a truck that comes at this time, on whatever day of the week that is. */
    const lineWith = (truckAt: number, state = working) => {
      const day = Math.floor(truckAt / DAY)
      const garbage = {
        ...{ ...CONFIG.garbage, fromDay: day, comesOn: [weekdayOf(day)] },
        comesAt: truckAt - day * DAY,
      }
      const config = { ...CONFIG, garbage }
      return saysOf(tick(world, state, { ann: PRESS }, config))?.line
    }
    expect(lineWith(now + 5)).toBe("isGarbageDay")
    expect(GRUMBLES.working).toContain(lineWith(now - 5))
    // Nor on the evening before
    expect(GRUMBLES.working).toContain(lineWith(now + 24 * 60))
    const says = { line: "isGarbageDay", since: 0 } as const
    const maid = { ...working.maid, here: { ...working.maid.here!, says } }
    expect(GRUMBLES.working).toContain(lineWith(now + 5, { ...working, maid }))
  })

  it("gets another line than the last time", () => {
    const [line] = GRUMBLES.smoking
    const said = { line, since: 0 }
    for (const later of [0, 1, 2]) {
      const again: GameState = {
        ...{ ...smoking, step: smoking.step + later },
        maid: { ...smoking.maid, here: { ...smoking.maid.here!, says: said } },
      }
      expect(saysOf(press(again))?.line).not.toBe(line)
    }
  })

  it("changes nothing about what she does", () => {
    const steps = CONFIG.replySteps
    const { says: _, ...here } = after(working, steps).at(-1)!.maid.here!
    void _
    let quiet = working
    for (let i = 0; i < steps; i += 1) quiet = step(quiet)
    expect(here).toEqual(quiet.maid.here)
  })

  it("does nothing more until she has said it", () => {
    const { line, since } = saysOf(press(smoking))!
    const total = since - smoking.step + lineSteps(line, CONFIG)
    const states = after(smoking, total)
    // Her line is still going on, and Ann's own is over.
    const during = states.at(-2)!
    expect(during.players[0].said).toBeUndefined()
    const pressed = press(during)
    expect(pressed.players[0].said).toBeUndefined()
    expect(saysOf(pressed)).toEqual({ line, since })
    expect(saysOf(press(states.at(-1)!))?.since).toBeGreaterThan(since)
  })

  it("is only for who is beside her", () => {
    const far = { ...smoking, players: [{ id: "ann", place: world.wayOut! }] }
    expect(tapOf(far)?.kind).not.toBe("chat")
    const { here: _, ...rest } = smoking.maid
    void _
    expect(tapOf({ ...smoking, maid: rest })?.kind).not.toBe("chat")
  })

  it("goes before a door that is further away, and after one that is nearer", () => {
    const her = smoking.maid.here!
    const [door] = world.rooms.street.doors
    const [from, to] = [bodyOf(her, CONFIG), door].map(middleOf)
    // From her to the door, a bit at a time
    const inBothReaches = Array.from({ length: 41 }, (_, i) => ({
      x: Math.round(from.x + ((to.x - from.x) * i) / 40),
      y: Math.round(from.y + ((to.y - from.y) * i) / 40),
    })).filter((place) =>
      [bodyOf(her, CONFIG), door].every((each) =>
        isInReach(place, each, CONFIG),
      ),
    )
    const kindsWhere = (isByHer: boolean) =>
      inBothReaches
        .filter((at) => {
          const [toHer, toDoor] = [from, to].map((middle) =>
            Math.hypot(middle.x - at.x, middle.y - at.y),
          )
          return toHer < toDoor === isByHer
        })
        .map((place) => tapOf({ ...smoking, players: [{ id: "ann", place }] }))
        .map((tap) => tap?.kind)
    expect(new Set(kindsWhere(true))).toEqual(new Set(["chat"]))
    expect(new Set(kindsWhere(false))).toEqual(new Set(["door"]))
  })

  it("waits until there is nothing in hand to put down", () => {
    const held = { kind: "carried", by: "ann", is: "clean" } as const
    const linen = { "linen-room-1-1": held }
    expect(tapOf({ ...smoking, linen })).toMatchObject({ kind: "putDown" })
  })

  it("can be saved, but not with an answer from too far ahead", () => {
    const next = press(smoking)
    expect(stateOf(next, world)).toBe(next)
    const since = next.step + CONFIG.replySteps + 1
    const says = { ...saysOf(next)!, since }
    const here = { ...next.maid.here!, says }
    const wrong = { ...next, maid: { ...next.maid, here } }
    expect(stateOf(wrong, world)).toBeNull()
  })
})
