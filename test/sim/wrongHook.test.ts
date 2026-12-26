import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { laterDay } from "@/src/sim/laterDay"
import { toldTo } from "@/src/sim/talking"
import { interactionsOf } from "@/src/sim/interaction"
import { isInSuite } from "@/src/sim/intruding"
import { starsOf, reasonsOf } from "@/src/sim/stays"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import {
  ALL_REPAIRED,
  at,
  DAY,
  fridayNight,
  HOUR,
  minutesOf,
  until,
} from "./saturday"
import { guestOf, PRESS } from "./states"
import { asleepSince, awakeSince, onlyResting } from "./tired"

/** The room that is free, and the one with somebody asleep whose hook its key is on. */
const [FREE, THEIRS] = ["room-2", "room-3"]
const MONDAY = 3 * DAY
/** Nobody comes on that day. */
const NOBODY = { day: 3, came: 0, due: [] }

/** At a hook of the rack, as near to it as anybody gets. */
const atHook = (room: string) => {
  const { keySlot } = world.guestRooms[room]
  return {
    x: middleOf(keySlot).x,
    y: keySlot.y + keySlot.height + CONFIG.playerHalfSize + 1,
  }
}
const standingAt = (state: GameState, room: string): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, place: atHook(room) })),
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
/** The state once a player has gone to a hook and pressed E there. */
const pressAt = (state: GameState, room: string) => {
  const pressed = tick(world, standingAt(state, room), { ann: PRESS })
  return tick(world, pressed, {})
}

/** A night on which all are fast asleep, and nobody goes before Wednesday. */
const night = (): GameState => {
  const state = at(fridayNight(world), MONDAY + 5 * HOUR)
  return {
    ...{ ...state, ...ALL_REPAIRED },
    ...{ troubles: { random: 1, day: 3, due: [], seen: [] }, arrivals: NOBODY },
    guests: state.guests.map((guest) => {
      const { alarm: _, ...rest } = onlyResting(guest)
      void _
      return { ...rest, ...asleepSince(MONDAY), checksOut: 5 }
    }),
  }
}
/** With nobody in one room, whose key hangs on the hook of another. */
const hungWrong = (): GameState => {
  const state = night()
  return {
    ...state,
    guests: state.guests.filter(({ room }) => room !== FREE),
    keys: { ...state.keys, [FREE]: "rack" },
    wrongHook: { key: FREE, hook: THEIRS },
  }
}
const ANN = { kind: "player", id: "ann" }

describe("a key on the wrong hook", () => {
  it("is taken from there, and its own hook has none", () => {
    const state = hungWrong()
    expect(tapOf(standingAt(state, FREE))).not.toMatchObject({ room: FREE })
    expect(tapOf(standingAt(state, THEIRS))).toEqual({
      ...{ kind: "takeKey", room: THEIRS },
    })
    const taken = pressAt(state, THEIRS)
    expect(taken.keys).toEqual({ ...state.keys, [FREE]: ANN })
    expect(taken.wrongHook).toEqual(state.wrongHook)
  })

  it("is put right on its own hook", () => {
    const right = pressAt(pressAt(hungWrong(), THEIRS), FREE)
    expect(right.keys[FREE]).toBe("rack")
    expect(right.wrongHook).toBeNull()
    expect(tapOf(right)).toEqual({ kind: "takeKey", room: FREE })
  })

  it("can be put back where it was, which leaves it wrong", () => {
    const state = hungWrong()
    const back = pressAt(pressAt(state, THEIRS), THEIRS)
    expect(back.keys).toEqual(state.keys)
    expect(back.wrongHook).toEqual(state.wrongHook)
  })

  it("is on its own again once the key of that hook is back", () => {
    const state = hungWrong()
    const left = {
      ...{ ...state, keys: { ...state.keys, [THEIRS]: "rack" as const } },
      guests: state.guests.filter(({ room }) => room !== THEIRS),
    }
    const after = tick(world, left, {})
    expect(after.wrongHook).toBeNull()
  })

  it("is kept by a save, and only where there is room for it", () => {
    const state = hungWrong()
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state))).toMatchObject({
      ...{ ok: true, state: { wrongHook: state.wrongHook } },
    })
    for (const wrongHook of [
      { key: FREE, hook: FREE },
      { key: THEIRS, hook: FREE },
      { key: FREE, hook: "lobby" },
    ])
      expect(stateOf({ ...state, wrongHook }, world)).toBeNull()
  })
})

