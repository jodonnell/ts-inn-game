import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { OWNER, ownerAt, roomOfShoe } from "@/src/sim/shoe"
import { moneyOf } from "@/src/sim/money"
import { stepShoe } from "@/src/sim/stepShoe"
import type { GameState } from "@/src/sim/state"
import { doorOf } from "@/src/sim/doors"
import { middleOf, roomAt } from "@/src/sim/world"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { askedAt } from "./heard"
import { DAY, minutesOf } from "./saturday"
import {
  BY_PHONE,
  BY_WARDROBE,
  beforeShoe,
  beside,
  isRinging,
  placed,
  playUntil,
  RINGS_AT,
  ROOM,
  SHOE,
  toldOf,
  step,
} from "./shoeDay"
import { playerOf, PRESS } from "./states"

const { shoe: rules } = CONFIG

const ringing = playUntil(beforeShoe(), isRinging)
const taken = step(ringing, { ann: PRESS })
const isTold = ({ shoe }: GameState) => shoe?.told !== undefined
const told = playUntil(taken, isTold)

describe("a game to try the shoe out", () => {
  it.each([1, 2, 3, 4])(
    "has a former guest ring about one in a room that others have: game %i",
    (seed) => {
      const options = { seed, players: ["ann"], event: "shoe" }
      const begun = laterDay(world, options)
      expect(stateOf(begun, world)).toBe(begun)
      expect(begun.shoe).toBeNull()
      const [{ guest: former }] = begun.payments
      expect(begun.guests.map(({ id }) => id)).not.toContain(former)
      const rings = playUntil(begun, ({ phone }) => phone.rings?.by === OWNER)
      const { id } = rings.shoe!
      expect(rings.litter[id]).toEqual({ kind: "putAway" })
      const room = roomOfShoe(world, id)
      expect(rings.guests.map((guest) => guest.room)).toContain(room)
      expect(stateOf(rings, world)).toBe(rings)
    },
  )
})

describe("the call about a shoe", () => {
  it("rings at the desk at its time, about one in the wardrobe of a taken room", () => {
    expect(minutesOf(ringing)).toBeGreaterThanOrEqual(RINGS_AT)
    expect(ringing.phone.rings).toEqual({ by: OWNER, since: ringing.step })
    expect(ringing.shoe?.id).toBe(SHOE)
    expect(stateOf(ringing, world)).toBe(ringing)
  })

  it("waits while a guest has the phone to their ear, as Edgar does", () => {
    const { rings: _, ...silent } = ringing.phone
    void _
    const free: GameState = { ...ringing, phone: silent }
    const isRungIn = (state: GameState) =>
      stepShoe(world, free, state, CONFIG).phone?.rings !== undefined
    expect(isRungIn(free)).toBe(true)
    const onCall = { by: "somebody", what: "towel", since: 0 } as const
    const guests = free.guests.map((guest) => ({ ...guest, onCall }))
    expect(isRungIn({ ...free, guests })).toBe(false)
  })

  it("is about a room without a guest if nobody stays", () => {
    const empty = beforeShoe()
    const none = {
      ...{ ...empty, guests: [] },
      keys: { ...empty.keys, [ROOM]: "rack" },
    } as const
    expect(playUntil(none, isRinging).shoe).toBeDefined()
  })

  it("tells what is missing to who takes it, and is over after an answer", () => {
    const { talk } = playerOf(taken)
    expect(talk).toEqual({
      ...{ guest: OWNER, line: "leftShoe", since: taken.step },
    })
    expect(told.step).toBe(askedAt("leftShoe", talk!.since))
    expect(stateOf(told, world)).toBe(told)
    const input = { ...NO_INPUT, choice: "lookForShoe" } as const
    const answered = step(told, { ann: input })
    expect(playerOf(answered).talk?.line).toBe("comesForShoe")
    const over = playUntil(answered, (state) => !playerOf(state).talk)
    expect(over.shoe).toEqual(told.shoe)
    expect(over.phone.rings).toBeUndefined()
  })

  it("counts as heard once it has been said, and hangs up without an answer", () => {
    const over = playUntil(told, (state) => !playerOf(state).talk)
    expect(over.step - told.step).toBeLessThanOrEqual(
      stepsIn(CONFIG.phone.answerWithin, CONFIG) + 1,
    )
    expect(over.shoe?.told).toBe(told.step)
  })

  it("comes again if nobody takes it, and at last no more", () => {
    let state = beforeShoe({ ann: world.rooms.hallway.markers["room-2-door"] })
    const calls: number[] = []
    let was = false
    state = playUntil(state, (now) => {
      if (isRinging(now) && !was) calls.push(now.step)
      was = isRinging(now)
      expect(stateOf(now, world)).toBe(now)
      return calls.length > 0 && !now.shoe
    })
    expect(calls).toHaveLength(rules.tries)
    expect(isRinging(state)).toBe(false)
  })

  it("comes again if they hang up before it is said", () => {
    const away = { ...NO_INPUT, away: "forGood" } as const
    const both = playUntil(
      beforeShoe({ ann: BY_PHONE, bob: BY_PHONE }),
      isRinging,
    )
    const cut = step(step(both, { ann: PRESS }), { ann: away })
    expect(isTold(cut)).toBe(false)
    const again = playUntil(cut, isRinging)
    expect(again.phone.rings!.by).toBe(OWNER)
    expect(again.shoe?.told).toBeUndefined()
  })

  it("is kept by a save, and must be about a shoe of this inn", () => {
    const read = readSave(writeSave(told), { world })
    expect(read).toMatchObject({ ok: true, state: { shoe: told.shoe } })
    const { shoe } = told
    for (const wrong of [
      { ...shoe!, id: "no such shoe" },
      { ...shoe!, told: told.step + 1 },
    ])
      expect(stateOf({ ...told, shoe: wrong }, world)).toBeNull()
    const due = [{ id: "shoe", at: RINGS_AT + DAY }]
    const elsewhere = { ...told.troubles, due }
    expect(stateOf({ ...told, troubles: elsewhere }, world)).toBeNull()
  })
})

