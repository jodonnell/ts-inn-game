import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { SONG } from "@/src/sim/singing"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { withTown } from "@/src/sim/townSeen"
import { roomAt } from "@/src/sim/world"
import {
  last,
  playUntil,
  townIn,
  townRules,
  waitingFromTown,
} from "./townNight"

/* Who has had a few drinks too many goes home, and sings all the way there. */

const rules = townRules({})
const { drunkFrom } = CONFIG.bar
const songs: readonly string[] = SONG.loudly
const after = (had: number) =>
  playUntil(
    waitingFromTown({ bar: { day: 1, most: had, had } }),
    (state) => townIn(state).every(({ id }) => id !== "town-1-1"),
    rules,
  )
const who = (state: GameState) =>
  townIn(state).find(({ id }) => id === "town-1-1")!
const sings = (state: GameState) => songs.includes(who(state)?.says?.line ?? "")

describe("somebody from the town who is drunk", () => {
  const way = after(drunkFrom)

  it("sings one line after another, and sways, until they are out", () => {
    const lines = new Set(
      way.filter(sings).map((state) => who(state).says!.line),
    )
    expect(lines.size).toBe(songs.length)
    const [one] = way.filter(sings)
    const seen = withTown(one).guests.find(({ id }) => id === "town-1-1")!
    expect(seen.tipsy).toEqual({ voice: "loudly" })
    expect(stateOf(one, world)).toBe(one)
  })

  it("goes home, and into no guest room", () => {
    const rooms = new Set(
      way.slice(0, -1).map((state) => roomAt(world, who(state).place)),
    )
    for (const room of Object.keys(world.guestRooms))
      expect(rooms.has(room)).toBe(false)
  })

  it("is slower than who has had only one, who doesn't sing", () => {
    const sober = after(1)
    expect(sober.some(sings)).toBe(false)
    expect(way.length).toBeGreaterThan(sober.length)
  })

  it("can be asked to keep it down, and is sorry", () => {
    const [one] = way.filter(sings)
    const ann = { id: "ann", place: who(one).place }
    const beside: GameState = { ...one, players: [ann] }
    const tap = interactionsOf(world, beside, ann, rules).tap
    expect(tap).toEqual({ kind: "hush", guest: "town-1-1" })
    const input = { ann: { ...NO_INPUT, interactPressed: true } }
    const told = tick(world, tick(world, beside, input, rules), {}, rules)
    expect(told.players[0].said?.choice).toBe("keepItDown")
    expect(sings(told)).toBe(false)
    const quiet = playUntil(told, (state) => !who(state), rules)
    expect(quiet.some((state) => who(state)?.says?.line === "saysSorry")).toBe(
      true,
    )
    expect(quiet.some(sings)).toBe(false)
    expect(stateOf(last(quiet), world)).toBe(last(quiet))
  })
})
