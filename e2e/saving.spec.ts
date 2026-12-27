import { readSave, SAVE_VERSION, writeSave } from "@/src/save/format"
import { clockAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/fastGame"
import {
  getState,
  goToLobby,
  hasStarted,
  playedOnTo,
  skipScene,
  startNewGame,
  takeKey,
  withoutPatience,
} from "./helpers/newGame"

const KEY = "inn-game/save/alone"
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name })

const kept = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), KEY)
const stateKept = async (page: Page): Promise<GameState> => {
  const read = readSave(await kept(page))
  if (!read.ok) throw new Error(`The game kept can't be read: ${read.problem}`)
  return read.state
}

/** Opens the menu with this kept in the browser, but only the first time. */
const openWith = async (page: Page, text: string, search = "") => {
  await page.goto("/?new&e2e=1")
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
    KEY,
    text,
  ] as const)
  await page.goto(`/?new&e2e=1${search}`)
}

/** Two hours into play, without its scene. */
const SAVED = writeSave({
  ...createGame(innWorld, { seed: 1, players: ["p1"] }),
  step: CONFIG.stepsPerDay / 12,
})
const SAVED_TOGETHER = writeSave({
  ...createGame(innWorld, { seed: 1, players: ["p1", "p2"] }),
  step: CONFIG.stepsPerDay / 12,
})
const NEWER = JSON.stringify({ version: 999, state: {} })

test("goes on where it was after a reload, and after the menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToLobby(page)
  await takeKey(page, "room-5")
  const before = await getState(page)

  await page.reload()
  await expect(button(page, /^Continue/)).toBeFocused()
  const saved = await stateKept(page)
  // Mostly within the first hour, but a busy computer can take longer.
  const { hour, minute } = clockAt(playStepAt(saved))
  const time = [hour, minute].map((n) => String(n).padStart(2, "0")).join(":")
  await expect(button(page, /^Continue/)).toContainText(
    `Friday, Spring 13 ${time}`,
  )
  expect(saved.step).toBeGreaterThanOrEqual(before.step)
  expect(saved.players).toEqual(before.players)

  // Caught in the page as soon as there is one: the game goes on fast, and on a
  // busy computer the page can take seconds to answer.
  const first = page.waitForFunction(() => window.__newGameTestApi?.getState())
  await page.keyboard.press("e")
  const after = (await (await first).jsonValue())!
  expect(after.step - saved.step).toBeLessThan(3 * CONFIG.stepsPerSecond)
  // A guest may just wake up in these few steps.
  expect(withoutPatience(after)).toEqual(
    withoutPatience(playedOnTo(after.step, saved)),
  )
  // At once as it was, and not out of the black of the scene
  expect(
    await page.locator("canvas").evaluate((canvas) => canvas.style.filter),
  ).toBe("")
  await expect(page.locator(".clock")).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(page.getByText("It's saved, so you can leave")).toBeVisible()
  const left = await getState(page)
  await button(page, "Leave the game").click()
  await expect(button(page, /^Continue/)).toBeFocused()
  expect(await stateKept(page)).toEqual(left)
})

test("asks before a new game takes the place of the saved one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await openWith(page, SAVED)
  await expect(button(page, "Continue Friday, Spring 13 07:32")).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("e")
  await expect(
    page.getByRole("heading", { name: "Start a new game?" }),
  ).toBeVisible()
  await expect(button(page, "Back")).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(button(page, /^Continue/)).toBeFocused()
  expect(await kept(page)).toBe(SAVED)

  await button(page, "Play alone").click()
  await button(page, "Start a new game").click()
  await hasStarted(page)
  expect((await getState(page)).playFrom).toBeNull()
  await expect
    .poll(async () => (await stateKept(page)).playFrom, { timeout: 10_000 })
    .toBeNull()
})

test("keeps what it can't read until the player gives it up", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await openWith(page, NEWER)
  await expect(page.getByText(/Refresh the page/)).toBeVisible()
  await expect(button(page, /^Continue/)).toHaveCount(0)
  await button(page, "Play alone").click()
  await expect(page.getByText(/Refresh the page/)).toBeVisible()
  expect(await kept(page)).toBe(NEWER)
  await button(page, "Start a new game").click()
  await hasStarted(page)
  await expect
    .poll(() => kept(page), { timeout: 10_000 })
    .toContain(`"version":${SAVE_VERSION},`)
  expect(
    await page.evaluate(
      (key) => localStorage.getItem(`${key}/unreadable`),
      KEY,
    ),
  ).toBe(NEWER)
})

