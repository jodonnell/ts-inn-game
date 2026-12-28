import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { actOf } from "@/src/game/sim/acts"
import { DINNER, FEAST } from "@/src/game/sim/dinner"
import { forDinner, headsOf, portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { stoveOf } from "@/src/game/sim/stove"
import { GOOD_THINGS } from "@/src/game/sim/tonight"
import { innHas } from "@/src/game/sim/storeroom"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { NO_INPUT } from "@/src/shared/sim/input"
import { dayOf, timeOf } from "@/src/sim/clock"
import { dishOf, isDinnerOn, type Dish } from "@/src/sim/dinner"
import { innWorld as world } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  beside,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* What there is for dinner is picked at the stove, by any of the players. */

const DAY = 24 * 60
const stove = beside("cooker")
const isOn = (state: WholeState) => isDinnerOn(state, config)
const { wakeAt } = config.bedtime
const [GOOD] = GOOD_THINGS
const choosing = (choice: string) => ({ ...NO_INPUT, choice })

/** At the stove in the morning, with enough for whatever they pick. */
const morning = (players: readonly string[], hasKitchen = true): WholeState => {
  const start = begun(players, 5, hasKitchen)
  const { stock } = start.town!
  return withAt(
    after(
      atTime(
        withTown(start, {
          stock: { ...stock, food: 9, water: 9 },
          chest: packOf([GOOD]),
        }),
        DAY + wakeAt + 5,
      ),
      1,
    ),
    stove,
  )
}
const doesAt = (state: WholeState, id: string) =>
  actOf(
    world,
    state,
    state.players.find((each) => each.id === id)!,
    config,
  )?.kind
const open = (state: WholeState, id: string) =>
  after(after(state, 1, { [id]: pressing }), NIGHT.settles + 1)
const pick = (state: WholeState, dish: Dish, id = "ann") => {
  const at = state.town!.looks?.[id] ? state : open(state, id)
  return after(at, 1, { [id]: choosing(`dinner ${dish}`) })
}
/** The same day, once guests have had breakfast. */
const fed = (state: WholeState) => after(atTime(state, 11 * 60), 5)
const picked = (state: WholeState) => stoveOf(state, config).picked
/** Once dinner is on the table that evening. */
const evening = (state: WholeState) =>
  until(after(atTime(state, DINNER.at - 2), 1), isOn)

describe.each([{ players: ["ann"] }, { players: ["ann", "bob"] }])(
  "the stove of $players",
  ({ players }) => {
    const start = morning(players)
    const last = players.at(-1)!

    it("asks what there is for dinner, from getting up until it is served", () => {
      expect(doesAt(start, last)).toBe("dinner")
      const at = (minutes: number) => after(atTime(start, minutes), 1)
      expect(doesAt(at(DINNER.at - 5), last)).toBe("dinner")
      expect(doesAt(at(wakeAt - 5), last)).not.toBe("dinner")
      expect(doesAt(withAt(evening(start), stove), last)).not.toBe("dinner")
      const none = { ...start, kitchen: null }
      expect(doesAt(none, last)).not.toBe("dinner")
    })

    it("has the usual one unless somebody picks another, which all see, and can change", () => {
      expect(picked(start)).toBe("usual")
      const soup = pick(start, "soup", last)
      expect(picked(soup)).toBe("soup")
      const feast = pick(soup, "feast")
      expect(picked(feast)).toBe("feast")
      for (const state of [open(start, last), soup, feast])
        expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
      expect(dishOf(evening(start).dinner!)).toBe("usual")
      expect(dishOf(evening(soup).dinner!)).toBe("soup")
      expect(dishOf(evening(feast).dinner!)).toBe("feast")
    })

    it("leaves E to the sink for who stands there", () => {
      const holding = { ...NO_INPUT, interactHeld: true }
      const washes = (state: WholeState) => {
        const at = withAt(state, beside("sink"))
        const pressed = after(at, 1, {
          ann: { ...holding, interactPressed: true },
        })
        return after(pressed, 10, { ann: holding })
      }
      const dirty = {
        ...start,
        kitchen: { ...start.kitchen!, sink: 2 },
      }
      expect(doesAt(withAt(dirty, beside("sink")), "ann")).not.toBe("dinner")
      const now = washes(dirty)
      expect(now.town!.looks?.ann).toBeUndefined()
      expect(now.kitchen!.work ?? 0).toBeGreaterThan(0)
    })

    it("can be changed as long as one is to be cooked, also once all guests have left", () => {
      const day = dayOf(timeOf(start, config), config)
      const food = start.guests.map(({ id }) => id)
      const ate = withTown(start, { supplied: { day, food } })
      const feast = pick(ate, "feast")
      const empty = withTown({ ...feast, guests: [] }, { looks: undefined })
      expect(doesAt(empty, last)).toBe("dinner")
      const soup = pick(empty, "soup")
      expect(picked(soup)).toBe("soup")
    })

    it("counts for that day only", () => {
      const soup = evening(pick(start, "soup"))
      const next = after(atTime(soup, DAY + wakeAt + 5), 1)
      expect(picked(next)).toBe("usual")
    })

    it("closes for who walks away, and once dinner is served", () => {
      const looking = open(start, "ann")
      expect(looking.town!.looks?.ann).toBeDefined()
      const walks = after(looking, 1, { ann: { ...NO_INPUT, moveX: 1 } })
      expect(walks.town!.looks?.ann).toBeUndefined()
      const late = after(
        { ...atTime(start, DINNER.at - 1), town: looking.town },
        1,
      )
      expect(late.town!.looks?.ann).toBeDefined()
      expect(after(until(late, isOn), 1).town!.looks?.ann).toBeUndefined()
    })

    it("has a feast take a good thing too, and more food", () => {
      const before = after(atTime(pick(start, "feast"), DINNER.at - 2), 1)
      const served = until(before, isOn)
      expect(innHas(before.town!, GOOD)).toBe(1)
      expect(innHas(served.town!, GOOD)).toBe(0)
      const { feast } = forDinner(headsOf(before).length)
      expect(portionsOf(served.town!)).toBe(portionsOf(before.town!) - feast)
    })

    it("has each guest who sits down to a feast pay for it once, and for nothing else", () => {
      const paidFor = (dish: Dish) => {
        const served = evening(pick(start, dish))
        const over = after(atTime(after(served, 400), DINNER.at + 100), 1)
        const ate = over.guests.filter((guest) => guest.dined !== undefined)
        expect(ate.length).toBeGreaterThan(0)
        const paid = (over.earned?.inAll ?? 0) - (start.earned?.inAll ?? 0)
        return { paid, many: ate.length }
      }
      const { paid, many } = paidFor("feast")
      expect(paid).toBe(many * FEAST.pays)
      expect(paidFor("usual").paid).toBe(0)
    })

    it("makes the best that there is enough for, if there is too little", () => {
      const feast = pick(start, "feast")
      const without = evening(withTown(feast, { chest: [] }))
      expect(dishOf(without.dinner!)).toBe("usual")
      expect(stoveOf(without, config).fellShort).toBe(true)
      const before = after(atTime(fed(feast), DINNER.at - 2), 1)
      const { stock } = before.town!
      const poor = withTown(before, { stock: { ...stock, food: 0 } })
      const { opened: _, ...town } = poor.town!
      void _
      const soup = until({ ...poor, town }, isOn)
      expect(dishOf(soup.dinner!)).toBe("soup")
      expect(innHas(soup.town!, GOOD)).toBe(1)
      expect(stoveOf(soup, config).fellShort).toBe(true)
      expect(stoveOf(evening(feast), config).fellShort).toBe(false)
    })
  },
)

it("says of each dinner what it takes, and whether there is enough", () => {
  const start = after(atTime(fed(morning(["ann"])), DINNER.at - 60), 1)
  const { offers, food } = stoveOf(start, config)
  const takes = forDinner(headsOf(start).length)
  expect(offers.map(({ dish }) => dish)).toEqual(["soup", "usual", "feast"])
  for (const { dish, portions, lacks } of offers) {
    expect(portions).toBe(takes[dish])
    expect(lacks).toBeNull()
  }
  expect(food).toBe(portionsOf(start.town!))
  const lacksOf = (state: WholeState) =>
    stoveOf(state, config).offers.map(({ lacks }) => lacks)
  const plain = withTown(start, { chest: [] })
  expect(lacksOf(plain)).toEqual([null, null, "good"])
  // Soup is made of what breakfast left, if there was any.
  const { stock } = start.town!
  const bare = { stock: { ...stock, food: 0 }, opened: undefined }
  expect(lacksOf(withTown(start, bare))).toEqual([null, "food", "food"])
  const hungry = withTown(morning(["ann"]), bare)
  expect(lacksOf(hungry)).toEqual(["food", "food", "food"])
})

it("counts out what breakfast will take first, as long as there was none", () => {
  const start = morning(["ann"])
  const { food } = stoveOf(start, config)
  expect(food).toBeLessThan(portionsOf(start.town!))
  const later = fed(start)
  expect(stoveOf(later, config).food).toBe(food)
  expect(portionsOf(later.town!)).toBe(food)
})
