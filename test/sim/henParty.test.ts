import { describe, expect, it } from "vitest"
import { priceFor } from "@/src/sim/booked"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { litterIn } from "@/src/sim/litter"
import { askToHush } from "@/src/sim/singing"
import type { GameState } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { isOn, middleOf, roomAt } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import {
  bookedIn,
  everyDay,
  dayOfBooking,
  evening,
  lodger,
  movedIn,
  ROOMS,
  run,
  taken,
  when,
} from "./bookingCalls"
import { DAY, HOUR, minutesOf } from "./saturday"
import { guestOf } from "./states"

/** With small things counted one by one, as these guests have others to tell of. */
const EACH = { ...CONFIG, smallThings: { perStar: 1 } }

const HENS = "henParty"
const hens = CONFIG.bookings.callers[HENS]
/** The first door of the hallway, which is past nobody else's. */
const THEIRS = "room-1"
const NEXT = "room-2"

describe("the hen party", () => {
  it("asks for one room for three, and pays three times its price", () => {
    const called = taken(evening(), { config: everyDay(HENS) })
    expect(called.players[0].talk?.line).toBe("hensAsk")
    for (const room of ROOMS)
      expect(priceFor(evening(), HENS, room, CONFIG)).toBe(
        3 * CONFIG.roomPrices[room],
      )
  })

  it("has one of them stand at the desk for all three, who says so", () => {
    const start = dayOfBooking(HENS, THEIRS)
    const empty = { ...start, keys: { ...start.keys, [THEIRS]: "rack" } }
    const told = when(
      empty as GameState,
      (state) => (toldTo(world, state, "ann")?.choices.length ?? 0) > 0,
    )
    expect(toldTo(world, told, "ann")!.line).toBe("hensArrive")
    expect(told.guests).toHaveLength(1)
  })
})

/** A night on which others sleep in the other rooms, from when they go out. */
const others = ROOMS.filter((room) => room !== THEIRS).map((room) =>
  lodger(room, 2, 4),
)
const settled = movedIn(HENS, THEIRS, others)
const isOut = (state: GameState) => bookedIn(state)?.plan === "out"
const goesOut = when(settled, isOut, { within: 14 * HOUR })
const withSinging = (percent: number): Config => ({
  ...CONFIG,
  bookings: {
    ...CONFIG.bookings,
    callers: {
      ...CONFIG.bookings.callers,
      [HENS]: {
        ...hens,
        sings: {
          ...hens.sings!,
          wakes: { loudly: percent, softly: percent },
        },
      },
    },
  },
})
const isHome = (state: GameState) => {
  const { plan, place } = bookedIn(state)!
  return plan === "stay" && roomAt(world, place) === THEIRS
}
const comesHome = (percent: number) =>
  run(goesOut, isHome, {
    ...{ config: withSinging(percent), within: 10 * HOUR },
  })!

describe("the night of the hen party", () => {
  const night = comesHome(100)

  it("begins on the day they come, and ends long after midnight", () => {
    const { atLatest } = CONFIG.purposes.party
    expect(minutesOf(goesOut) - 2 * DAY).toBeLessThan(atLatest + HOUR)
    expect(minutesOf(night.at(-1)!) - 3 * DAY).toBeGreaterThan(HOUR - 1)
    const sung = night.some((state) => {
      const says = bookedIn(state)!.says
      return says && DIALOGUE[says.line].sung
    })
    expect(sung).toBe(true)
    expect(bookedIn(night.at(-1)!)!.hungover).toBe(true)
  })

  it("wakes who sleeps next door, though they pass by no door", () => {
    const last = night.at(-1)!
    expect(guestOf(last, `in-${NEXT}`).heardSinging).toBe(true)
    // But not at the far end of the hallway
    expect(guestOf(last, "in-room-5").heardSinging).toBeUndefined()
  })

  it("costs those stars, as any song does, and once at most", () => {
    const [before, after] = [goesOut, night.at(-1)!].map((state) =>
      happinessOf(guestOf(state, `in-${NEXT}`), EACH),
    )
    expect(after).toBe(before + CONFIG.stars.heardSinging)
  })

  it("wakes nobody if they are lucky, or have been asked to keep it down", () => {
    const wokeIn = (states: readonly GameState[]) =>
      states.at(-1)!.guests.filter(({ heardSinging }) => heardSinging)
    expect(wokeIn(comesHome(0))).toEqual([])
    const singing = night.find((state) => bookedIn(state)!.says)!
    const { id } = bookedIn(singing)!
    const guests = askToHush(
      singing.guests.map((guest) =>
        guest.id === id
          ? { ...guest, tipsy: { voice: "loudly" as const } }
          : guest,
      ),
      { kind: "hush", guest: id },
      singing.step,
    )
    const hushed = run({ ...singing, guests }, isHome, {
      ...{ config: withSinging(100), within: 10 * HOUR },
    })!
    expect(wokeIn(hushed)).toEqual([])
  })

  it("is one that a save can have", () => {
    const some = night.filter((_, i) => i % 400 === 0)
    for (const state of [...some, night.at(-1)!])
      expect(stateOf(state, world)).toBe(state)
  })

  it("wakes them more surely than one who sings alone", () => {
    const { wakes } = CONFIG.singing
    expect(hens.sings!.wakes.loudly).toBeGreaterThan(wakes.loudly)
    expect(hens.sings!.wakes.softly).toBeGreaterThan(wakes.softly)
  })

  describe("and the morning after it", () => {
    const morning = when(
      night.at(-1)!,
      (state) => bookedIn(state)!.plan === "checkOut",
      { within: 12 * HOUR },
    )
    const isMudIn = ({ mud }: GameState, room: string) =>
      mud.filter((patch) => isOn(middleOf(patch), world.rooms[room]))

    it("they leave a ruin, more than anybody else does", () => {
      const lies = litterIn(world, morning, THEIRS, CONFIG)
      const { othersLeft } = CONFIG.makingUp
      expect(lies.length).toBeGreaterThanOrEqual(othersLeft.later.to)
      expect(isMudIn(morning, THEIRS).length).toBeGreaterThan(0)
      const [bed] = world.rooms[THEIRS].fixtures
      expect(morning.fixtures[bed.id].linen).toBe("used")
      expect(stateOf(morning, world)).toBe(morning)
    })

    it("they still pay for all three, by their stars", () => {
      const gone = when(morning, ({ payments }) => payments.length > 0)
      const [paid] = gone.payments
      expect(paid.fullPrice).toBe(priceFor(settled, HENS, THEIRS, CONFIG))
    })
  })
})
