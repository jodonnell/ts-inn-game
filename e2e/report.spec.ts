import { writeSave } from "@/src/save/format"
import { quietInn as innWorld } from "../test/quietInn"
import { createGame, type GameState } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, hasStarted } from "./helpers/newGame"

const game = createGame(innWorld, { seed: 1, players: ["p1"] })
/**
 * On a busy day two have checked out, one of them with much to say of it. Nobody
 * has made up the master bedroom, or emptied the bin of room 3. There is seldom
 * more to tell of, and then the list scrolls.
 */
const SAVED: GameState = {
  ...{ ...game, step: 4000, mud: [], guests: [] },
  players: game.players.map((each) => ({ ...each, inBed: 0, reads: 0 })),
  bins: { ...game.bins, "room-3": 1 },
  litter: Object.fromEntries(
    Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
  ),
  payments: [
    {
      ...{ guest: "pat", room: "room-3", amount: 50, fullPrice: 200 },
      ...{ stars: 1, paidAt: 10 },
      reasons: ["both", "longWait"],
    },
    {
      ...{ guest: "kim", room: "room-2", amount: 100, fullPrice: 100 },
      ...{ stars: 4, paidAt: 20 },
      reasons: [],
    },
  ],
}

const goOn = async (page: Page, search = "") => {
  await page.goto(`/?new&e2e=1${search}`)
  await page.getByRole("button", { name: /^Continu/ }).click()
  await hasStarted(page)
}
const openSaved = async (page: Page, search = "") => {
  await page.goto("/?new&e2e=1")
  await page.evaluate(
    (text) => localStorage.setItem("inn-game/save/alone", text),
    writeSave(SAVED),
  )
  await goOn(page, search)
}
const report = (page: Page) => page.getByRole("dialog")
/** The controls learn that it can be closed as the next step begins. */
const canClose = async (page: Page) => {
  await expect.poll(async () => (await getState(page)).players[0].reads).toBe(0)
  const { step } = await getState(page)
  await expect
    .poll(async () => (await getState(page)).step)
    .toBeGreaterThan(step)
}

test("comes back after a reload until it is closed", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await openSaved(page)
  await expect(report(page)).toContainText("Taken in today$150")
  await expect(report(page).getByRole("button")).toBeFocused()

  await goOn(page)
  await expect(report(page)).toBeVisible()
  await canClose(page)
  await report(page).getByRole("button", { name: "Continue" }).click()
  await expect(report(page)).toContainText("Mortgage")
  await canClose(page)
  await report(page).getByRole("button", { name: "Pay $100" }).click()
  await expect(report(page)).toContainText("The shop")
  await canClose(page)
  await report(page).getByRole("button", { name: "Goodnight" }).click()
  await expect(report(page)).toBeHidden()
})

for (const [width, height] of [
  [1440, 900],
  [390, 700],
  [480, 320],
]) {
  test(`all of it fits in a window of ${width} by ${height}`, async ({
    page,
  }) => {
    // Or it would still be on its way down.
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width, height })
    await openSaved(page, "&locale=es")
    await expect(report(page)).toContainText("La habitación principal")
    await expect(report(page)).toContainText("papelera de la habitación 3")
    for (const each of [report(page), report(page).getByRole("button")]) {
      const box = (await each.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(8)
      expect(box.y).toBeGreaterThanOrEqual(8)
      expect(box.x + box.width).toBeLessThanOrEqual(width - 8)
      expect(box.y + box.height).toBeLessThanOrEqual(height - 8)
    }
    // The keys don't scroll it.
    const hidden = await report(page)
      .locator(".paper")
      .evaluate((it) => it.scrollHeight - it.clientHeight)
    expect(hidden).toBe(0)
  })
}

test("only the stars they gave are solid in the colours of the system", async ({
  page,
}) => {
  // Still, as a star on its way down is nowhere for long.
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" })
  await openSaved(page)
  const stars = report(page).getByRole("img").first().locator("i")
  await expect(stars).toHaveCount(5)
  // What is cut out of a star can't be pointed at either.
  const solid = await stars.evaluateAll((all) =>
    all.map((star) => {
      const { x, y, width, height } = star.getBoundingClientRect()
      const middle = [x + width / 2, y + 0.55 * height] as const
      return document.elementFromPoint(...middle) === star
    }),
  )
  expect(solid).toEqual([true, false, false, false, false])
  // All in the colour of the text, whatever the system has for that.
  const colours = await stars.evaluateAll((all) =>
    all.map((star) => getComputedStyle(star).backgroundColor),
  )
  const text = await report(page).evaluate((it) => getComputedStyle(it).color)
  expect(colours).toEqual(colours.map(() => text))
})
