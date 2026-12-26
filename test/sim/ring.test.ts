import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { amountFor } from "@/src/sim/money"
import { laterDay } from "@/src/sim/laterDay"
import { basinOf, ringIn } from "@/src/sim/ring"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { guestOf, HOLD, playerOf, PRESS, withGuest } from "./states"

const { ring: rules, playerHalfSize: half } = CONFIG
const DAY_OF_IT = CONFIG.troubles.fromDay
const RING_AT = DAY_OF_IT * DAY + 12 * HOUR
const ROOM = "room-3"
const { x, y, height } = basinOf(world, ROOM)!
/** Beside the basin, as a rail stands in front of it, and a step back from there. */
const BY_BASIN: Place = { x: x - half - 1, y: y + height + half + 1 }
const BESIDE: Place = { ...BY_BASIN, y: BY_BASIN.y + half }
const FAR_OFF = world.rooms.lobby.markers["front-door"]

/** One guest is in their room, a moment before their ring is to go down the drain. */
const before = (places: Readonly<Record<string, Place>>): GameState => {
  const night = fridayNight(world, { players: Object.keys(places) })
  const theirs = night.guests.find(({ room }) => room === ROOM)!
  const { craving: _, ...drinksNone } = outOfBed(onlyResting(theirs))
  void _
  const guest: Guest = {
    ...{ ...drinksNone, ...atEase, doing: "reading" },
    ...{ checksOut: DAY_OF_IT + 3, decided: DAY_OF_IT },
    ...{ busyUntil: RING_AT + DAY, ...awakeSince(RING_AT - 4 * HOUR) },
  }
  return at(
    {
      ...{ ...night, guests: [guest] },
      keys: Object.fromEntries(
        Object.entries(night.keys).map(([room, holder]) => [
          room,
          room === ROOM ? holder : "rack",
        ]),
      ),
      phone: { ...night.phone, day: DAY_OF_IT },
      maid: { ...night.maid, day: DAY_OF_IT },
      players: Object.entries(places).map(([id, place]) => ({ id, place })),
      troubles: {
        ...{ random: 1, day: DAY_OF_IT, seen: ["ring"] },
        due: [{ id: "ring", at: RING_AT }],
      },
    },
    RING_AT - 1,
  )
}
/** Goes on until something is so. */
const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
) => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > stepsIn(DAY, CONFIG)) throw new Error("It never came to that")
    state = tick(world, state, inputs(state))
  }
  return state
}
const isDown = (state: GameState) => ringIn(state) !== null
const isUp = (state: GameState) => ringIn(state)?.up !== undefined
const lost = (places: Readonly<Record<string, Place>>) =>
  playUntil(before(places), isDown)
/** Until it is up, with these at it, who have just pressed E. */
const plunged = (start: GameState, ids: readonly string[]) => {
  const all = (input: typeof HOLD) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  return playUntil(tick(world, start, all(PRESS)), isUp, () => all(HOLD))
}
const guestIn = ({ guests }: GameState) => guests[0]

describe("a game that begins on the day of a ring", () => {
  it("is one like any other, shortly before somebody loses theirs", () => {
    const start = laterDay(world, {
      ...{ seed: 1, players: ["ann", "bob"], event: "ring" },
    })
    expect(stateOf(start, world)).toBe(start)
    expect(start.players).toHaveLength(2)
    expect(start.ring).toBeNull()
    const state = playUntil(start, isDown)
    expect(state.step - start.step).toBeLessThan(60 * CONFIG.stepsPerSecond)
  })
})

