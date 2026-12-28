import { describe, expect, it } from "vitest"
import { afternoonInTown, nightInTown } from "@/src/game/sim/begin"
import { stateOf } from "@/src/game/sim/check"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { atNight, openingInTown, SKIP_OPENING } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import { blackoutOf } from "@/src/sim/blackout"
import { clockAt } from "@/src/sim/clock"
import { doorOf, shutDoorsBetween } from "@/src/sim/doors"
import { isFireLow } from "@/src/sim/fire"
import { generatorIn, isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { isOn, roomAt } from "@/src/sim/world"
import { after } from "./days"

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

  it("doesn't start the clock, which only the first morning does", () => {
    const later = after(begun, 300)
    expect(later.step).toBe(0)
    expect(momentOf(later)).toBe(momentOf(begun) + 300)
    const players = begun.players.map(({ id }) => id)
    expect(firstMorning(innWorld, { seed: SEED, players }).step).toBe(0)
  })

  it("is drawn in the night, with the power out for long", () => {
    const muchLater = { ...begun, ahead: 1_000_000 }
    for (const each of [begun, after(begun, 300), muchLater]) {
      const drawn = atNight(innWorld, each)
      expect(clockAt(drawn.step, TOWN_CONFIG).night).toBe(1)
      expect(isFireLow(drawn, TOWN_CONFIG)).toBe(true)
      expect(isPowerOut(drawn)).toBe(true)
      expect(blackoutOf(drawn, TOWN_CONFIG)).toBeNull()
    }
    const [one, next] = [begun, after(begun, 1)].map((each) =>
      atNight(innWorld, each),
    )
    expect(next.step).toBe(one.step + 1)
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
    expect({ ...morning, ahead: undefined }).toEqual(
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
    expect({ ...both, ahead: undefined }).toEqual(
      firstMorning(innWorld, { seed: SEED, players: ["ann", "bob"] }),
    )
  })

  it("doesn't wait for who has left", () => {
    const away = { ...NO_INPUT, away: "forGood" as const }
    const one = step(together, { ann: asking, bob: away })
    expect(one.town).not.toHaveProperty("opening")
  })

  it("waits for who is only out of touch for a moment", () => {
    const away = { ...NO_INPUT, away: "briefly" as const }
    const one = step(together, { ann: asking, bob: away })
    expect(one.town!.opening!.skips).toEqual(["ann"])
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

  it("is drawn as if they lay in bed, until their eyes are shut again", () => {
    const lying = ({ players }: WholeState) =>
      players.filter(({ inBed }) => inBed !== undefined).length
    expect(lying(atNight(innWorld, together))).toBe(2)
    const beds = innWorld.rooms["manager-room"].furniture
    for (const { place } of atNight(innWorld, together).players)
      expect(beds.some((each) => isOn(place, each))).toBe(true)
    const awake = after(together, OPENING.wakes)
    expect(isSeeking(awake)).toBe(true)
    expect(lying(atNight(innWorld, awake))).toBe(0)
    expect(lying(atNight(innWorld, after(together, OPENING.wakes - 10)))).toBe(
      0,
    )
  })

  it("has every door open on the way to the generator, and those of guests shut", () => {
    const { room } = generatorIn(innWorld)!
    const { doors } = alone
    expect(shutDoorsBetween(innWorld, doors, "manager-room", room)).toBe(0)
    for (const each of Object.keys(innWorld.guestRooms))
      expect(doors[doorOf(innWorld, each)!.id]).toBe(false)
  })
})
