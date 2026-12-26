import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { BOX, isOnDesk, spotOnDesk } from "@/src/sim/boxOnDesk"
import { stateOf } from "@/src/sim/check"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { lyingAt } from "@/src/sim/loose"
import { CHILD, childAt, leaveBox } from "@/src/sim/mothersBox"
import { moneyOf } from "@/src/sim/money"
import { floorOf } from "@/src/sim/scurrying"
import { stepBox } from "@/src/sim/stepBox"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { roomAt } from "@/src/sim/world"
import { BY_BOX, toldOfMother, withBox } from "./boxDay"
import { BY_PHONE, beside, isRinging, placed, playUntil, step } from "./shoeDay"
import { playerOf, PRESS } from "./states"

const { mother: rules } = CONFIG
const HALL = Object.values(world.guestRooms)[0].hallwayEntrance
const DESK = lyingAt(spotOnDesk(world, CONFIG)!, rules.size)
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap
/** Clear of all doors and things */
const IN_HALL = floorOf(world, CONFIG)
  .cells.map(({ at }) => at)
  .filter((at) => roomAt(world, at) === roomAt(world, HALL))
  .find((at) => tapOf(placed(withBox({}, { ann: at }), at)) === null)!
const boxIn = ({ keepsakes }: GameState) => keepsakes[BOX]
const held = (state: GameState, by = "ann"): GameState => ({
  ...state,
  keepsakes: { [BOX]: { kind: "carried", by } },
})
const onFloor = (state: GameState): GameState => ({
  ...state,
  keepsakes: { [BOX]: lyingAt(world.desk, rules.size) },
})
/** So many steps later, with nothing done. */
const later = (start: GameState, steps: number) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = step(state)
  return state
}

describe("a box that somebody leaves on the desk", () => {
  const { mother: _, ...none } = {
    ...withBox({}, { ann: HALL }),
    keepsakes: {},
  }
  void _
  const begun = leaveBox(world, none, CONFIG)
  const [guest] = begun.guests
  const atDesk = (plan: "checkOut" | "leave"): GameState => ({
    ...begun,
    guests: [{ ...guest, plan, place: world.desk, room: null }],
  })

  it("is left by the next guest who checks out, as they go", () => {
    expect(begun.mother).toEqual({ waits: expect.any(Number) as number })
    expect(boxIn(begun)).toBeUndefined()
    expect(stateOf(begun, world)).toBe(begun)
    const going = stepBox(world, atDesk("checkOut"), atDesk("leave"), CONFIG)
    expect(boxIn(going)).toEqual(DESK)
    expect(going.mother).toMatchObject({ look: guest.look })
    expect(going.mother?.waits).toBeUndefined()
    const stays = atDesk("checkOut")
    expect(stepBox(world, stays, stays, CONFIG)).toBe(stays)
  })

  it("is there at last though nobody checks out, sooner if nobody sees the desk", () => {
    const now = Math.floor(timeOf(begun, CONFIG))
    const over = { ...begun, mother: { waits: now } }
    expect(boxIn(step(over))).toEqual(DESK)
    const seen = placed(over, world.desk)
    expect(boxIn(step(seen))).toBeUndefined()
    const late = { ...seen, mother: { waits: now - rules.leftWithin } }
    expect(boxIn(step(late))).toEqual(DESK)
  })

  it("doesn't come twice", () => {
    expect(leaveBox(world, begun, CONFIG)).toBe(begun)
  })
})

describe("the box", () => {
  it("is picked up off the desk, put down anywhere, and set on the desk again", () => {
    const start = withBox()
    expect(tapOf(start)).toEqual({ kind: "pickUp", id: BOX })
    const taken = step(start, { ann: PRESS })
    expect(boxIn(taken)).toEqual({ kind: "carried", by: "ann" })
    expect(stateOf(taken, world)).toBe(taken)
    expect(tapOf(taken)).toEqual({ kind: "setOnDesk", id: BOX })
    expect(tapOf(placed(taken, IN_HALL))).toMatchObject({
      kind: "putDown",
      id: BOX,
    })
    const back = step(step(taken), { ann: PRESS })
    expect(boxIn(back)).toEqual(DESK)
    expect(stateOf(back, world)).toBe(back)
  })

  it("is shoved along by who stands at the desk, until it falls off", () => {
    const start = withBox()
    const [guest] = start.guests
    const crowded: GameState = {
      ...start,
      guests: [{ ...guest, plan: "wait", place: world.desk, room: null }],
    }
    const slid = step(crowded)
    expect(isOnDesk(world, boxIn(slid), CONFIG)).toBe(true)
    expect(boxIn(slid)).not.toEqual(DESK)
    expect(boxIn(step(start))).toEqual(DESK)
    const fell = playUntil(
      crowded,
      (state) => !isOnDesk(world, boxIn(state), CONFIG),
    )
    const lies = { ...start, keepsakes: fell.keepsakes }
    expect(stateOf(lies, world)).toBe(lies)
    expect(tapOf(placed(fell, BY_BOX))).toEqual({ kind: "pickUp", id: BOX })
  })

  it("is on the desk again if it is lost with a room that is boarded up", () => {
    expect(boxIn(step({ ...withBox(), keepsakes: {} }))).toEqual(DESK)
  })

  it("only minds where it lies once somebody has been told", () => {
    expect(step(onFloor(withBox())).mother?.cold).toBeUndefined()
    expect(step(onFloor(toldOfMother())).mother?.cold).toBe(1)
    expect(step(toldOfMother()).mother?.cold).toBeUndefined()
    expect(step(held(toldOfMother())).mother?.cold).toBeUndefined()
    const out = held(toldOfMother({ ann: world.wayOut! }))
    expect(step(out).mother?.cold).toBe(1)
  })
})