const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap

describe("the shoe in the wardrobe", () => {
  const there = beforeShoe({ ann: BY_WARDROBE, bob: BY_WARDROBE })
  const wanted = toldOf(there)

  it("is only for who has been told of it", () => {
    expect(tapOf(there)?.kind).not.toBe("takeShoe")
    expect(tapOf(wanted)).toEqual({ kind: "takeShoe", id: SHOE, room: ROOM })
  })

  it("is taken with E by one of two, and can be put back", () => {
    const taken = step(wanted, { ann: PRESS, bob: PRESS })
    expect(taken.litter[SHOE]).toEqual({ kind: "carried", by: "ann" })
    expect(stateOf(taken, world)).toBe(taken)
    expect(tapOf(taken, "bob")?.kind).not.toBe("takeShoe")
    expect(tapOf(taken)?.kind).toBe("tidyAway")
    const back = step(step(taken), { ann: PRESS })
    expect(back.litter[SHOE]).toEqual({ kind: "putAway" })
  })

  it("stays there while one has something else in hand", () => {
    const bags = { "bag-room-2-1": { kind: "carried", by: "ann" } } as const
    expect(tapOf({ ...wanted, bags })?.kind).not.toBe("takeShoe")
  })
})

const ownerIn = (state: GameState) => ownerAt(world, state, CONFIG)
/** They stand and wait, and don't walk any more. */
const isWaiting = (state: GameState) => state.shoe?.says?.line === "cameForShoe"

