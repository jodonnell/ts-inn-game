import { HOME_WORDS } from "@/src/game/ui/homeWords"
import { STOVE_WORDS } from "@/src/game/ui/stoveWords"
import { expect, type Page } from "@playwright/test"
import { afternoonInTown } from "@/src/game/sim/begin"
import { FIRST_DAY, TOWN_CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { packOf } from "@/src/outside/town/sim/packing"
import { newGuestId, newcomer } from "@/src/sim/arrivals"
import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { beside, withoutAskers } from "../../test/game/sim/days"
import { test } from "../helpers/drawing"

/* A day at the inn that lives on what is brought home, by the keys. */

const HOUR = 60
/** Alone there at some hour, with nobody at the desk, on the next day if it was later than that. */
const at = (
  hour: number,
  place: Readonly<{ x: number; y: number }>,
  trial?: Parameters<typeof afternoonInTown>[3],
): WholeState => {
  const state = withoutAskers(
    afternoonInTown(
      ...([
        innWorld,
        { seed: 5, players: ["p1"] },
        TOWN_CONFIG,
        trial,
      ] as const),
    ),
  )
  const now = minutesIntoDay(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const later = (hour * HOUR - now + 24 * HOUR) % (24 * HOUR)
  return {
    ...state,
    step: state.step + Math.round(stepsIn(later, TOWN_CONFIG)),
    players: state.players.map((each) => ({ ...each, place })),
  }
}
/** An inn in which nothing is left to build, so that a room is free. */
const allBuilt = {
  begins: FIRST_DAY * 24 * HOUR + 15 * HOUR,
  prepare: (morning: WholeState) => morning,
}
const open = async (page: Page, state: WholeState) => {
  await page.addInitScript((state) => {
    window.__newGameTestTown = () => state
  }, state)
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
}
const townOf = async (page: Page) =>
  (await page.evaluate(() => window.__newGameTestApi!.getState())).town!

test("one takes food out of the larder with E", async ({ page }) => {
  await open(page, at(7.5, beside("larder")))
  await expect(page.getByText(HOME_WORDS.en.breakfast.does.fetch)).toBeVisible()
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await townOf(page)).breakfast?.carries)
    .toBe("p1")
})

test("one picks a feast at the stove with the keys, and goes on", async ({
  page,
}) => {
  await page.goto("/?new&e2e=1&event=town-dinner")
  await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
  // Not over a row as the panel opens, which would mark that one
  await page.mouse.move(0, 0)
  const title = page.getByText(STOVE_WORDS.en.title)
  await page.keyboard.press("e")
  await expect(title).toBeVisible()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  // What is pressed as soon as it opens doesn't count yet.
  await expect(async () => {
    await page.keyboard.press("e")
    expect((await townOf(page)).tonight?.dish).toBe("feast")
  }).toPass()
  await page.keyboard.press("Tab")
  await expect(title).toHaveCount(0)
})

test("one gives a guest with E what they have asked for", async ({ page }) => {
  const table = beside("table")
  const state = at(16, table)
  const guest = state.guests.find(({ room }) => room === "room-3")!
  const spot = innWorld.seats.find(({ down }) => down !== undefined)!
  await open(page, {
    ...state,
    players: state.players.map((each) => ({ ...each, place: spot.beside })),
    guests: state.guests.map((each) =>
      each === guest
        ? {
            ...{ ...each, plan: "sit" as const, doing: "sitting" as const },
            ...{ seat: spot.id, place: spot.down, busyUntil: 100_000 },
          }
        : each,
    ),
    town: {
      ...state.town!,
      favor: { guest: guest.id, what: "comb", since: state.step },
      chest: packOf(["comb"], 40),
    },
  })
  await expect(page.getByText("would like a comb")).toBeVisible()
  await expect(page.getByText("Give them a comb")).toBeVisible()
  await page.keyboard.press("e")
  await expect.poll(async () => (await townOf(page)).favor?.over).toBe("got")
})

test("who asks for a room says that they would pay in water, and one can say yes", async ({
  page,
}) => {
  const { x, y } = innWorld.desk
  const state = at(16, { x: x - 3200, y: y + 4180 }, allBuilt)
  const came = state.arrivals.came + 1
  const { guest } = newcomer(innWorld.desk, state, TOWN_CONFIG)
  await open(page, {
    ...state,
    arrivals: { ...state.arrivals, came },
    guests: [
      // Nobody else waits at the desk.
      ...state.guests.filter(({ room }) => room !== null),
      {
        ...{ ...guest, id: newGuestId(came), plan: "wait" as const },
        offers: "water" as const,
      },
    ],
  })
  await expect(
    page.locator(".aloud").filter({ hasText: "pay in water" }),
  ).toHaveCount(1)
  await expect(page.getByText(/Yes, we do/).first()).toBeVisible()
})
