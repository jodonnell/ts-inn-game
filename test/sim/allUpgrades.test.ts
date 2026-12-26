import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedIdOf } from "@/src/sim/betterBeds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { DAY, fridayNight, HOUR, minutesOf } from "./saturday"

/*
 * An inn that has bought all there is, for a day and a night with nobody at the desk: what
 * each thing does must go together with what all others do.
 */

/** With new guests to come, and all that the shop has ever sold */
const start = (seed: number): GameState => {
  const night = fridayNight(world, { seed })
  return {
    ...night,
    innOwns: [
      ...innItemsIn(CONFIG),
      ...Object.keys(world.guestRooms).map(bedIdOf),
    ],
    ...{ kitchen: { opensOn: 0 }, bar: { opensOn: 0 } },
    arrivals: { day: 0, came: 0, due: [] },
    players: night.players.map((each) => ({
      ...{ ...each, owns: itemsIn(CONFIG) },
      place: world.desk,
    })),
  }
}

it.each([1, 2])("goes on for a day with all upgrades, seed %i", (seed) => {
  let state = start(seed)
  const seen = { cat: false, wrappers: false, karaoke: false, parrot: false }
  const until = 2 * DAY + 6 * HOUR
  for (let i = 0; minutesOf(state) < until; i += 1) {
    state = tick(world, state, {})
    seen.cat ||= state.cat?.on !== undefined
    seen.wrappers ||= state.guests.some(({ snack }) => snack?.left)
    seen.karaoke ||= state.guests.some(({ heardKaraoke }) => heardKaraoke)
    seen.parrot ||= state.parrot !== undefined
    if (i % 40 !== 0) continue
    expect(stateOf(state, world), `at ${minutesOf(state)}`).toBe(state)
    expect(moneyOf(state)).toBeGreaterThanOrEqual(0)
  }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  expect(seen).toMatchObject({ cat: true })
  expect(state.earned?.inAll).toBeGreaterThan(0)
})
