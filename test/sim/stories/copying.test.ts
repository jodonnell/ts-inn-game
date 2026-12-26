import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import type { BeatId } from "@/src/sim/stories/memory"
import { stepStories } from "@/src/sim/stories/step"
import { innAt, playedFor, settledIn } from "./playing"
import { comeIn } from "@/src/sim/stories/visits"

/*
 * As for all rules, see copying.test.ts in test/sim: the stories copy neither the state nor a
 * guest in a step in which nothing is up in them, though they are under way.
 */
it.each<[string, BeatId | null]>([
  ["none has begun", null],
  ["a guest of one is in their room", "affair-1"],
  ["what was to come has come", "affair-3"],
  ["Sally has a dish on her mind", "sally-3"],
  ["Sally and Lyle get on", "sally-5-stays"],
  ["Ida Thripp has something behind a wardrobe", "ida-1"],
])("copies nothing while %s", (_, under) => {
  const inn = innAt(12 * 60, { rooms: ["room-2", "room-3"] })
  const come = settledIn(
    comeIn(world, inn, "smith", CONFIG),
    ...(["smith", "room-1", 12 * 60] as const),
  )
  const beats = under ? [{ beat: under, day: 9, did: [] }] : []
  const ida = under === "ida-1" && { ida: { room: "room-2" } }
  const quiet: GameState = playedFor(
    under ? { ...come, stories: { beats, hisRoom: "room-1", ...ida } } : inn,
    2,
  )
  const copied: string[] = []
  const watched = <T extends object>(what: T, name: string): T =>
    new Proxy(what, {
      ownKeys(all) {
        copied.push(name)
        return Reflect.ownKeys(all)
      },
    })
  const guests = quiet.guests.map((guest): Guest => watched(guest, guest.id))
  const before = watched({ ...quiet, guests }, "the state")
  copied.length = 0
  const after = stepStories(world, before, before, CONFIG)
  expect(copied).toEqual([])
  expect(after).toBe(before)
})
