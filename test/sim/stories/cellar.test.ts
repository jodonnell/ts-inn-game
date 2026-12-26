import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { thingIdOf } from "@/src/sim/keepsakes"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { STORY_BEATS } from "@/src/sim/stories/list"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { DAY, HOUR, minutesOf } from "../saturday"
import { answered, begun, standingAt } from "./playing"
import { staffBegun, staffTalkedTo } from "./staffPlaying"

/*
 * The stories beside the cellar: its door is in the supply closet, where Sally's casserole goes
 * to the tools of Lyle, and nobody of any story goes down there.
 */

const CELLAR = world.cellar!
const [door] = world.rooms[CELLAR].doors
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]
const { entrance } = world.rooms[CELLAR].markers
const isDown = (place: Place) => roomAt(world, place) === CELLAR

const tapAt = (state: GameState, place: Place) => {
  const there = standingAt(state, place)
  return interactionsOf(world, there, there.players[0], CONFIG).tap
}
const past = [
  ["sally-1", "joanStays"],
  ["sally-2", "lylePaid"],
] as const

describe("the door of the cellar, with a story in the supply closet", () => {
  it("opens to who has the casserole in hand, from both sides", () => {
    const start = staffBegun("sally-3", { past })
    const given = answered(staffTalkedTo(start, "sally"), "takeIt")
    const id = thingIdOf("casserole")
    expect(given.keepsakes[id]).toMatchObject({ kind: "carried" })
    for (const place of [beforeDoor, entrance])
      expect(tapAt(given, place)).toMatchObject({ kind: "door", door: door.id })
    // Left down there, it can still be fetched.
    const left: GameState = {
      ...given,
      keepsakes: { ...given.keepsakes, [id]: { kind: "floor", ...entrance } },
    }
    expect(stateOf(left, world)).toBe(left)
    const { x, y } = entrance
    const beside = { x: x + CONFIG.unitsPerTile, y }
    expect(tapAt(left, beside)).toEqual({ kind: "pickUp", id })
  })
})

describe("the people of the stories", () => {
  it.each(STORY_BEATS.map(({ id, story }) => [id, story] as const))(
    "don't go down there, though its door is open: %s",
    (beat, story) => {
      const before = STORY_BEATS.filter((each) => each.story === story)
      const past = before
        .slice(
          0,
          before.findIndex(({ id }) => id === beat),
        )
        .map(({ id }) => [id] as const)
      const start = begun(beat, { past })
      let state: GameState = {
        ...start,
        doors: { ...start.doors, [door.id]: true },
      }
      const until = minutesOf(state) + 3 * HOUR
      expect(until).toBeGreaterThan(CONFIG.cellar.opensOn * DAY)
      while (minutesOf(state) < until) {
        state = tick(world, state, {})
        const { guests, handyman, maid } = state
        const all = [...guests, handyman?.here, maid.here]
        for (const who of all) expect(who && isDown(who.place)).not.toBe(true)
      }
      expect(state.doors[door.id]).toBe(true)
      // Not all days that are made up here for what came before can be so.
      const isSaved = (each: GameState) => stateOf(each, world) !== null
      expect(isSaved(state)).toBe(isSaved(start))
    },
  )
})
