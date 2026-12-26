import { innWorld } from "@/src/sim/rooms"
import { createGame, type Drink, type GameState } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { spotIn } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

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

  const { guests } = createGame(innWorld, { seed: 1, players: ["ann"] })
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
