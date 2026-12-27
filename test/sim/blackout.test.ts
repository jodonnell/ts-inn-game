import { expect, it } from "vitest"
import {
  BLACKOUT,
  blackoutOf,
  clunksAt,
  stepBlackout,
} from "@/src/sim/blackout"
import { CONFIG } from "@/src/sim/config"
import { frenzyOf } from "@/src/sim/frenzy"
import { strikesWith } from "@/src/sim/lightning"
import { cutPower } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"
import { nearnessOf } from "@/src/shared/sim/lightning"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_LOBBY } from "../ui/inn"

/*
 * The moment the power goes out: see blackout.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const OUT = 5000
const before = gameWith({ ann: { place: IN_LOBBY } }, { step: OUT })
/** The same so many steps after it went out. */
const after = (steps: number): GameState => ({
  ...cutPower(before),
  step: OUT + steps,
})
const all = Array.from({ length: 10 * SECOND }, (_, i) => after(i))
const parts = all.map((state) => blackoutOf(state, CONFIG))

it("has the lamps fail for a moment, and then all is black for a shorter one", () => {
  expect(blackoutOf(before, CONFIG)).toBeNull()
  const lasts = (part: string) =>
    parts.filter((each) => each === part).length / SECOND
  expect(new Set(parts)).toEqual(new Set(["failing", "black", null]))
  expect(parts).toEqual(
    parts.toSorted((one, other) => order.indexOf(one) - order.indexOf(other)),
  )
  expect(lasts("failing") + lasts("black")).toBeGreaterThan(2.5)
  expect(lasts("failing") + lasts("black")).toBeLessThan(4)
  expect(lasts("black")).toBeGreaterThanOrEqual(0.5)
  expect(lasts("black")).toBeLessThan(lasts("failing"))
})
const order = ["failing", "black", null] as const as readonly unknown[]

it("is nothing once the power is back", () => {
  const back = { ...after(5), power: { back: OUT + 5 } }
  expect(blackoutOf(back, CONFIG)).toBeNull()
})

it("has a last lamp go out as it gets black", () => {
  const { clunks } = BLACKOUT
  expect(clunksAt(0)).toBe(0)
  expect(clunksAt(clunks[1])).toBe(2)
  const black = parts.indexOf("black") / SECOND
  expect(clunksAt(black)).toBe(clunks.length)
  expect(clunksAt(black - 1 / SECOND)).toBe(clunks.length - 1)
})

it("starts with a strike right outside, thunder and all, and has no other in it", () => {
  const strikes = strikesWith([], all.at(-1)!, CONFIG)
  const [first, second] = strikes
  expect(first).toEqual({ step: OUT - before.playFrom!, thunderAfter: 0 })
  expect(nearnessOf(first)).toBe(1)
  const over = OUT - before.playFrom! + parts.indexOf(null)
  expect(second.step).toBeGreaterThan(over + SECOND)
})

it("has the music go on until it is black, and then slam in with the first shout", () => {
  const music = all.map((state) => frenzyOf(world, state))
  const [black, over] = [parts.indexOf("black"), parts.indexOf(null)]
  const calm = frenzyOf(world, before)
  expect(new Set(music.slice(0, black))).toEqual(new Set([calm]))
  expect(new Set(music.slice(black, over))).toEqual(new Set([null]))
  expect(music[over]).toBeGreaterThan(calm! + 0.15)
  expect(CONFIG.power.firstShout).toBe(over)
})

/** Everything that players have said in the seconds after it went out, and when. */
const saidAfter = (
  change: Partial<GameState>,
  inn: World = world,
): Record<string, number[]> => {
  let state: GameState = { ...after(0), ...change }
  const said: Record<string, number[]> = {}
  for (let i = 0; i < (BLACKOUT.says + 4) * SECOND; i += 1) {
    state = tick(inn, state, {})
    for (const { id, said: word } of state.players)
      if (word?.choice === "theLights")
        said[id] = [...new Set([...(said[id] ?? []), word.since - OUT])]
  }
  return said
}
const both = gameWith({
  ann: { place: IN_LOBBY },
  bob: { place: IN_HALLWAY },
}).players

it("has every player say what to do, once, soon after the first shout", () => {
  const at = [BLACKOUT.says * SECOND]
  expect(saidAfter({ players: both })).toEqual({ ann: at, bob: at })
  expect(at[0]).toBeGreaterThan(CONFIG.power.firstShout)
})

it("isn't said by who is away or talks, nor once the power is back", () => {
  const [ann, bob] = both
  const now = after(BLACKOUT.says * SECOND)
  const saying = (change: Partial<GameState>, inn: World = world) =>
    stepBlackout(inn, { ...now, players: both, ...change }, CONFIG)
      .filter(({ said }) => said)
      .map(({ id }) => id)
  expect(saying({})).toEqual(["ann", "bob"])
  const talk = { guest: "guest-1", line: "mouse", since: 0 } as const
  expect(saying({ players: [{ ...ann, talk }, bob] })).toEqual(["bob"])
  expect(saying({ players: [{ ...ann, away: true }, bob] })).toEqual(["bob"])
  expect(saying({ power: { back: now.step - 1 } })).toEqual([])
  const { fuseBox: _, ...without } = world
  void _
  expect(saying({}, without)).toEqual([])
})