test("ends in one window once another goes on with it", async ({
  page: old,
  context,
}) => {
  await old.setViewportSize({ width: 480, height: 320 })
  await openWith(old, SAVED)
  await button(old, /^Continue/).click()
  await hasStarted(old)
  await expect
    .poll(async () => (await stateKept(old)).step)
    .toBeGreaterThan(1500)

  const other = await context.newPage()
  await other.setViewportSize({ width: 480, height: 320 })
  await other.goto("/?new&e2e=1")
  await button(other, /^Continue/).click()
  await hasStarted(other)

  await old.bringToFront()
  await expect(old.getByRole("status")).toContainText("another window")
  await expect(old.locator("canvas")).toHaveCount(0)
  await expect(button(old, /^Continue/)).toBeFocused()
  await other.bringToFront()
  const later = (await getState(other)).step
  // As old as it is, the first one leaves the newer game alone.
  await old.reload()
  await other.keyboard.press("Escape")
  await button(other, "Leave the game").click()
  expect((await stateKept(old)).step).toBeGreaterThanOrEqual(later)
  await expect(other.getByRole("status")).toHaveCount(0)
})

for (const [width, height] of [
  [1440, 900],
  [390, 700],
]) {
  test(`all of it fits and reads well in a window ${width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    /** Once this is there, as nothing waits for what `all` gives. */
    const fits = async (text: string | RegExp) => {
      await expect(page.locator(".start").getByText(text)).toBeVisible()
      for (const each of await page.locator(".start :is(button, p)").all()) {
        const box = (await each.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(12)
        expect(box.x + box.width).toBeLessThanOrEqual(width - 12)
        // Lines that are too long are hard to read.
        expect(box.width).toBeLessThan(560)
      }
      const start = page.locator(".start")
      expect(
        await start.evaluate((it) => it.scrollWidth - it.clientWidth),
      ).toBe(0)
    }
    await openWith(page, SAVED, "&locale=es")
    // The day stands under the word, and smaller.
    const go = button(page, /^Continuar/)
    const day = go.locator("small")
    const [outer, inner] = [await go.boundingBox(), await day.boundingBox()]
    expect(inner!.y).toBeGreaterThan(outer!.y + outer!.height * 0.45)
    expect(inner!.height).toBeLessThan(outer!.height / 2)
    await fits("Continuar partida")
    await button(page, "Jugar a solas").click()
    await fits("¿Empezar una partida nueva?")
    await openWith(page, NEWER, "&locale=es")
    await fits(/Recarga la página/)
    await button(page, "Jugar a solas").click()
    await fits("¿Empezar una partida nueva?")

    // And with a friend
    await page.evaluate(
      ([text]) => localStorage.setItem("inn-game/save/together", text),
      [SAVED_TOGETHER],
    )
    await page.reload()
    await button(page, "Jugar con alguien").click()
    await fits("Continuar partida")
    const goOn = button(page, /^Continuar/)
    await expect(goOn).toBeFocused()
    const colorOf = (each: typeof goOn) =>
      each.evaluate((element) => getComputedStyle(element).color)
    // Light on the dark button, as the word above it
    expect(await colorOf(goOn.locator("small"))).toBe(await colorOf(goOn))
    await button(page, "Crear una partida nueva").click()
    await fits("¿Empezar una partida nueva?")
  })
}

for (const search of ["&seat=1", "&poses"]) {
  test(`saves nothing in a window for trying things out: ${search}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 240 })
    await page.goto(`/?new&e2e=1${search}`)
    if (search === "&seat=1") {
      const other = await context.newPage()
      await other.setViewportSize({ width: 320, height: 240 })
      await other.goto("/?new&e2e=1&seat=2")
      await hasStarted(page)
    } else await expect(page.locator("canvas")).toBeVisible()
    await page.waitForTimeout(1000)
    await page.reload()
    expect(await page.evaluate(() => localStorage.length)).toBe(0)
  })
}
