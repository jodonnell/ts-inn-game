import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { OWNER } from "@/src/sim/shoe"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { interactionsOf } from "@/src/sim/interaction"
import { askedAt } from "./heard"
import { at, DAY, minutesOf } from "./saturday"
import {
  BY_PHONE,
  BY_WARDROBE,
  beforeShoe,
  isRinging,
  playUntil,
  RINGS_AT,
  ROOM,
  SHOE,
  toldOf,
  step,
} from "./shoeDay"
import { playerOf, PRESS } from "./states"

const { shoe: rules } = CONFIG.troubles

const ringing = playUntil(beforeShoe(), isRinging)
const taken = step(ringing, { ann: PRESS })
const isTold = ({ shoe }: GameState) => shoe?.told !== undefined
const told = playUntil(taken, isTold)

describe("the call about a shoe", () => {
  it("is drawn for some later days on which nothing else goes wrong", () => {
    let state = createGame(world, { seed: 1, players: ["ann"] })
    const days = Array.from({ length: 200 }, (_, i) => i)
    const drawn = days.map((day) => {
      const morning = at(state, day * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state.troubles
    })
    const shoes = drawn.filter(({ shoeAt }) => shoeAt !== undefined)
    const share = (100 * shoes.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.5)
    expect(share).toBeLessThan(rules.percent * 1.5)
    for (const { day, shoeAt, rain, mouseAt } of shoes) {
      expect(day).toBeGreaterThanOrEqual(CONFIG.troubles.fromDay)
      expect(rain ?? mouseAt).toBeUndefined()
      expect(shoeAt! - day * DAY).toBeGreaterThanOrEqual(rules.comes.from)
      expect(shoeAt! - day * DAY).toBeLessThan(rules.comes.to)
    }
  })

  it("rings at the desk at its time, about one in the wardrobe of a taken room", () => {
    expect(minutesOf(ringing)).toBeGreaterThanOrEqual(RINGS_AT)
    expect(ringing.phone.rings).toEqual({ by: OWNER, since: ringing.step })
    expect(ringing.shoe?.id).toBe(SHOE)
    expect(stateOf(ringing, world)).toBe(ringing)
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
    const elsewhere = { ...told.troubles, shoeAt: RINGS_AT + DAY }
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
