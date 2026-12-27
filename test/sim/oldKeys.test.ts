import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { allCarriedBy, canPickUp, litterIn, oldKeysIn } from "@/src/sim/litter"
import { CLUE_OF, lockIn } from "@/src/sim/lockedIn"
import { keyOfMark, MARKS, type Mark } from "@/src/sim/oldKeys"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { whereItGoes } from "@/src/sim/whereTo"
import { middleOf, placeOf, roomAt, type Place } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM } from "./downstairs"
import { DAY, HOUR } from "./saturday"
import { PRESS } from "./states"

const { stuckSteps } = CONFIG.lockedIn
const BATHROOM = world.guestRooms[ROOM].bathroom!
/** In front of the locked door, in the guest's room. */
const AT_DOOR = placeOf(
  world.rooms,
  world.rooms[BATHROOM].doors.find(({ to }) => to.room === ROOM)!.to,
)
const withAt = (state: GameState, id: string, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place } : each,
  ),
})
/** A later morning with a guest locked in, and nothing else that goes wrong. */
const locked = (seed = 1): GameState =>
  lockIn(
    world,
    {
      ...morning({ minutes: 2 * DAY + 10 * HOUR }),
      arrivals: { day: 2, came: 0, due: [] },
      random: seed,
    },
    CONFIG,
  )
/** The state with this key in the hands of Ann, who stands at the door. */
const atDoorWith = (state: GameState, mark: Mark | null): GameState =>
  withAt(
    {
      ...state,
      oldKeys: {
        ...state.oldKeys,
        ...(mark && { [keyOfMark(mark)]: { kind: "carried", by: "ann" } }),
      },
    },
    "ann",
    AT_DOOR,
  )
const step = (state: GameState, inputs: Inputs = {}) =>
  tick(world, state, inputs, NEVER)
const press = (state: GameState, id = "ann") => step(state, { [id]: PRESS })
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const wrongFor = ({ lockedIn }: GameState) =>
  MARKS.find((mark) => mark !== lockedIn!.mark)!

/** The old keys that lie about, whichever rooms they are in. */
const lyingIn = (state: GameState) =>
  Object.keys(world.rooms).flatMap((room) => oldKeysIn(world, state, room))

