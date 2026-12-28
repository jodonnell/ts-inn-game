import { describe, expect, it } from "vitest"
import { afternoonInTown, nightInTown } from "@/src/game/sim/begin"
import { stateOf } from "@/src/game/sim/check"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { openingInTown, SKIP_OPENING } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { clockAt } from "@/src/sim/clock"
import { doorOf, shutDoorsBetween } from "@/src/sim/doors"
import { isFireLow } from "@/src/sim/fire"
import { generatorIn, isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import { after, atTime, until } from "./days"

/* What a new game with a town opens with, until the first morning: see opening.ts. */

const SEED = 5
const begin = (players: readonly string[]) =>
  openingInTown(innWorld, { seed: SEED, players })
const alone = begin(["ann"])
const together = begin(["ann", "bob"])

const asking = { ...NO_INPUT, choice: SKIP_OPENING }
const step = (state: WholeState, inputs: Inputs) =>
  tick(innWorld, state, inputs)

describe.each([
  ["ann", alone],
  ["ann and bob", together],
])("the opening for %s", (_, begun) => {
  it("is a whole game, in an inn without power", () => {
    expect(begun.town!.opening).toBeDefined()
    expect(isPowerOut(begun)).toBe(true)
    expect(stateOf(begun, innWorld)).not.toBeNull()
    expect(stateOf(after(begun, 200), innWorld)).not.toBeNull()
  })

  it("comes before the first morning", () => {
    const { players } = begun
    const morning = firstMorning(innWorld, {
      ...{ seed: SEED, players: players.map(({ id }) => id) },
    })
    expect(begun.step).toBeLessThan(morning.step)
  })

  it("has nobody come, go or call, however long it takes", () => {
    const later = after(begun, 1500)
    expect(later.guests).toEqual(begun.guests)
    expect(later.phone).toEqual(begun.phone)
  })
})

describe("skipping the opening", () => {
  it("leads to the first morning at once, for who plays alone", () => {
    const morning = step(after(alone, 30), { ann: asking })
    expect(morning).toEqual(
      firstMorning(innWorld, { seed: SEED, players: ["ann"] }),
    )
    expect(morning.town).not.toHaveProperty("opening")
  })

  it("takes both of two, who needn't ask at once", () => {
    const one = step(together, { ann: asking })
    expect(one.town!.opening!.skips).toEqual(["ann"])
    expect(stateOf(one, innWorld)).not.toBeNull()
    const still = step(after(one, 40), { ann: asking })
    expect(still.town!.opening!.skips).toEqual(["ann"])
    const both = step(still, { bob: asking })
    expect(both).toEqual(
      firstMorning(innWorld, { seed: SEED, players: ["ann", "bob"] }),
    )
  })

  it("doesn't wait for who has left", () => {
    const away = { ...NO_INPUT, away: "forGood" as const }
    const one = step(together, { ann: asking, bob: away })
    expect(one.town).not.toHaveProperty("opening")
  })

  it("never has the moment go back, however late it is", () => {
    const late = { ...alone, ahead: 1_000_000 }
    const morning = step(late, { ann: asking })
    expect(momentOf(morning)).toBeGreaterThan(momentOf(late))
    expect(stateOf(morning, innWorld)).not.toBeNull()
  })
})

it("is in no other way to begin", () => {
  const options = { seed: SEED, players: ["ann"] }
  for (const state of [
    afternoonInTown(innWorld, options),
    nightInTown(innWorld, options),
    firstMorning(innWorld, options),
  ])
    expect(state.town).not.toHaveProperty("opening")
})

const walking = { ...NO_INPUT, moveX: 1 as const, interactPressed: true }
const isSeeking = ({ town }: WholeState) => town!.opening?.at === "seeks"

describe("waking up in the dark", () => {
  it("has all lie there until their eyes are open, whatever they press", () => {
    let now = together
    while (now.town!.opening!.at === "wakes") {
      expect(now.players.map(({ place }) => place)).toEqual(
        together.players.map(({ place }) => place),
      )
      now = step(now, { ann: walking, bob: walking })
    }
    expect(isSeeking(now)).toBe(true)
    expect((momentOf(now) - momentOf(together)) / 20).toBeLessThan(10)
    const later = after(now, 20, { ann: walking })
    expect(later.players[0].place).not.toEqual(together.players[0].place)
  })

  it("is in the manager's room, each beside a bed of their own", () => {
    const [ann, bob] = together.players
    expect(ann.place).not.toEqual(bob.place)
    for (const { place } of [ann, bob])
      expect(roomAt(innWorld, place)).toBe("manager-room")
  })

  it("has every door open on the way to the generator, and those of guests shut", () => {
    const { room } = generatorIn(innWorld)!
    const { doors } = alone
    expect(shutDoorsBetween(innWorld, doors, "manager-room", room)).toBe(0)
    for (const each of Object.keys(innWorld.guestRooms))
      expect(doors[doorOf(innWorld, each)!.id]).toBe(false)
  })

  it("has no fire to see by", () => {
    expect(isFireLow(alone, TOWN_CONFIG)).toBe(true)
  })

  it("keeps the inn dark and everybody up, however long it takes", () => {
    const seeking = until(alone, isSeeking)
    for (const minute of [OPENING.begins, OPENING.until - 2]) {
      let now = atTime(seeking, minute)
      const began = momentOf(now)
      for (let i = 1; i <= 60; i += 1) {
        now = step(now, {})
        expect(momentOf(now)).toBe(began + i)
        expect(clockAt(now.step, TOWN_CONFIG).night).toBe(1)
      }
      expect(isPowerOut(now)).toBe(true)
      expect(now.players[0].inBed).toBeUndefined()
      expect(stateOf(now, innWorld)).not.toBeNull()
    }
  })
})