describe("a ring that went down the drain", () => {
  it("does so once on its day, with a cry for help", () => {
    const start = before({ ann: FAR_OFF })
    expect(stateOf(start, world)).toBe(start)
    const state = lost({ ann: FAR_OFF })
    const { id, says } = guestIn(state)
    expect(state.ring).toEqual({ by: id, since: state.step, work: 0 })
    expect(says?.line).toBe("ringWentDown")
    expect(stateOf(state, world)).toBe(state)
  })

  it("waits for a guest who is up in their room, and not until the evening", () => {
    const start = before({ ann: FAR_OFF })
    const none = {
      ...start,
      guests: [],
      keys: { ...start.keys, [ROOM]: "rack" },
    }
    const later = playUntil(
      none as GameState,
      ({ step }) => step > start.step + 60,
    )
    expect(later.ring).toBe("toLose")
    expect(stateOf(later, world)).toBe(later)
    const { guests, keys } = start
    const back = playUntil({ ...later, guests, keys }, isDown)
    expect(ringIn(back)?.by).toBe(guests[0].id)
    const evening = at(
      { ...later, guests, keys },
      DAY_OF_IT * DAY + rules.until + 1,
    )
    expect(tick(world, evening, {}).ring).toBeNull()
  })

  it("is nobody's who checks out that day", () => {
    const start = before({ ann: FAR_OFF })
    const leaves = withGuest(start, guestIn(start).id, { checksOut: DAY_OF_IT })
    const later = playUntil(leaves, ({ step }) => step > start.step + 60)
    expect(isDown(later)).toBe(false)
  })

  it("comes up for a moment once somebody has plunged for long enough", () => {
    const start = lost({ ann: BY_BASIN })
    expect(
      interactionsOf(world, start, playerOf(start), CONFIG).hold,
    ).toMatchObject({ type: "ring", workSteps: rules.workSteps })
    const up = plunged(start, ["ann"])
    expect(up.step - start.step).toBeLessThanOrEqual(
      rules.workSteps + CONFIG.tapSteps,
    )
    expect(guestIn(up).says?.line).toBe("thereItIs")
    expect(stateOf(up, world)).toBe(up)
    expect(interactionsOf(world, up, playerOf(up), CONFIG)).toEqual({
      tap: { kind: "catchRing" },
      hold: null,
    })
    // Who only goes on plunging misses it, and has less to do the next time.
    const missed = playUntil(
      up,
      (state) => !isUp(state),
      () => ({ ann: HOLD }),
    )
    expect(missed.step - up.step).toBe(rules.upSteps)
    expect(ringIn(missed)?.work).toBe(rules.slipsTo)
    expect(missed.guests[0].ring).toBeUndefined()
    const again = plunged(missed, ["ann"])
    expect(again.step - missed.step).toBeLessThan(rules.workSteps)
  })

  it("is worked on and caught from where two have room to stand", () => {
    const both = { ann: BY_BASIN, bob: BESIDE }
    const start = lost(both)
    const up = plunged(start, ["ann"])
    for (const [id, place] of Object.entries(both)) {
      expect(isStuckIn(world, start.doors, place, CONFIG)).toBe(false)
      const canIn = (state: GameState) =>
        interactionsOf(world, state, playerOf(state, id), CONFIG)
      expect(canIn(start).hold?.type).toBe("ring")
      expect(canIn(up).tap?.kind).toBe("catchRing")
    }
  })

  it("is caught by one alone who lets go and presses in time", () => {
    const up = plunged(lost({ ann: BY_BASIN }), ["ann"])
    const letGo = tick(world, up, {})
    const caught = tick(world, letGo, { ann: PRESS })
    expect(caught.ring).toBeNull()
    expect(guestIn(caught)).toMatchObject({ ring: "back" })
    expect(guestIn(caught).says?.line).toBe("getsRingBack")
    expect(stateOf(caught, world)).toBe(caught)
  })

  it("is caught by another while the first goes on plunging", () => {
    const start = lost({ ann: BY_BASIN, bob: BESIDE })
    const up = plunged(start, ["ann"])
    const caught = tick(world, up, { ann: HOLD, bob: PRESS })
    expect(guestIn(caught).ring).toBe("back")
  })

  it("isn't there to catch from elsewhere, nor before it is up", () => {
    const start = lost({ ann: BY_BASIN, bob: FAR_OFF })
    expect(
      interactionsOf(world, start, playerOf(start), CONFIG).tap?.kind,
    ).not.toBe("catchRing")
    const up = plunged(start, ["ann"])
    expect(
      interactionsOf(world, up, playerOf(up, "bob"), CONFIG).tap?.kind,
    ).not.toBe("catchRing")
  })

  it("is gone for good in the end if nobody comes", () => {
    const start = lost({ ann: FAR_OFF })
    const end = playUntil(start, ({ ring }) => ring === null)
    expect(end.step - start.step).toBe(stepsIn(rules.goneAfter, CONFIG))
    expect(guestIn(end).ring).toBe("lost")
    expect(guestIn(end).says?.line).toBe("ringIsGone")
    expect(stateOf(end, world)).toBe(end)
  })

  it("is over if its guest has left the inn", () => {
    const state = { ...lost({ ann: FAR_OFF }), guests: [] }
    expect(tick(world, state, {}).ring).toBeNull()
  })

  it("has its guest expect whoever comes to help", () => {
    const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    const walkedInOn = (start: GameState) => {
      const door = doorOf(world, ROOM)!.id
      const open = { ...start, doors: { ...start.doors, [door]: true } }
      return playUntil(
        open,
        ({ players: [{ place }] }) => roomAt(world, place) === ROOM,
        () => ({ ann: { ...NO_INPUT, moveY } }),
      )
    }
    const start = before({ ann: hallwayEntrance })
    expect(guestIn(walkedInOn(start)).disturbed).toBe(true)
    const helped = walkedInOn(lost({ ann: hallwayEntrance }))
    expect(guestIn(helped).disturbed).toBeFalsy()
  })

  it("moves how happy they are, and brings a tip", () => {
    const start = before({ ann: FAR_OFF })
    const { id } = guestIn(start)
    const had = (ring: "back" | "lost") =>
      reasonsOf(guestOf(withGuest(start, id, { ring }), id), CONFIG)
    expect(had("back")).toContain("ringBack")
    expect(had("lost")).toContain("ringLost")
    const amount = (reasons: readonly ("ringBack" | "ringLost")[]) =>
      amountFor(50, 4, CONFIG, false, reasons)
    expect(amount(["ringBack"])).toBe(amount([]) + rules.tip)
    expect(amount(["ringLost"])).toBe(amount([]))
  })

  it("is kept by a save", () => {
    const up = plunged(lost({ ann: BY_BASIN }), ["ann"])
    const read = readSave(writeSave(up), { world })
    expect(read).toMatchObject({ ok: true, state: { ring: up.ring } })
    for (const ring of [
      { ...ringIn(up)!, by: "nobody" },
      { ...ringIn(up)!, since: up.step + 1 },
      { ...ringIn(up)!, up: up.step + 1 },
      { ...ringIn(up)!, work: rules.workSteps },
    ])
      expect(stateOf({ ...up, ring }, world)).toBeNull()
  })
})