describe("the old keys", () => {
  it("lie about where players can get at them, each somewhere else", () => {
    const marks = new Set<Mark>()
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = locked(seed)
      marks.add(state.lockedIn!.mark)
      const lying = Object.keys(world.rooms).flatMap((room) =>
        oldKeysIn(world, state, room).filter(({ id }) =>
          Object.hasOwn(state.oldKeys, id),
        ),
      )
      expect(lying.map(({ kind }) => kind).sort()).toEqual(
        MARKS.map(keyOfMark).sort(),
      )
      const rooms = lying.map((key) => roomAt(world, middleOf(key)))
      expect(new Set(rooms).size).toBe(MARKS.length)
      for (const room of rooms) {
        expect(Object.keys(world.guestRooms)).not.toContain(room)
        expect(room).not.toBe("street")
        // Nobody gets into the kitchen before the inn has bought it.
        expect(isClosed(world, state, room)).toBe(false)
      }
      for (const key of lying) {
        const place = middleOf(key)
        expect(isStuckIn(world, state.doors, place, CONFIG)).toBe(false)
        expect(tapOf(withAt(state, "ann", place))).toEqual({
          ...{ kind: "pickUp", id: key.id },
        })
        // Nobody minds a key as they do rubbish.
        expect(litterIn(world, state, roomAt(world, place))).toEqual([])
      }
    }
    expect(marks.size).toBe(MARKS.length)
  })

  it("are picked up, carried one at a time, and put down again", () => {
    const start = locked()
    const [key] = lyingIn(start)
    const held = press(withAt(start, "ann", middleOf(key)))
    expect(allCarriedBy(held, "ann")).toEqual([key.id])
    const down = press(step(held))
    expect(allCarriedBy(down, "ann")).toEqual([])
    expect(down.oldKeys[key.id].kind).toBe("floor")
    const left = step(held, { ann: { ...PRESS, away: "forGood" } })
    expect(left.oldKeys[key.id].kind).toBe("floor")
  })

  it("take empty hands, also of who has a basket", () => {
    const start = locked()
    const [key, other] = lyingIn(start)
    const by = { id: "ann", owns: ["basket" as const] }
    expect(canPickUp(start, key.id, by, CONFIG)).toBe(true)
    const held = { kind: "carried", by: "ann" } as const
    const oldKeys = { ...start.oldKeys, [other.id]: held }
    expect(canPickUp({ ...start, oldKeys }, key.id, by, CONFIG)).toBe(false)
  })

  it("open the door, if it is the one with the mark of the lock", () => {
    const start = locked()
    const { mark } = start.lockedIn!
    const ready = atDoorWith(start, mark)
    expect(tapOf(ready)).toEqual({ kind: "tryKey", id: keyOfMark(mark) })
    const open = press(ready)
    expect(open.lockedIn).toBeNull()
    expect(open.oldKeys).toEqual({})
    expect(open.doors[start.lockedIn!.door]).toBe(true)
    expect(guestIn(open).plan).toBe("goUp")
  })

  it("get stuck for a while, if it is another", () => {
    const start = locked()
    const wrong = wrongFor(start)
    const tried = press(atDoorWith(start, wrong))
    expect(tried.lockedIn).toMatchObject({ jams: tried.step })
    expect(guestIn(tried).says?.line).toBe("wrongKey")
    expect(allCarriedBy(tried, "ann")).toEqual([keyOfMark(wrong)])
    expect(tapOf(tried)).toEqual({ kind: "keyIsStuck" })
    // Nor does the right one go in meanwhile, in the hands of somebody else.
    const id = keyOfMark(start.lockedIn!.mark)
    const both = withAt(
      {
        ...tried,
        oldKeys: { ...tried.oldKeys, [id]: { kind: "carried", by: "bob" } },
      },
      "bob",
      AT_DOOR,
    )
    expect(press(both, "bob").lockedIn).toEqual(tried.lockedIn)
    let later = tried
    for (let i = 0; i < stuckSteps; i += 1) later = step(later)
    expect(tapOf(later)).toEqual({ kind: "tryKey", id: keyOfMark(wrong) })
  })

  it("are told apart by who is in there, for whoever asks at the door", () => {
    const start = atDoorWith(locked(), null)
    expect(tapOf(start)).toEqual({ kind: "askAtDoor" })
    const asked = press(start)
    const { says } = guestIn(asked)
    expect(says?.line).toBe(CLUE_OF[start.lockedIn!.mark])
    // Asked again, they don't begin anew before they are done.
    expect(guestIn(press(step(asked))).says).toEqual(says)
  })

  it("have the way to the door shown to who carries one", () => {
    const start = locked()
    const held = atDoorWith(start, "moon")
    const doorFrom = (place: Place) =>
      whereItGoes(world, held, { ...held.players[0], place }, CONFIG).door
    expect(doorFrom(AT_DOOR)).toBe(start.lockedIn!.door)
    const outside = doorFrom(world.guestRooms[ROOM].hallwayEntrance)
    expect(outside).toBe(
      world.rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!.id,
    )
  })

  it("are kept by a save, and only there while somebody is locked in", () => {
    const start = atDoorWith(locked(), "moon")
    expect(readSave(writeSave(start))).toEqual({ ok: true, state: start })
    const swapped = swapPlayers(start)
    expect(allCarriedBy(swapped, "bob")).toEqual(["moonKey"])
    const { moonKey: _, ...others } = start.oldKeys
    void _
    for (const wrong of [
      { ...start, oldKeys: others },
      {
        ...start,
        oldKeys: { ...start.oldKeys, brassKey: start.oldKeys.moonKey },
      },
      { ...morning(), oldKeys: start.oldKeys },
      { ...start, lockedIn: { ...start.lockedIn!, mark: "anchor" } },
      { ...start, lockedIn: { ...start.lockedIn!, jams: start.step + 1 } },
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })

  it("open it once, for the first of two who try at once", () => {
    const start = locked()
    const { mark } = start.lockedIn!
    const wrong = keyOfMark(wrongFor(start))
    const one = withAt(atDoorWith(start, mark), "bob", AT_DOOR)
    const both: GameState = {
      ...one,
      oldKeys: { ...one.oldKeys, [wrong]: { kind: "carried", by: "bob" } },
    }
    const open = step(both, { ann: PRESS, bob: PRESS })
    expect(open.lockedIn).toBeNull()
    expect(open.oldKeys).toEqual({})
    expect(guestIn(open).says?.line).toBe("outSoon")
  })

  it("are put down by who drops out, for the other to go on with", () => {
    const start = locked()
    const held = atDoorWith(start, start.lockedIn!.mark)
    const id = keyOfMark(start.lockedIn!.mark)
    const left = step(held, { ann: { ...NO_INPUT, away: "forGood" } })
    const bob = withAt(left, "bob", AT_DOOR)
    const freed = press(step(press(bob, "bob")), "bob")
    expect(left.oldKeys[id].kind).toBe("floor")
    expect(freed.lockedIn).toBeNull()
  })
})