describe("whose shoe it is", () => {
  const indoors = toldOf(beforeShoe())
  const waiting = playUntil(indoors, isWaiting)
  const at = ownerIn(waiting)!
  const outside = placed(waiting, beside(at))
  const withShoe: GameState = {
    ...outside,
    litter: { ...outside.litter, [SHOE]: { kind: "carried", by: "ann" } },
  }

  it("comes along the street after a while, and waits out front", () => {
    expect(ownerIn(indoors)).toBeNull()
    const first = playUntil(indoors, (state) => ownerIn(state) !== null)
    const passed = minutesOf(first) - minutesOf(indoors)
    expect(Math.abs(passed - rules.comesAfter)).toBeLessThan(2)
    const street = roomAt(world, world.wayOut!)
    expect(roomAt(world, ownerIn(first)!)).toBe(street)
    expect(roomAt(world, at)).toBe(street)
    expect(ownerIn(step(waiting))).toEqual(at)
    expect(stateOf(waiting, world)).toBe(waiting)
  })

  it("gets it from who has it in hand, once, and pays for it", () => {
    expect(tapOf(withShoe)).toEqual({ kind: "giveShoe", id: SHOE })
    const given = step(withShoe, { ann: PRESS })
    expect(moneyOf(given)).toBe(moneyOf(withShoe) + rules.tip)
    expect(given.litter[SHOE]).toEqual({ kind: "putAway" })
    expect(playerOf(given).said?.choice).toBe("hereIsShoe")
    expect(stateOf(given, world)).toBe(given)
    const again = step(step(given), { ann: PRESS })
    expect(moneyOf(again)).toBe(moneyOf(given))
    expect(readSave(writeSave(given), { world })).toMatchObject({
      ...{ ok: true, state: { rewards: given.rewards } },
    })
    // Then they walk off, and it is all over.
    const over = playUntil(given, ({ shoe }) => !shoe)
    expect(moneyOf(over)).toBe(moneyOf(given))
  })

  it("waits longer if asked to, by somebody without it, and once", () => {
    expect(tapOf(outside)).toEqual({ kind: "askToWait" })
    const asked = step(outside, { ann: PRESS })
    expect(playerOf(asked).said?.choice).toBe("shoeIsComing")
    expect(stateOf(asked, world)).toBe(asked)
    expect(tapOf(asked)?.kind).not.toBe("askToWait")
    const leaves = (state: GameState) =>
      playUntil(state, ({ shoe }) => shoe?.left !== undefined).step
    const longer = leaves(asked) - leaves(outside)
    expect(longer).toBe(stepsIn(rules.waitsLonger, CONFIG))
  })

  it("leaves without it in the end, and pays nothing", () => {
    const over = playUntil(waiting, ({ shoe }) => !shoe)
    expect(moneyOf(over)).toBe(moneyOf(waiting))
    expect(minutesOf(over)).toBeLessThan(
      (Math.floor(RINGS_AT / DAY) * 24 + 20) * 60,
    )
    const late = playUntil(withShoe, ({ shoe }) => !shoe)
    expect(tapOf(late)?.kind).not.toBe("giveShoe")
  })

  it("is reached from the street only", () => {
    const inside = placed(withShoe, world.rooms.lobby.markers["front-door"])
    expect(tapOf(inside)?.kind).not.toBe("giveShoe")
  })
})

describe("the guest whose room it is in", () => {
  /** Ann has just walked in on them as they read, and stands by them. */
  const walkedIn = (start: GameState) => {
    const door = doorOf(world, ROOM)!
    // In the hallway, right before the doorway
    const doorstep = { ...middleOf(door), y: door.doorway!.y - 1 }
    const doors = { ...start.doors, [door.id]: true }
    const outside = placed({ ...start, doors }, doorstep)
    const isStartled = (state: GameState) => isUpset(guestIn(state).doing)
    const input = { ann: { ...NO_INPUT, moveY: 1 } } as const
    const startled = playUntil(outside, isStartled, input, 60)
    return placed(startled, beside(guestIn(startled).place))
  }
  const guestIn = ({ guests }: GameState) =>
    guests.find(({ room }) => room === ROOM)!
  const quiet = beforeShoe({ ann: BY_WARDROBE })

  it("minds who walks in on them, but forgives who says what it is for", () => {
    const upset = walkedIn(toldOf(quiet))
    const guest = guestIn(upset)
    expect(isUpset(guest.doing)).toBe(true)
    expect(guest.disturbed).toBe(true)
    expect(tapOf(upset)).toEqual({ kind: "apologizeForShoe", guest: guest.id })
    const sorry = step(upset, { ann: PRESS })
    expect(playerOf(sorry).said?.choice).toBe("sorryForShoe")
    expect(guestIn(sorry).disturbed).toBeUndefined()
    expect(isUpset(guestIn(sorry).doing)).toBe(false)
    expect(guestIn(sorry).says?.line).toBe("forgivesForShoe")
    expect(stateOf(sorry, world)).toBe(sorry)
    expect(tapOf(sorry)?.kind).not.toBe("apologizeForShoe")
    // They stay calm while the player looks for it.
    const later = playUntil(sorry, ({ step }) => step > sorry.step + 200)
    expect(isUpset(guestIn(later).doing)).toBe(false)
  })

  it("isn't told so with the shoe in hand any less, and nowhere else", () => {
    const upset = walkedIn(toldOf(quiet))
    const litter = {
      ...upset.litter,
      [SHOE]: { kind: "carried", by: "ann" },
    } as const
    expect(tapOf({ ...upset, litter })?.kind).toBe("apologizeForShoe")
    expect(tapOf(walkedIn(quiet))?.kind).not.toBe("apologizeForShoe")
  })
})
