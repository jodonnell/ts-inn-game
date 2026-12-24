import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"

/* One press at many a place, with each thing in hand, in some states of the inn. */
const TILE = CONFIG.unitsPerTile
const all = (state: GameState): Record<string, Partial<GameState>> => {
  const mine = { kind: "carried", by: "ann" } as const
  const [first, second] = Object.keys(state.litter)
  const linen = (is: string, n: number) => ({ [`linen-${n}`]: { ...mine, is } }) as unknown as GameState["linen"]
  const towels = (is: string) => ({ "towel-1": { ...mine, is, count: 2 } }) as unknown as GameState["towels"]
  return {
    nothing: {}, litter: { litter: { ...state.litter, [first]: mine } }, litter2: { litter: { ...state.litter, [second]: mine } },
    ...Object.fromEntries(Object.keys(state.litter).filter((_, i) => i % 9 === 0).map((id) => [id, { litter: { ...state.litter, [id]: mine } }])),
    bag: { bags: { "bag-room-1-3": mine } }, bigBag: { bags: { "bigBag-supply-closet-3": mine } },
    ...Object.fromEntries(["clean", "used", "wet"].flatMap((is) => [
      [`linen ${is}`, { linen: linen(is, 1) }], [`towels ${is}`, { towels: towels(is) }],
      [`both ${is}`, { linen: linen(is, 1), towels: towels(is) }],
    ])),
    cup: { cups: { "cup-1": mine } }, usedCup: { cups: { "used-cup-1": mine } },
  }
}
it("does the same for a press anywhere", () => {
  const begun = tick(inn, createGame(inn, { seed: 1, players: ["ann", "bob"] }), {})
  const lies = Object.values(inn.guestRooms).map((_, i) => i)
  void lies
  const done = Object.fromEntries(Object.keys(begun.fixtures).map((id) => [id, { done: true, work: 0 }])) as GameState["fixtures"]
  const wants = (what: string) => begun.guests.map((g) => ({ ...g, wants: { what, since: 1 } })) as unknown as GameState["guests"]
  const states: Record<string, GameState> = {
    begun,
    full: { ...begun, fixtures: done, guests: wants("towel"), bins: Object.fromEntries(Object.keys(begun.bins).map((r) => [r, CONFIG.binHolds])), cans: Object.fromEntries(Object.keys(begun.cans).map((r) => [r, CONFIG.canHolds])), doors: Object.fromEntries(Object.keys(begun.doors).map((id) => [id, true])) } as GameState,
    some: { ...begun, fixtures: done, guests: wants("coffee"), bins: Object.fromEntries(Object.keys(begun.bins).map((r) => [r, 1])), cans: Object.fromEntries(Object.keys(begun.cans).map((r) => [r, 1])), laundry: { ...begun.laundry, washer: { sheets: 1, towels: 1, until: 0 }, dryer: { sheets: 0, towels: 2, until: 0 } } } as GameState,
  }
  const lines: string[] = []
  const kinds = new Set<string>()
  for (const [name, base] of Object.entries(states)) {
    const spots = [
      ...Object.values(inn.rooms).flatMap(({ floors }) => floors.flatMap((f) => {
        const out = []
        for (let x = f.x + TILE / 4; x < f.x + f.width; x += 0.5 * TILE) for (let y = f.y + TILE / 4; y < f.y + f.height; y += 0.5 * TILE) out.push({ x: Math.round(x), y: Math.round(y) })
        return out
      })),
      ...base.guests.map((g) => ({ x: g.place.x + TILE, y: g.place.y })),
    ].filter((at) => !isStuckIn(inn, base.doors, at, CONFIG))
    for (const [held, change] of Object.entries(all(base))) {
      const sum = createHash("sha1")
      const own: Record<string, number> = {}
      for (const place of spots) {
        const start = { ...base, ...change, players: base.players.map((p) => ({ ...p, place })) } as GameState
        const { tap, hold } = interactionsOf(inn, start, start.players[0], CONFIG)
        if (!tap && !hold) continue
        const kind = `${tap?.kind} ${hold?.type}`
        kinds.add(String(tap?.kind))
        own[kind] = (own[kind] ?? 0) + 1
        if (own[kind] > 3) { sum.update(kind); continue }
        const down = { ...NO_INPUT, interactPressed: true, interactHeld: true }
        const next = tick(inn, tick(inn, start, { ann: down, bob: down }), {})
        sum.update(JSON.stringify([tap, hold]) + JSON.stringify(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1))))
      }
      lines.push(`${name} ${held} ${sum.digest("hex").slice(0, 12)} ${JSON.stringify(own)}`)
    }
  }
  const file = "golden/data/presses.txt"
  if (process.env.GOLDEN === "write" || !existsSync(file)) writeFileSync(file, lines.join("\n"))
  writeFileSync("golden/data/kinds.log", [...kinds].sort().join(" "))
  expect(lines).toEqual(readFileSync(file, "utf8").split("\n"))
})