/** Who checks out of the free room, and has come down to the desk for that. */
const leaving = (changes: Partial<GameState> = {}): GameState => {
  const state = night()
  return {
    ...{ ...state, ...changes },
    troubles: { random: 1, day: 3, due: [], seen: [], hurry: true },
    guests: state.guests.map((guest) => {
      if (guest.room !== FREE) return guest
      const { doing: _, abed: __, ...up } = guest
      void [_, __]
      return {
        ...{ ...up, ...awakeSince(MONDAY), plan: "checkOut" as const },
        ...{ place: world.desk, checksOut: 3, checkOutAt: MONDAY },
      }
    }),
  }
}

describe("a guest in a hurry", () => {
  const hasLeft = (state: GameState) =>
    state.payments.some(({ room }) => room === FREE)

  it.each([
    ["to a player who serves them", true],
    ["alone", false],
  ])("hangs their key on the hook of who is asleep: %s", (_, isServed) => {
    const start = isServed
      ? {
          ...leaving(),
          players: leaving().players.map((ann) => ({
            ...ann,
            place: world.desk,
          })),
        }
      : leaving()
    const states = until(world, start, hasLeft, { latest: 4 * DAY })
    const after = states.at(-1)!
    const { wrongHook, keys, guests, troubles } = after
    expect(wrongHook?.key).toBe(FREE)
    expect(keys[FREE]).toBe("rack")
    const there = guests.find(({ room }) => room === wrongHook!.hook)!
    expect(there.doing).toBe("sleeping")
    expect(troubles.hurry).toBeUndefined()
    const says = [
      guests.find(({ room }) => room === FREE)!.says?.line,
      after.players[0].talk?.line,
    ]
    expect(says).toContain("leavesInAHurry")
    expect(stateOf(after, world)).toBe(after)
  })

  it("doesn't while somebody else still has that room", () => {
    const start = leaving()
    const mate = start.guests.find(({ room }) => room === THEIRS)!
    const shared = {
      ...start,
      guests: start.guests.map((guest) =>
        guest === mate ? { ...mate, room: FREE } : guest,
      ),
      keys: { ...start.keys, [THEIRS]: "rack" as const },
    }
    const after = until(world, shared, hasLeft, { latest: 4 * DAY }).at(-1)!
    expect(after.wrongHook).toBeNull()
  })

  it("hangs it on its own if nobody else stays on", () => {
    const start = leaving()
    const alone = {
      ...start,
      guests: start.guests.filter(({ room }) => room === FREE),
      keys: Object.fromEntries(
        Object.entries(start.keys).map(([room, holder]) => [
          room,
          room === FREE ? holder : "rack",
        ]),
      ),
    }
    const after = until(world, alone, hasLeft, { latest: 4 * DAY }).at(-1)!
    expect(after.wrongHook).toBeNull()
    expect(after.troubles.hurry).toBe(true)
  })
})

const NEW = "guest-1"
/** Who wants a room has been handed the key from the wrong hook. */
const handedOut = (change: (state: GameState) => GameState = (it) => it) => {
  const state = hungWrong()
  const [{ doing: _, abed: __, wasHere: ___, ...like }] = state.guests
  void [_, __, ___]
  const guest: Guest = {
    ...{ ...like, ...awakeSince(MONDAY), id: NEW, cameLater: true },
    ...{ plan: "wait", room: null, place: world.desk, cameOn: 3 },
    ...{ waited: 0, answer: "given" },
  }
  const start = change({
    ...state,
    guests: [...state.guests, guest],
    arrivals: { ...state.arrivals, came: 1 },
    keys: { ...state.keys, [FREE]: { kind: "player", id: "ann" } },
    players: state.players.map((ann) => ({ ...ann, place: world.desk })),
  })
  const given = tick(world, start, { ann: PRESS })
  return tick(world, given, {})
}
const newOne = (state: GameState) => guestOf(state, NEW)
const theirsIn = (state: GameState) =>
  state.guests.filter(({ room }) => room === THEIRS)
const isBack = (state: GameState) => newOne(state).plan === "wait"
/** Every state until they are back at the desk. */
const wentThere = (from: GameState) =>
  until(world, from, isBack, { latest: 4 * DAY })

