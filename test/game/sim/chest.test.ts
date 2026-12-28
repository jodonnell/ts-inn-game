import { atInn } from "@/src/game/sim/people"
import { describe, expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import { stateOf } from "@/src/game/sim/check"
import { goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import { chestIn, isAtChest } from "@/src/game/sim/storeroom"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { inCells } from "@/src/outside/town/sim/chest"
import { NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
import { CHEST, NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { interactionsOf } from "@/src/sim/interaction"
import { isStuckIn } from "@/src/sim/walking"
import { placeOf } from "@/src/sim/world"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { after, begun, pressing, withAt, withTown } from "./days"

/* What players do at the chest in the supply closet, by day. */

const both = ["ann", "bob"]
const chest = chestIn(innWorld)!
const before = {
  x: chest.x + chest.width / 2,
  y: chest.y - CONFIG.playerHalfSize - 1,
}
const says = (choice: string) => ({ ...NO_INPUT, choice })
const town: Partial<Town> = {
  chest: packOf(["soap", "comb", "wood"], CHEST),
  packs: { ann: packOf(["wine"]), bob: [] },
}
const there = withTown(withAt(begun(both), before), town)
const open = after(there, 1, { ann: pressing, bob: pressing })
const cellOf = (state: WholeState, what: LootId) =>
  inCells(state.town!.chest).indexOf(what)
const isOpen = ({ town }: WholeState, id = "ann") =>
  town!.looks?.[id] !== undefined
const allOf = ({ town }: WholeState) =>
  [town!.chest, ...Object.values(town!.packs)].flatMap(whatIn).toSorted()

describe("the chest", () => {
  it("opens on a press before it, and says so before", () => {
    expect(homeHudOf(innWorld, there, "ann")!.prompt).toEqual({
      kind: "openChest",
    })
    expect(isOpen(open)).toBe(true)
    expect(isOpen(open, "bob")).toBe(true)
    expect(homeHudOf(innWorld, open, "ann")!.prompt).toBeNull()
    const elsewhere = placeOf(innWorld.rooms, {
      ...{ room: "supply-closet", marker: "entrance" },
    })
    const far = withAt(there, elsewhere)
    expect(isOpen(after(far, 1, { ann: pressing }))).toBe(false)
    expect(stateOf(JSON.parse(JSON.stringify(open)), innWorld)).not.toBeNull()
  })

  it("opens though the door that one came in by is still open", () => {
    const doors = { ...there.doors, "hallway/supply-closet": true }
    const came = { ...there, doors }
    const { tap } = interactionsOf(
      ...([innWorld, came, came.players[0], CONFIG] as const),
    )
    expect(tap).toMatchObject({ kind: "door", isFar: true })
    expect(homeHudOf(innWorld, came, "ann")!.prompt?.kind).toBe("openChest")
    expect(isOpen(after(came, 1, { ann: pressing }))).toBe(true)
  })

  it("keeps nobody from mending the loose boards around it", () => {
    const { x, y, width, height } = chest
    const step = CONFIG.unitsPerTile / 4
    const mended = { byIt: new Set<string>(), beside: new Set<string>() }
    for (let i = 0; i < 33 * 33; i++) {
      const place = {
        x: x + width / 2 + ((i % 33) - 16) * step,
        y: y + height / 2 + (Math.floor(i / 33) - 16) * step,
      }
      const state = withAt(there, place)
      if (isStuckIn(innWorld, state.doors, place, CONFIG)) continue
      const { hold } = interactionsOf(
        ...([innWorld, state, state.players[0], CONFIG] as const),
      )
      if (!hold) continue
      const isBy = isAtChest(innWorld, place, CONFIG)
      mended[isBy ? "byIt" : "beside"].add(JSON.stringify(hold))
    }
    expect(mended.byIt.size).toBeGreaterThan(0)
    for (const each of mended.byIt) expect(mended.beside).toContain(each)
  })

  it("closes as one says so, walks off, or goes out", () => {
    expect(isOpen(after(open, 1, { ann: says("leave") }))).toBe(false)
    expect(isOpen(after(open, 1, { ann: says("leave") }), "bob")).toBe(true)
    const still = after(open, NIGHT.settles + 5)
    expect(isOpen(still)).toBe(true)
    const walks: Inputs = { ann: { ...NO_INPUT, moveX: 1 } }
    expect(isOpen(after(still, 1, walks))).toBe(false)
    // The key that they came by may still be held for a moment.
    const arrives = after(open, 2, walks)
    expect(isOpen(arrives)).toBe(true)
    expect(arrives.players[0].place).toEqual(open.players[0].place)
    expect(isOpen(after(open, NIGHT.settles + 5, walks))).toBe(false)
    expect(goOut(open, open.town!).town!.looks).toBeUndefined()
    const away: Inputs = { ann: { ...NO_INPUT, away: "briefly" } }
    expect(isOpen(after(open, 1, away))).toBe(false)
  })

  it("gives and takes what one says, only while it is open", () => {
    const take = says(`take ${cellOf(open, "comb")}`)
    const took = after(open, 1, { ann: take })
    expect(whatIn(took.town!.packs.ann)).toEqual(["wine", "comb"])
    expect(allOf(took)).toEqual(allOf(open))
    const put = after(took, 1, { ann: says("all") })
    expect(put.town!.packs.ann).toEqual([])
    expect(after(there, 1, { ann: take }).town!.chest).toBe(there.town!.chest)
    expect(gameRules.isChoice("drop 1 7 4 turned")).toBe(true)
    expect(gameRules.isChoice("move 39 1 2 there")).toBe(true)
  })

  it("has food, water, fuel and medicine put where the inn uses them", () => {
    const all = ["food", "water", "littleFuel", "medicine"] as const
    const pack = packOf([...all, "wine"])
    const full = withTown(open, { packs: { ann: pack, bob: [] } })
    const put = after(full, 1, { ann: says("all") }).town!
    for (const each of all)
      expect(put.stock[each]).toBe(open.town!.stock[each] + 1)
    expect(whatIn(put.chest)).toEqual([...whatIn(open.town!.chest), "wine"])
    expect(put.packs.ann).toEqual([])
  })

  it("has a thing thrown away for good, for nothing, out of both", () => {
    const settled = after(open, NIGHT.settles + 1)
    const wine = after(settled, 1, { ann: says("trash 0 wine") })
    expect(wine.town!.packs.ann).toEqual([])
    const soap = `trash ${cellOf(wine, "soap")} soap there`
    const both = after(wine, 1, { ann: says(soap), bob: says(soap) })
    expect(allOf(both)).toEqual(["comb", "wood"])
    expect(moneyOf(both)).toBe(moneyOf(settled))
    expect(gameRules.isChoice(soap)).toBe(true)
    // Not what lies there by now instead
    const other = `trash ${cellOf(both, "comb")} soap there`
    expect(allOf(after(both, 1, { ann: says(other) }))).toEqual(allOf(both))
  })

  it("gives one thing to one of two who reach for it in the same step", () => {
    const take = says(`take ${cellOf(open, "soap")}`)
    const next = after(open, 1, { ann: take, bob: take })
    expect(allOf(next)).toEqual(allOf(open))
    const { ann, bob } = next.town!.packs
    expect([ann, bob].flatMap(whatIn).toSorted()).toEqual(["soap", "wine"])
  })

  it("takes in a weapon, which is its owner's no more, and gives it to a friend", () => {
    const rounds = { ...NO_ROUNDS, shells: 2 }
    const people = { ann: atInn(["shotgun"], rounds), bob: atInn() }
    const armed = withTown(open, { chest: [], packs: {}, people })
    const put = after(armed, 1, { ann: says("drop 0") })
    expect(whatIn(put.town!.chest)).toEqual(["shotgun"])
    expect(put.town!.people.ann).toEqual(atInn([], rounds))
    const cell = cellOf(put, "shotgun")
    const given = after(put, 1, { bob: says(`take ${cell}`) })
    expect(given.town!.people.bob.arms).toEqual(["shotgun"])
    const { packs } = goOut(given, given.town!).town!.night!
    expect(packs.ann).toEqual([])
    expect(whatIn(packs.bob)).toEqual(["shotgun"])
    expect(stateOf(JSON.parse(JSON.stringify(given)), innWorld)).not.toBeNull()
  })
})
