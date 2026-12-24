import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { gzipSync } from "node:zlib"
import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { playAlone, playTogether } from "../test/save/stories"
import { copes, luresFrom, runs, type Bot } from "../test/sim/bots"
import { wanting } from "../test/sim/coffeeTime"
import { at, fridayNight, HOUR, DAY, PILE_UP_OVER } from "../test/sim/saturday"
import { createBusybody } from "./bot"

mkdirSync("golden/data", { recursive: true })
const say = (...all: unknown[]) => appendFileSync("golden/data/log.txt", all.join(" ") + "\n")
const seenAll = new Set<string>()
const save = (name: string, start: GameState, inputs: Inputs[], isInn = true) =>
  writeFileSync(`golden/data/${name}.json.gz`, gzipSync(JSON.stringify({ isInn, start, inputs })))
const note = (state: GameState) => {
  for (const g of state.guests) {
    seenAll.add(`plan ${g.plan}`); if (g.says) seenAll.add(`says ${g.says.line}`)
    if (g.wants) seenAll.add(`wants ${g.wants.what}`)
    for (const k of Object.keys(g)) seenAll.add(`guest.${k}`)
  }
  for (const p of state.players) { if (p.talk) seenAll.add(`line ${p.talk.line}`); if (p.reads !== undefined) seenAll.add("reads"); if (p.inBed !== undefined) seenAll.add("inBed"); if (p.bitten) seenAll.add("bitten") }
  if (state.maid.here) seenAll.add("maid")
  if (state.payments.length) seenAll.add("paid")
}
const record = (name: string, start: GameState, steps: number, play: (s: GameState) => Inputs) => {
  let state = start
  const inputs: Inputs[] = []
  for (let i = 0; i < steps; i += 1) {
    const input = play(state)
    inputs.push(input)
    if (i % 7 === 0) for (const p of state.players) {
      const { tap, hold } = interactionsOf(inn, state, p, CONFIG)
      if (tap) seenAll.add(`tap ${tap.kind}`); if (hold) seenAll.add(`hold ${hold.type}`)
    }
    state = tick(inn, state, input)
    if (i % 5 === 0) note(state)
  }
  save(name, start, inputs)
  say(name, "ended at step", state.step, "players", state.players.length, "paid", state.payments.length)
}
const busy = (ids: string[], seed: number, sleeps = false) => {
  const all = ids.map((id) => [id, createBusybody(id, seed, sleeps)] as const)
  return (state: GameState) => Object.fromEntries(all.map(([id, act]) => [id, act(state)]))
}
const bot = (act: Bot, seed: number) => (state: GameState) => ({ ann: act(state, seed) })

const t = Date.now()
const records = it.runIf(process.env.GOLDEN === "record")
records("records", () => {
  record("idle-scene", createGame(inn, { seed: 3, players: ["ann"], scene: true }), 12000, () => ({}))
  record("busy-1", createGame(inn, { seed: 1, players: ["ann"] }), 14000, busy(["ann"], 1, true))
  record("busy-2", createGame(inn, { seed: 2, players: ["ann", "bob"] }), 16000, busy(["ann", "bob"], 2, true))
  record("busy-3", createGame(inn, { seed: 3, players: ["ann", "bob", "cid"] }), 14000, busy(["ann", "bob", "cid"], 3))
  for (const seed of [1, 2]) {
    record(`saturday-${seed}`, { ...at(fridayNight(inn, { seed, players: ["ann", "bob"] }), DAY + 7 * HOUR), ...PILE_UP_OVER }, 12000, busy(["ann", "bob"], seed + 10, true))
    record(`saturday-idle-${seed}`, { ...at(fridayNight(inn, { seed, players: ["ann"] }), DAY + (seed === 1 ? 5 : 12) * HOUR), ...PILE_UP_OVER }, 9000, () => ({}))
  }
  record("coffee", wanting(), 3000, busy(["ann", "bob"], 5))
  record("copes", createGame(inn, { seed: 4, players: ["ann"] }), 15000, bot(copes, 4))
  record("runs", createGame(inn, { seed: 5, players: ["ann"] }), 15000, bot(runs, 5))
  record("lures", createGame(inn, { seed: 6, players: ["ann"] }), 15000, (s) => ({ ann: s.pileUp === undefined ? { moveX: 0, moveY: 0, interactPressed: false, interactHeld: false, choice: null } : luresFrom(s.pileUp)(s, 6) }))
  for (const [name, story] of [["alone", playAlone()], ["together", playTogether()]] as const) {
    save(name, story.history[0], story.inputs as Inputs[], false); story.history.forEach(note)
  }
  say([...seenAll].sort().join("; "))
  say("seconds", (Date.now() - t) / 1000)
  expect(seenAll.size).toBeGreaterThan(50)
})