describe("who gets the key from the wrong hook", () => {
  const given = handedOut()
  const states = wentThere(given)
  const cameIn = states.find((state) => newOne(state).plan === "inspect")!
  const back = states.at(-1)!

  it("goes to the room of that hook, with the key of another", () => {
    expect(given.keys[FREE]).toEqual({ kind: "guest", id: NEW })
    expect(given.wrongHook).toBeNull()
    expect(newOne(given)).toMatchObject({ plan: "walk", sentTo: THEIRS })
    expect(isInSuite(world, THEIRS, newOne(cameIn).place)).toBe(true)
  })

  it("wakes who sleeps there, who shouts at them", () => {
    for (const guest of theirsIn(cameIn)) {
      expect(guest.doing).toEqual({ upset: 0 })
      expect(reasonsOf(guest, CONFIG)).toContain("strangerCameIn")
    }
    const lines = theirsIn(cameIn).map(({ says }) => says?.line)
    expect(lines).toContain("whoAreYou")
    expect(newOne(cameIn).says?.line).toBe("bedIsTaken")
  })

  it("comes back to the desk without a room, and the key is on its hook", () => {
    expect(newOne(back)).toMatchObject({ room: null, wrong: null })
    expect(newOne(back).sentTo).toBeUndefined()
    expect(reasonsOf(newOne(back), CONFIG)).toEqual(["wrongRoom"])
    expect(back.keys[FREE]).toBe("rack")
    expect(back.wrongHook).toBeNull()
    expect(theirsIn(back)[0].room).toBe(THEIRS)
  })

  it("leaves a state that a save can hold at every step", () => {
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("leaves in the end if nobody comes, and nothing stays behind", () => {
    const isGone = ({ guests }: GameState) =>
      guests.every(({ id }) => id !== NEW)
    const apart = standingAt(back, FREE)
    const gone = until(world, apart, isGone, { latest: 4 * DAY }).at(-1)!
    expect(gone.keys[FREE]).toBe("rack")
    expect(gone.wrongHook).toBeNull()
    const isAsleep = (state: GameState) =>
      theirsIn(state).every(({ doing }) => doing === "sleeping")
    const calm = until(world, gone, isAsleep, { latest: 4 * DAY }).at(-1)!
    expect(stateOf(calm, world)).toBe(calm)
  })

  it("wants to be told sorry, and then another room", () => {
    const near = {
      ...back,
      players: back.players.map((ann) => ({ ...ann, place: world.desk })),
    }
    const talking = tick(world, near, {})
    expect(talking.players[0].talk?.line).toBe("wasInWrongRoom")
  })

  it("goes to a room of their own once told sorry, and handed its key again", () => {
    const near = {
      ...back,
      players: back.players.map((ann) => ({ ...ann, place: world.desk })),
    }
    const answer = (from: GameState, choice: "sorryForThat" | "weHaveRoom") => {
      const isThere = (state: GameState) =>
        toldTo(world, state, "ann")?.choices.includes(choice) === true
      const asked = until(world, from, isThere, { latest: 4 * DAY }).at(-1)!
      return tick(world, asked, { ann: { ...NO_INPUT, choice } })
    }
    const offered = answer(answer(near, "sorryForThat"), "weHaveRoom")
    const inHand: GameState = {
      ...offered,
      keys: { ...offered.keys, [FREE]: { kind: "player", id: "ann" } },
    }
    const given = tick(world, tick(world, inHand, { ann: PRESS }), {})
    expect(newOne(given)).toMatchObject({ plan: "walk", room: FREE })
    expect(newOne(given).sentTo).toBeUndefined()
    const apart = standingAt(given, FREE)
    const isThere = (state: GameState) => newOne(state).plan === "inspect"
    const there = until(world, apart, isThere, { latest: 4 * DAY }).at(-1)!
    expect(isInSuite(world, FREE, newOne(there).place)).toBe(true)
    expect(stateOf(there, world)).toBe(there)
  })

  it("goes to the right room if whoever was there has left meanwhile", () => {
    const alone = handedOut()
    const empty = {
      ...{ ...alone, keys: { ...alone.keys, [THEIRS]: "rack" as const } },
      guests: alone.guests.filter(({ room }) => room !== THEIRS),
    }
    const after = tick(world, empty, {})
    expect(newOne(after)).toMatchObject({ plan: "walk", room: FREE })
    expect(newOne(after).sentTo).toBeUndefined()
  })
})

describe("who has been told the room on the tag", () => {
  /**
   * With the guest asking Ann for a room, who has taken the key meanwhile or not. The one
   * that they had reserved is sold, as only they are told which other they can have.
   */
  const asking = (hasKey: boolean, choice: ChoiceId = "offerInstead") => {
    const { guests, ...state } = hungWrong()
    const [{ doing: _, abed: __, wasHere: ___, ...like }] = guests
    void [_, __, ___]
    const guest: Guest = {
      ...{ ...like, ...awakeSince(MONDAY), id: NEW, cameLater: true },
      ...{ plan: "wait", room: null, place: world.desk, cameOn: 3 },
      ...(choice === "offerInstead" && { reserves: THEIRS }),
    }
    const start: GameState = {
      ...{ ...state, guests: [...guests, guest] },
      arrivals: { ...state.arrivals, came: 1 },
      troubles: {
        ...state.troubles,
        ...(choice === "offerInstead" && {
          reservation: { room: THEIRS, sold: true },
        }),
      },
      players: state.players.map((ann) => ({ ...ann, place: world.desk })),
    }
    const isAsked = (now: GameState) =>
      toldTo(world, now, "ann")?.choices.includes(choice) === true
    const asked = until(world, start, isAsked, { latest: 4 * DAY }).at(-1)!
    return hasKey ? { ...asked, keys: { ...asked.keys, [FREE]: HELD } } : asked
  }
  const HELD = { kind: "player", id: "ann" } as const
  const tell = (state: GameState, choice: ChoiceId = "offerInstead") =>
    tick(world, state, { ann: { ...NO_INPUT, choice } })
  const give = (state: GameState) => {
    const held = { ...state, keys: { ...state.keys, [FREE]: HELD } }
    return tick(world, tick(world, held, { ann: PRESS }), {})
  }

  it.each([
    ["before the key was taken", false],
    ["with it in hand", true],
  ])("goes there, whatever hook its key was on: %s", (_, hasKey) => {
    const told = tell(asking(hasKey))
    expect(told.players[0].said).toMatchObject({ room: FREE })
    expect(told.wrongHook).toEqual({ key: FREE, hook: THEIRS, told: NEW })
    expect(stateOf(told, world)).toBe(told)
    expect(readSave(writeSave(told))).toMatchObject({
      state: { wrongHook: told.wrongHook },
    })
    const given = give(told)
    expect(newOne(given)).toMatchObject({ plan: "walk", room: FREE })
    expect(newOne(given).sentTo).toBeUndefined()
    expect(given.wrongHook).toBeNull()
    expect(stateOf(given, world)).toBe(given)
  })

  it("is only that guest, and only for that room", () => {
    const told = tell(asking(false))
    const wrongHook = { ...told.wrongHook!, told: "guest-9" }
    expect(newOne(give({ ...told, wrongHook }))).toMatchObject({
      sentTo: THEIRS,
    })
  })

  it("is nobody who only hears that there is a room, as that names none", () => {
    const told = tell(asking(false, "weHaveRoom"), "weHaveRoom")
    expect(newOne(told).answer).toBe("given")
    expect(told.wrongHook).toEqual({ key: FREE, hook: THEIRS })
    expect(newOne(give(told))).toMatchObject({ sentTo: THEIRS })
  })
})

describe("who was woken by them", () => {
  const cameIn = wentThere(handedOut()).at(-1)!
  const [theirs] = theirsIn(cameIn)
  const beside = {
    ...cameIn,
    players: cameIn.players.map((ann) => ({
      ...ann,
      place: wayToBed(world, cameIn.doors, THEIRS, theirs.place, CONFIG)!
        .beside,
    })),
  }

  it("doesn't mind who comes to say sorry, which makes up for it", () => {
    const seen = tick(world, beside, {})
    expect(theirsIn(seen)[0].disturbed).toBeUndefined()
    const { tap } = interactionsOf(world, seen, seen.players[0], CONFIG)
    expect(tap).toEqual({ kind: "apologize", guest: theirs.id })
    const pressed = tick(world, seen, { ann: PRESS })
    const sorry = tick(world, pressed, {})
    const [soothed] = theirsIn(sorry)
    expect(reasonsOf(soothed, CONFIG)).not.toContain("strangerCameIn")
    expect(starsOf(soothed, CONFIG)).toBeGreaterThan(starsOf(theirs, CONFIG))
    expect(soothed.says?.line).toBe("acceptsSorry")
    expect(sorry.players[0].said?.choice).toBe("sorryForThat")
    expect(stateOf(sorry, world)).toBe(sorry)
  })
})

it("can be tried out from shortly before somebody checks out in a hurry", () => {
  const event = "wrong-hook"
  const start = laterDay(world, { seed: 1, players: ["ann"], event })
  expect(stateOf(start, world)).toBe(start)
  expect(start.wrongHook).toBeNull()
  const isWrong = (state: GameState) => state.wrongHook !== null
  const latest = minutesOf(start) + 6 * HOUR
  const after = until(world, start, isWrong, { latest }).at(-1)!
  expect(stateOf(after, world)).toBe(after)
})
