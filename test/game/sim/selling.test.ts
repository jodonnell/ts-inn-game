import { describe, expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import { lobbySeats } from "@/src/game/sim/places"
import { buyerFor } from "@/src/game/sim/selling"
import type { Look, Town, WholeState } from "@/src/game/sim/state"
import { inCells } from "@/src/outside/town/sim/chest"
import { FOUND } from "@/src/outside/town/sim/gives"
import { CHEST, NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { CARRIED, FETCHED } from "@/src/outside/town/sim/storyThings"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { after, begun, pressing, withAt, withTown } from "./days"

/* What guests buy, out of the backpack and the chest, wherever that is. */

/** Two in the lobby, beside a guest who sits there and has nothing more to tell. */
const lobby = (() => {
  const first = begun(["ann", "bob"])
  const { here: _, ...maid } = first.maid
  void _
  const { teller: __, ...town } = first.town!
  void __
  const guest = first.guests.find(({ doing }) => doing === "sitting")!
  const { x, y } = guest.place
  const { beside } = lobbySeats(innWorld).find(
    ({ down }) => down.x === x && down.y === y,
  )!
  return { ...withAt(first, beside), maid, town, guests: [guest] }
})()
const [{ id: guest }] = lobby.guests
const has: Partial<Town> = {
  chest: packOf(["soap", "book"], CHEST),
  packs: { ann: packOf(["silver", "tins"]), bob: [] },
}
const there = withTown(lobby, has)
const says = (choice: string) => ({ ...NO_INPUT, choice })
const actAt = (state: WholeState, i = 0) =>
  actOf(innWorld, state, state.players[i], CONFIG)
const opened = after(there, 1, { ann: pressing, bob: pressing })
/** Once they have seen what it is. */
const open = after(opened, NIGHT.settles + 1)
const cellOf = ({ town }: WholeState, what: LootId) =>
  inCells(town!.chest).indexOf(what)
const paid = (state: WholeState) => moneyOf(state) - moneyOf(open)
const isOpen = ({ town }: WholeState, id = "ann") =>
  town!.looks?.[id] !== undefined

describe("selling to a guest", () => {
  it("is what E does beside one with nothing else to say, who is greeted too", () => {
    expect(actAt(there)).toEqual({ kind: "sell", guest })
    expect(opened.town!.looks!.ann).toMatchObject({ buyer: guest })
    expect(opened.players[0].said).toBeDefined()
  })

  it("is left for later by who walks by, and holds E to work on something further on", () => {
    const passing = { ...pressing, interactHeld: true, moveX: 1 as const }
    const by = after(there, 1, { ann: passing })
    expect(isOpen(by)).toBe(false)
    expect(by.players[0].said).toBeDefined()
    expect(by.players[0].workIn).toBeDefined()
  })

  it("comes after a far door that E would shut", () => {
    // A step back, from where they aren't greeted, but still buy.
    const { x, y } = lobby.guests[0].place
    const back = [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => ({
        x: Math.round(
          x + 1.8 * CONFIG.unitsPerTile * Math.cos((i * Math.PI) / 4),
        ),
        y: Math.round(
          y + 1.8 * CONFIG.unitsPerTile * Math.sin((i * Math.PI) / 4),
        ),
      }))
      .map((place) => withAt(there, place))
      .find((each) => {
        const { tap, hold } = interactionsOf(
          ...([innWorld, each, each.players[0], CONFIG] as const),
        )
        return !tap && !hold && actAt(each)?.kind === "sell"
      })!
    const doors = innWorld.rooms.lobby.doors.filter(({ isArch }) => !isArch)
    const [door] = doors.toSorted(
      (one, other) =>
        Math.hypot(one.x - x, one.y - y) - Math.hypot(other.x - x, other.y - y),
    )
    const wide = { ...CONFIG, closeReach: 100 * CONFIG.unitsPerTile }
    const left = { ...back, doors: { ...back.doors, [door.id]: true } }
    const { tap } = interactionsOf(innWorld, left, left.players[0], wide)
    expect(tap).toMatchObject({ kind: "door", isFar: true })
    expect(actOf(innWorld, left, left.players[0], wide)).toBeNull()
    expect(actOf(innWorld, back, back.players[0], wide)?.kind).toBe("sell")
  })

  it("isn't done with who waits to be talked to, from a step too far away for that", () => {
    const waits = there.guests.map(({ doing: _, ...each }): Guest => {
      void _
      return { ...each, plan: "wait" }
    })
    const player = there.players[0]
    expect(buyerFor(innWorld, there, player, CONFIG)).toBe(guest)
    expect(
      buyerFor(innWorld, { ...there, guests: waits }, player, CONFIG),
    ).toBeNull()
  })

  it("is told to a friend's window, with who buys", () => {
    const withBuyer = (buyer: unknown) =>
      withTown(begun(["ann", "bob"]), {
        looks: { ann: { since: 0, buyer } as Look },
      })
    expect(stateOf(withBuyer(guest), innWorld)).not.toBeNull()
    expect(stateOf(withBuyer(3), innWorld)).toBeNull()
  })

  it("only greets them if there is nothing to be sold", () => {
    const none = withTown(there, { chest: [], packs: { ann: [], bob: [] } })
    expect(actAt(none)).toBeNull()
    const own = withTown(there, { chest: [] })
    expect([0, 1].map((i) => actAt(own, i)?.kind)).toEqual(["sell", undefined])
  })

  it("pays what a thing is worth, out of the backpack and the chest", () => {
    const one = after(open, 1, { ann: says("sell 0 silver") })
    expect(paid(one)).toBe(FOUND.silver.worth)
    expect(whatIn(one.town!.packs.ann)).toEqual(["tins"])
    const book = `sell ${cellOf(open, "book")} book there`
    const two = after(one, 1, { ann: says(book) })
    expect(paid(two)).toBe(FOUND.silver.worth + FOUND.book.worth)
    expect(whatIn(two.town!.chest)).toEqual(["soap"])
    for (const choice of ["sell 0 silver", book])
      expect(gameRules.isChoice(choice)).toBe(true)
    expect(gameRules.isChoice("sell 0 nothing")).toBe(false)
  })

  it("sells nothing that a story asks for, and isn't done with only that", () => {
    for (const what of [...FETCHED, ...CARRIED]) {
      const packs = { ann: packOf([what]), bob: [] }
      const chest = packOf([what], CHEST)
      const only = { chest, packs }
      expect(actAt(withTown(there, only))?.kind).not.toBe("sell")
      const has = withTown(open, only)
      const inChest = `sell ${cellOf(has, what)} ${what} there`
      for (const choice of [`sell 0 ${what}`, inChest]) {
        const next = after(has, 1, { ann: says(choice) })
        expect(paid(next)).toBe(0)
        expect(next.town).toMatchObject(only)
      }
    }
  })

  it("sells a weapon too, which they don't have at hand any more", () => {
    const people = { ...open.town!.people }
    people.ann = { ...people.ann, arms: ["shotgun"] }
    const packs = { ann: packOf(["shotgun"]), bob: [] }
    const armed = withTown(open, { people, packs })
    const sold = after(armed, 1, { ann: says("sell 0 shotgun") })
    expect(paid(sold)).toBe(FOUND.shotgun.worth)
    expect(sold.town!.people.ann.arms).toEqual([])
  })

  it("sells nothing twice, nor what isn't what it was", () => {
    const soap = says(`sell ${cellOf(open, "soap")} soap there`)
    const sold = after(open, 1, { ann: soap, bob: soap })
    expect(paid(sold)).toBe(FOUND.soap.worth)
    expect(paid(after(sold, 1, { bob: soap }))).toBe(FOUND.soap.worth)
    const once = after(open, 1, { ann: says("sell 0 silver") })
    // What was next lies first now.
    expect(paid(after(once, 1, { ann: says("sell 0 silver") }))).toBe(
      FOUND.silver.worth,
    )
  })

  it("has what nobody is to have thrown away there too", () => {
    const next = after(open, 1, { ann: says("trash 0 silver") })
    expect(whatIn(next.town!.packs.ann)).toEqual(["tins"])
    expect(paid(next)).toBe(0)
  })

  it("sells nothing to who presses once more as it opens", () => {
    const sold = after(opened, 1, { ann: says("sell 0 silver") })
    expect(whatIn(sold.town!.packs.ann)).toContain("silver")
    expect(moneyOf(sold)).toBe(moneyOf(opened))
  })

  it("moves nothing from one side to the other, as the chest may be far off", () => {
    for (const choice of ["all", "drop 0", `take ${cellOf(open, "soap")}`]) {
      const next = after(open, 1, { ann: says(choice) }).town!
      expect([next.packs, next.chest]).toEqual([
        open.town!.packs,
        open.town!.chest,
      ])
    }
    const moved = after(open, 1, { ann: says("move 1 3 1") })
    expect(moved.town!.packs.ann[1]).toEqual({ what: "tins", x: 3, y: 1 })
  })

  it("doesn't sell at the chest, where nobody buys", () => {
    const looks = { ann: { since: open.step - NIGHT.settles - 1 } }
    const state = withTown(open, { looks })
    expect(paid(after(state, 1, { ann: says("sell 0 silver") }))).toBe(0)
  })

  it("closes when either walks off, or the guest is gone", () => {
    expect(isOpen(after(open, 40))).toBe(true)
    const walks = { ann: { ...NO_INPUT, moveX: 1 as const } }
    const walked = after(open, 1, walks)
    expect([isOpen(walked), isOpen(walked, "bob")]).toEqual([false, true])
    expect(isOpen(after(open, 1, { ann: says("leave") }))).toBe(false)
    const far = {
      ...open,
      guests: open.guests.map((each) => ({ ...each, place: innWorld.wayOut! })),
    }
    expect(isOpen(after(far, 1))).toBe(false)
    expect(isOpen(after({ ...open, guests: [] }, 1))).toBe(false)
  })
})

describe("who buys", () => {
  const withGuest = (more: Partial<Guest>): WholeState => ({
    ...there,
    guests: there.guests.map((each) => ({ ...each, ...more })),
  })

  it("is nobody who is asleep or in bed, nor far away", () => {
    for (const doing of ["sleeping", "reading"] as const)
      expect(actAt(withGuest({ doing }))?.kind).not.toBe("sell")
    expect(actAt(withAt(there, innWorld.wayOut!))?.kind).not.toBe("sell")
  })

  it("is nobody who only does what an event or a story has them do", () => {
    const teller = withTown(there, { teller: guest })
    expect(actAt(teller)?.kind).toBe("talk")
    const fever = { who: guest, does: "lies", since: 0, until: 1e6 } as const
    const ill = withTown(there, { events: { fever: { ...fever, given: 0 } } })
    expect(actAt(ill)?.kind).toBe("event")
  })

  it("is somebody only once they have no favor to be given", () => {
    const favor = { guest, what: "soap", since: there.step } as const
    expect(actAt(withTown(there, { favor }))?.kind).toBe("give")
  })
})

it("lets who is in sell out of the chest while the other is out", () => {
  const out = goOut(there, there.town!, false, ["ann"])
  const bob = after(out, 1, { bob: pressing })
  expect(bob.town!.looks!.bob.buyer).toBe(guest)
  const settled = after(bob, NIGHT.settles + 1)
  const soap = `sell ${cellOf(settled, "soap")} soap there`
  const sold = after(settled, 1, { bob: says(soap) })
  expect(moneyOf(sold) - moneyOf(settled)).toBe(FOUND.soap.worth)
  expect(sold.town!.night!.packs).toEqual(settled.town!.night!.packs)
})
