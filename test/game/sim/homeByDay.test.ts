import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { insideFrontDoor } from "@/src/sim/ways"
import { distance, isInStreet, roomAt } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  hidden,
  until,
  withPutAway,
  withTown,
} from "./days"

/* Coming home by day: into the lobby, with the day going on. */

const HOUR = 60
const NEXT = 24 * HOUR
const isHome = ({ yard }: WholeState) => yard === undefined
/** In the inn's door out there, with this in each backpack, about to go in. */
const inDoor = (
  minute: number,
  players: readonly string[] = ["ann"],
  brings: readonly LootId[] = [],
): WholeState => {
  const state = atTime(begun(players), minute)
  const out = hidden(goOut(state, state.town!))
  const door = middleOf(TOWN.home.door)
  const fighters = Object.fromEntries(
    Object.entries(out.yard!.fighters).map(([id, each]) => [
      id,
      { ...each, ...door },
    ]),
  )
  const night = {
    ...out.town!.night!,
    leaves: Object.fromEntries(players.map((id) => [id, 0])),
    packs: { ...out.town!.night!.packs, [players[0]]: packOf(brings) },
  }
  return {
    ...withTown(out, { night }),
    yard: { ...out.yard!, fighters },
  }
}
const comeIn = (state: WholeState) => until(state, isHome, {}, NIGHT.goesIn + 5)

describe.each([[["ann"]], [["ann", "bob"]]])(
  "%s, home before midnight",
  (players) => {
    // A step later the inn has had what it uses up that day.
    const out = after(
      inDoor(NEXT + 12 * HOUR, players, ["water", "food", "fuel"]),
      1,
    )
    const home = comeIn(out)

    it("are up, just inside the front door", () => {
      const lobby = roomAt(innWorld, innWorld.desk)
      const inside = insideFrontDoor(innWorld)!
      for (const { place, inBed, away } of home.players) {
        expect([inBed, away]).toEqual([undefined, undefined])
        expect(isInStreet(innWorld, place)).toBe(false)
        expect(roomAt(innWorld, place)).toBe(lobby)
        expect(isStuck(place, innWorld.rooms[lobby], TOWN_CONFIG)).toBe(false)
        const tile = TOWN_CONFIG.unitsPerTile
        expect(distance(place, inside)).toBeLessThan(2 * tile)
      }
      const places = home.players.map(({ place: { x, y } }) => `${x} ${y}`)
      expect(new Set(places).size).toBe(players.length)
    })

    it("have the day go on as fast as ever, and no trip begin by itself", () => {
      const later = after(home, 60)
      expect(later.step - home.step).toBe(60)
      expect(isHome(later)).toBe(true)
      expect(timeOf(later, TOWN_CONFIG)).toBeGreaterThan(
        timeOf(home, TOWN_CONFIG),
      )
    })

    it("have what they brought in its place once it is put away", () => {
      expect(home.town!.stock).toEqual(out.town!.stock)
      const { stock } = withPutAway(home).town!
      const { stock: was } = out.town!
      for (const what of ["water", "food", "fuel"] as const)
        expect(stock[what]).toBe(was[what] + 1)
      expect(home.town!.news!.ann).toMatchObject({ kind: "home" })
    })

    it("are let in from a friend's window", () => {
      const sent = JSON.parse(JSON.stringify(home)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(home)
    })
  },
)

it("is as late as one can come home to be up", () => {
  const late = comeIn(inDoor(NEXT + 23 * HOUR + 30))
  expect(late.players[0].inBed).toBeUndefined()
})

it("leads into bed after midnight, for the rest of that night", () => {
  const home = comeIn(inDoor(NEXT + 24 * HOUR + 30, ["ann", "bob"]))
  for (const { inBed } of home.players) expect(inBed).toBeDefined()
  const morning = until(home, ({ players }) =>
    players.every(({ inBed }) => inBed === undefined),
  )
  const slept = timeOf(morning, TOWN_CONFIG) - timeOf(home, TOWN_CONFIG)
  expect(slept).toBeGreaterThan(5 * HOUR)
  expect(slept).toBeLessThan(6 * HOUR)
})
