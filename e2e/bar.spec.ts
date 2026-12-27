import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { Seat } from "@/src/sim/seats"
import { type Drink, type GameState, type Townsperson } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { spotIn } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"
import { busyMorning } from "../test/sim/busyMorning"

const BEHIND = spotIn("bar", 8, 2.6)

test("an evening in the bar, from the orders to the washing up, makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm: GameState = {
    ...momentAt(24 + 20, BEHIND),
    ...{ innOwns: ["bar"], bar: { opensOn: 0 } },
  }
  const { step } = calm
  await showInn(page, calm)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  const { guests } = busyMorning(innWorld, { seed: 1, players: ["ann"] })
  const making = (drink: Drink, more = {}): Partial<GameState> => ({
    bar: {
      ...{ opensOn: 0, pours: { [drink]: { by: "ann", steps: 9, ...more } } },
    },
  })
  const drinks = ["whiskey", "beer", "cocktail"] as const
  // For three of them to order one each
  expect(guests.length).toBeGreaterThanOrEqual(drinks.length)
  const moments: Partial<GameState>[] = [
    // Each has another order, and then a glass of it.
    {
      guests: guests.slice(0, 3).map((guest, i) => {
        const { id, down } = innWorld.barSeats![i]
        return {
          ...{ ...guest, plan: "sit", doing: "sitting" },
          ...{ seat: id, place: down },
          bar: { day: 1, most: 3, wants: drinks[i], since: step - 1 },
        }
      }),
    },
    ...drinks.map((drink) => making(drink)),
    // Beer that runs over
    making("beer", { steps: 99 }),
    {
      bar: {
        opensOn: 0,
        glasses: {
          "glass-1": { drink: "whiskey", at: { kind: "carried", by: "ann" } },
          "glass-2": {
            drink: "cocktail",
            at: { kind: "seat", seat: innWorld.barSeats![0].id },
          },
          "glass-3": { at: { kind: "sink" } },
        },
      },
    },
  ]
  for (const moment of moments) {
    await showInn(page, { ...calm, ...moment })
    expect(await programs()).toBe(before)
  }
})

test("a full bar of people from the town, who come, drink, sleep and go home, makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm: GameState = {
    ...momentAt(24 + 20, BEHIND),
    ...{ innOwns: ["bar"], bar: { opensOn: 0 } },
  }
  const { step } = calm
  await showInn(page, calm)
  const before = await programs()

  const { looks, regulars } = CONFIG.bar.town
  const all = [
    ...Array.from({ length: looks.to - looks.from }, (_, i) => looks.from + i),
    ...Object.values(regulars).map(({ look }) => look),
  ]
  const seats = innWorld.barSeats!
  /** As many of them as there are seats, all of whom do this. */
  const full = (what: (seat: Seat) => Partial<Townsperson>): GameState => {
    const people = seats.map((seat, i): Townsperson => ({
      ...{ id: `town-1-${i + 1}`, look: all[i % all.length], since: step - 1 },
      ...{ place: seat.down, does: "sits", bar: { day: 1, most: 3 } },
      ...what(seat),
    }))
    const town = { random: 1, day: 1, came: people.length, next: 0, word: 1 }
    return { ...calm, bar: { opensOn: 0, town: { ...town, people } } }
  }
  const sits = { day: 1, most: 3, had: 3 }
  for (const moment of [
    full(({ beside }) => ({ does: "comes", place: beside })),
    full(({ id }) => ({
      ...{ seat: id, says: { line: "waltOrders", since: step - 1 } },
      bar: { ...sits, wants: "beer", since: step - 1 },
    })),
    full(({ id }) => ({ seat: id, bar: { ...sits, asleep: true } })),
    full(({ beside }) => ({
      ...{ does: "leaves", place: beside, tipsy: { voice: "loudly" } },
      says: { line: "sings", since: step - 1 },
    })),
  ]) {
    await showInn(page, moment)
    expect(await programs()).toBe(before)
  }
})