describe("the call about the box", () => {
  const rings = playUntil(withBox({ ringsAt: 0 }, { ann: BY_PHONE }), isRinging)

  it("tells whoever takes it who is in there", () => {
    expect(rings.phone.rings?.by).toBe(CHILD)
    expect(stateOf(rings, world)).toBe(rings)
    const taken = step(rings, { ann: PRESS })
    expect(playerOf(taken).talk).toMatchObject({
      guest: CHILD,
      line: "leftBox",
    })
    const told = playUntil(taken, ({ mother }) => mother?.told !== undefined)
    expect(told.mother?.ringsAt).toBeUndefined()
    expect(stateOf(told, world)).toBe(told)
    const over = playUntil(told, (state) => !playerOf(state).talk)
    expect(over.mother).toEqual(told.mother)
  })

  it("isn't needed for them to come, if nobody ever takes it", () => {
    const missed = { missed: rules.tries - 1 }
    const start = withBox({ ringsAt: 0, ...missed }, { ann: HALL })
    const end = playUntil(start, ({ mother }) => mother?.told !== undefined)
    expect(isRinging(end)).toBe(false)
  })
})

describe("whose mother it is", () => {
  /** They have come in, and said what they are there for. */
  const waiting = playUntil(
    toldOfMother({ ann: HALL, bob: HALL }),
    (state) => childAt(world, state, CONFIG)?.does === "waits",
  )
  const at = childAt(world, waiting, CONFIG)!.place
  const there = placed(step(waiting), beside(at))

  it("comes into the lobby after a while, and is seen by the front door", () => {
    expect(childAt(world, toldOfMother(), CONFIG)).toBeNull()
    expect(roomAt(world, at)).toBe(roomAt(world, world.desk))
    const seen = asSeen(world, there, CONFIG)
    expect(seen.guests.map(({ id }) => id)).toContain(CHILD)
    expect(there.guests.map(({ id }) => id)).not.toContain(CHILD)
    expect(there.mother?.says?.line).toBe("cameForBox")
    expect(stateOf(there, world)).toBe(there)
  })

  it("has the front door open for them as they pass", () => {
    const passes = playUntil(
      toldOfMother({ ann: HALL }),
      (state) => childAt(world, state, CONFIG)?.isAtDoor === true,
    )
    const { doors } = asSeen(world, passes, CONFIG)
    const opened = Object.keys(doors).filter(
      (id) => doors[id] && !passes.doors[id],
    )
    expect(opened.length).toBeGreaterThan(0)
  })

  it("pays for her if she was looked after, and leaves with her", () => {
    const given = step(held(there), { ann: PRESS })
    expect(boxIn(given)).toBeUndefined()
    expect(given.mother?.says?.line).toBe("getsBox")
    expect(moneyOf(given) - moneyOf(there)).toBe(rules.tip)
    expect(stateOf(given, world)).toBe(given)
    const gone = playUntil(given, ({ mother }) => mother === undefined)
    expect(stateOf(gone, world)).toBe(gone)
    expect("mother" in gone).toBe(false)
  })

  it("pays less for one who lay about for too long", () => {
    const cold = { ...there.mother!, cold: rules.mindsAfter }
    const given = step(held({ ...there, mother: cold }), { ann: PRESS })
    expect(given.mother?.says?.line).toBe("getsBoxCold")
    expect(moneyOf(given) - moneyOf(there)).toBe(rules.tipIfCold)
  })

  it("waits longer once if asked to by who doesn't have her", () => {
    expect(tapOf(there)).toEqual({ kind: "holdOnForBox" })
    const asked = step(there, { ann: PRESS })
    expect(asked.mother).toMatchObject({
      asked: true,
      says: { line: "waitsForBox" },
    })
    expect(playerOf(asked).said?.choice).toBe("motherIsComing")
    expect(tapOf(step(asked))?.kind).not.toBe("holdOnForBox")
  })

  it.each(["on the desk", "in hand"])(
    "has had enough at last, and takes her as she is, for nothing: %s",
    (where) => {
      const start = where === "in hand" ? held(there, "bob") : there
      const end = playUntil(start, ({ mother }) => mother?.left !== undefined)
      expect(end.mother?.says?.line).toBe("fetchesMother")
      expect(boxIn(end)).toBeUndefined()
      expect(moneyOf(end)).toBe(moneyOf(there))
      expect(stateOf(end, world)).toBe(end)
    },
  )
})

describe("a save with the box", () => {
  it.each([
    ["still to be left", { ...withBox(), keepsakes: {}, mother: { waits: 9 } }],
    ["on the desk", withBox()],
    ["told of", toldOfMother()],
  ] as const)("has it as it is: %s", (_, state) => {
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({
      ok: true,
      state: { mother: state.mother, keepsakes: state.keepsakes },
    })
  })

  it("is refused with one that can't be", () => {
    const { mother, ...none } = toldOfMother()
    expect(stateOf(none as GameState, world)).toBeNull()
    for (const wrong of [
      { ...mother, told: none.step + 1 },
      { ...mother, ringsAt: 5 },
      { ...mother, waits: 5 },
      { ...mother, cold: rules.mindsAfter + 1 },
    ])
      expect(stateOf({ ...none, mother: wrong } as GameState, world)).toBeNull()
  })
})

it("is nothing that anybody walks past and minds", () => {
  const start = later(onFloor(withBox()), 5)
  expect(start.guests.every(({ sawLitter }) => !sawLitter)).toBe(true)
})
