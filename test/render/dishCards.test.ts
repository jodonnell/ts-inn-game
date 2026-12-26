import { describe, expect, it } from "vitest"
import { doorCardOf } from "@/src/render/doorCards"
import type { Breakfast, Guest, Tray } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { shownIn } from "../shared/render/looking"
import { builtInn, game, guestAt, hall } from "./shownInn"
import { still } from "./still"

/*
 * The drawing of a dish on the doors of those who ordered what a player has in hand: only
 * that player sees it.
 */

const [toastRoom, eggsRoom, bothRoom, none] = Object.keys(world.guestRooms)
const eater = (room: string, what?: Breakfast["what"]): Guest => ({
  ...guestAt(world.rooms[room].markers.entrance ?? hall),
  ...{ id: `eater in ${room}`, room, plan: "stay" as const },
  ...(what && { breakfast: { what, by: 60 * 24 * 3 } }),
})
const guests = [
  eater(toastRoom, "toast"),
  eater(eggsRoom, "eggs"),
  { ...eater(bothRoom, "both"), wants: { what: "towel" as const, since: 0 } },
  eater(none),
]
const withTray = (tray: Partial<Tray>) =>
  game(
    { ann: hall, bob: hall },
    { guests, trays: { one: { kind: "carried", by: "ann", ...tray } as Tray } },
  )

const DISHES = ["wants toast", "wants eggs", "wants toast and eggs"] as const
/** What is drawn on the doors of these rooms for a player, if it is a dish. */
const dishesFor = (state: ReturnType<typeof game>, player: string) =>
  [toastRoom, eggsRoom, bothRoom, none].map((room) => {
    const card = doorCardOf(world, state, room, player)
    return DISHES.find((dish) => dish === card) ?? null
  })

describe("the dish on the door of who ordered it", () => {
  it("is there for all that is on the tray in hand, over any other wish", () => {
    const [toast, eggs, both] = DISHES
    expect(dishesFor(withTray({ toast: "good" }), "ann")).toEqual([
      ...[toast, null, null, null],
    ])
    expect(dishesFor(withTray({ eggs: "burnt" }), "ann")).toEqual([
      ...[null, eggs, null, null],
    ])
    const full = withTray({ toast: "good", eggs: "good" })
    expect(dishesFor(full, "ann")).toEqual([toast, eggs, both, null])
    // The other player goes by what they have in hand themselves.
    expect(dishesFor(full, "bob")).toEqual([null, null, null, null])
    expect(dishesFor(withTray({}), "ann")).toEqual([null, null, null, null])
    expect(doorCardOf(world, full, bothRoom, "bob")).toBe("wants a towel")
  })

  it("is drawn on the door, for that player alone", () => {
    const { scene, show } = builtInn()
    const cards = () => {
      const shown = shownIn(scene)
      return shown.filter((name) => name.startsWith("wants "))
    }
    const full = withTray({ toast: "good", eggs: "good" })
    show(still(full), "ann")
    expect(cards()).toEqual(expect.arrayContaining([...DISHES]))
    show(still(full), "bob")
    for (const dish of DISHES) expect(cards()).not.toContain(dish)
    // Whatever is ordered with it is on it too.
    const [first, ...others] = guests
    const what = ["toast", "juice"] as const
    const thirsty = { ...first, breakfast: { what, by: 60 * 24 * 3 } }
    const tray = { toast: "good", eggs: "good", juice: "good" } as const
    show(still({ ...withTray(tray), guests: [thirsty, ...others] }), "ann")
    expect(cards()).toContain("wants toast and juice")
    const fillings = ["ham", "tomato"] as const
    const lunch = { what: ["sandwich"], fillings, by: 60 * 24 * 3 } as const
    const made = { sandwich: "good", fillings } as const
    const picky = [{ ...first, breakfast: lunch }, ...others]
    show(still({ ...withTray(made), guests: picky }), "ann")
    expect(cards()).toContain("wants sandwich of ham and tomato")
  })
})
