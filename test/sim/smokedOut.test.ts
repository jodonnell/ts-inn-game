import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { beginSmoke } from "@/src/sim/smoke"
import { IN_STREET, LEAVING } from "@/src/sim/smokedOut"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { isInStreet, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, until } from "./saturday"

const { smoke: rules } = CONFIG
const NIGHT = fridayNight(world)
const DOOR = frontDoorOf(world)!.id
const LATEST = DAY + 12 * HOUR

/** Early on a day, everybody still in bed for days on, and smoke about to drive them out. */
const smoky = (change: Partial<GameState> = {}): GameState => {
  const early = at(NIGHT, DAY + 6 * HOUR)
  const guests = NIGHT.guests.map((guest) => ({
    ...{ ...guest, checksOut: 6, alarm: 6 * DAY + 9 * HOUR },
  }))
  const begun = beginSmoke(world, { ...early, guests }, CONFIG)
  const smoke = { ...begun.smoke!, thick: rules.drivesOut - 5 }
  return { ...begun, smoke, ...change }
}
const areAll =
  (is: (guest: Guest) => boolean) =>
  ({ guests }: GameState) =>
    guests.every(is)
const isOutside = ({ plan }: Guest) => plan === "outside"
const isIn = ({ plan }: Guest) => plan === "stay"

const flight = until(world, smoky(), areAll(isOutside), { latest: LATEST })
const outside = flight.at(-1)!

describe("guests whom the smoke drives out", () => {
  it("get up as it is thick enough, and walk out to the street", () => {
    expect(areAll(isIn)(flight[0])).toBe(true)
    const goes = flight.find(({ guests }) =>
      guests.some(({ plan }) => plan === "getOut"),
    )!
    expect(goes.smoke!.thick).toBeGreaterThanOrEqual(rules.drivesOut)
    const places = outside.guests.map(({ place }) => place)
    expect(places.every((place) => isInStreet(world, place))).toBe(true)
    expect(new Set(places.map(({ x, y }) => `${x} ${y}`)).size).toBe(
      places.length,
    )
  })

  it("are in their pajamas, if they were in bed, and mind it once a stay", () => {
    for (const guest of outside.guests) {
      expect(guest.smokedOut).toBe("inPajamas")
      expect(stayOf(guest)?.reasons).toContain("smokedOut")
    }
  })

  it("shout about it, on their way and out there", () => {
    const later = until(world, outside, ({ step }) => step > outside.step + 400)
    const said = [...flight, ...later].flatMap(({ guests }) =>
      guests.flatMap(({ says }) => says?.line ?? []),
    )
    for (const lines of [LEAVING, IN_STREET])
      expect(
        lines.filter((line) => said.includes(line)).length,
      ).toBeGreaterThan(1)
  })

  it("come back in once it has gone, to go on as before", () => {
    const airy = { ...outside, doors: { ...outside.doors, [DOOR]: true } }
    const { work: _, ...smoke } = airy.smoke!
    void _
    const home = until(world, { ...airy, smoke }, areAll(isIn), {
      latest: LATEST,
    })
    const goesIn = home.find(({ guests }) =>
      guests.some(({ plan }) => plan === "goIn"),
    )!
    expect(goesIn.smoke?.thick ?? 0).toBeLessThanOrEqual(rules.letsIn)
    for (const { place, room } of home.at(-1)!.guests)
      expect(roomAt(world, place)).toBe(room)
  })

  it("are all back in by themselves, if nobody ever sees to it", () => {
    const nobody = { ...outside, players: NIGHT.players }
    const over = until(world, nobody, ({ smoke }) => smoke === null, {
      latest: LATEST,
    }).at(-1)!
    const home = until(world, over, areAll(isIn), { latest: LATEST })
    expect(home.at(-1)!.smoke).toBeNull()
  })

  it("are left in peace by a little smoke", () => {
    const smoke = { ...smoky().smoke!, thick: 10 }
    const doors = { ...NIGHT.doors, [DOOR]: true }
    let state = smoky({ smoke, doors })
    for (let i = 0; i < 100; i += 1) state = tick(world, state, {})
    expect(areAll(({ plan }) => plan === "stay")(state)).toBe(true)
    expect(state.guests.some(({ smokedOut }) => smokedOut)).toBe(false)
  })

  it("get up from their seat for it too, and are dressed then", () => {
    const [first, ...others] = smoky().guests
    const [seat] = world.seats
    const { abed: _, ...up } = first
    void _
    const sits: Guest = {
      ...{ ...up, plan: "sit", doing: "sitting", place: seat.down },
      ...{ seat: seat.id, busyUntil: 2 * DAY, decided: 1 },
      tired: { ...first.tired, isFalling: false },
    }
    const start = smoky({ guests: [sits, ...others] })
    expect(stateOf(start, world)).toBe(start)
    const goes = until(world, start, ({ guests }) => isOutside(guests[0]), {
      latest: LATEST,
    }).at(-1)!
    expect(goes.guests[0]).toMatchObject({ smokedOut: "dressed" })
    expect(goes.guests[0]).not.toHaveProperty("seat")
  })

  it("can be saved at any moment of it", () => {
    for (const state of flight.filter((_, i) => i % 25 === 0)) {
      expect(stateOf(state, world)).toBe(state)
    }
    expect(readSave(writeSave(outside), { world })).toMatchObject({ ok: true })
  })
})

it("has whoever is nearest say where the smoke comes from", () => {
  const start = smoky({ smoke: { since: smoky().step, thick: 0, work: 0 } })
  const said = until(world, start, ({ players }) => Boolean(players[0].said), {
    latest: LATEST,
  }).at(-1)!
  expect(said.players[0].said?.choice).toBe("theChimney")
})
