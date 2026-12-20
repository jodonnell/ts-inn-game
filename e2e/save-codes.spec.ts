import { writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { press, test } from "./helpers/friends"
import { getState, hasStarted } from "./helpers/newGame"

/** Ids of games, as they are made up for them. */
const G1 = "G".repeat(24)
const G2 = "H".repeat(24)

const TAKE = "Take your game to another computer"
const BRING = "Bring in a game from another computer"
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name })

/** So many hours into play, without its scene. */
const after = (hours: number, players: string[]) => ({
  ...createGame(innWorld, { seed: 1, players }),
  step: (hours * CONFIG.stepsPerDay) / 24,
})
const ALONE = "inn-game/save/alone"
const TOGETHER = "inn-game/save/together"
const keep = async (page: Page, key: string, text: string) => {
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
    key,
    text,
  ] as const)
  await page.reload()
}
const kept = (page: Page, key: string) =>
  page.evaluate((key) => localStorage.getItem(key), key)

test("moves a game alone to another browser", async ({
  openPage,
  openElsewhere,
}) => {
  const here = await openPage()
  await keep(here, ALONE, writeSave(after(2, ["p1"])))
  await press(here, TAKE)
  await expect(button(here, "Copy the code")).toBeFocused()
  await press(here, "Copy the code")
  await expect(here.getByText(/^Copied/)).toBeVisible()
  const code = await here.title()
  expect(code.length).toBeLessThan(1000)

  const there = await openElsewhere()
  await press(there, BRING)
  const field = there.getByLabel("Save code")
  await expect(field).toBeFocused()
  await field.fill(code.slice(0, -20))
  await there.keyboard.press("Enter")
  await expect(there.getByRole("alert")).toContainText("cut short")
  // As a chat app may have broken it up
  await field.fill(`  ${code.replace(/.{40}/g, "$& ")} `)
  await there.keyboard.press("Enter")
  await expect(button(there, "Continue Friday, Spring 13 07:32")).toBeFocused()
  await there.keyboard.press("e")
  await hasStarted(there)
  expect((await getState(there)).players).toEqual(after(2, ["p1"]).players)
})

for (const [width, height] of [
  [1440, 900],
  [390, 700],
]) {
  test(`the two ways are below the game's own, ${width} wide`, async ({
    openPage,
  }) => {
    const page = await openPage()
    await page.setViewportSize({ width, height })
    await keep(page, ALONE, writeSave(after(2, ["p1"])))
    const boxOf = async (name: string | RegExp) =>
      (await button(page, name).boundingBox())!
    const friend = await boxOf("Play with a friend")
    const [take, bring] = [await boxOf(TAKE), await boxOf(BRING)]
    expect(take.y).toBeGreaterThan(friend.y + friend.height)
    expect(bring.y).toBeGreaterThan(take.y + take.height)
    for (const { x, width: wide, height: high } of [take, bring]) {
      expect(Math.abs(x + wide / 2 - width / 2)).toBeLessThan(2)
      // Enough for a finger
      expect(high).toBeGreaterThanOrEqual(44)
      // On one line, and smaller
      expect(high).toBeLessThan(friend.height)
    }
    const howTo = (await page.locator(".how-to").boundingBox())!
    expect(howTo.y + howTo.height).toBeLessThan(height - 12)
    // Light words on the dark, as they are not what one comes here for
    expect(
      await button(page, BRING).evaluate((each) => {
        const style = getComputedStyle(each)
        const { color, backgroundColor, borderColor } = style
        return [color, backgroundColor, borderColor, style.textDecorationLine]
      }),
    ).toEqual([
      ...["rgb(253, 243, 223)", "rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"],
      "underline",
    ])
  })
}

test("the two ways can be read under the mouse too", async ({ openPage }) => {
  const page = await openPage()
  await button(page, BRING).hover()
  expect(
    await button(page, BRING).evaluate((each) => getComputedStyle(each).color),
  ).toBe("rgb(58, 38, 29)")
})

test("what brings a game in stands out", async ({ openPage }) => {
  const page = await openPage()
  await press(page, BRING)
  expect(
    await button(page, "Bring it in").evaluate(
      (each) => getComputedStyle(each).backgroundColor,
    ),
  ).toBe("rgb(168, 69, 47)")
})

test("says that it has copied as the lobby does", async ({ openPage }) => {
  const page = await openPage()
  await keep(page, ALONE, writeSave(after(2, ["p1"])))
  await press(page, TAKE)
  await press(page, "Copy the code")
  expect(
    await page
      .getByText(/^Copied/)
      .evaluate((each) => getComputedStyle(each).color),
  ).toBe("rgb(34, 102, 94)")
})

test("asks before a game with a friend takes another one's place", async ({
  openPage,
  openElsewhere,
}) => {
  const both = ["p1", "p2"]
  const here = await openPage()
  await keep(here, TOGETHER, writeSave(after(2, both), { game: G1 }))
  await press(here, "Play with a friend")
  await press(here, TAKE)
  await press(here, "Copy the code")
  await expect(here.getByText(/^Copied/)).toBeVisible()
  const code = await here.title()

  const there = await openElsewhere()
  const other = writeSave(after(5, both), { game: G2 })
  await keep(there, TOGETHER, other)
  const bringIn = async () => {
    await press(there, BRING)
    await there.getByLabel("Save code").fill(code)
    await there.keyboard.press("Enter")
    await expect(there.getByText(/^Saved here: .* 10:32$/)).toBeVisible()
    await expect(there.getByText(/^In the code: .* 07:32$/)).toBeVisible()
    await expect(button(there, "Back")).toBeFocused()
  }
  await bringIn()
  await there.keyboard.press("Escape")
  expect(await kept(there, TOGETHER)).toBe(other)
  await press(there, "Back")
  await bringIn()
  await there.keyboard.press("ArrowDown")
  await there.keyboard.press("e")
  await expect(button(there, "Continue Friday, Spring 13 07:32")).toBeFocused()
  const saved = JSON.parse((await kept(there, TOGETHER))!) as object
  expect(saved).toMatchObject({ game: G1, state: after(2, both) })
})

for (const [width, height] of [
  [1440, 900],
  [390, 700],
]) {
  test(`all of it fits in a window ${width} wide`, async ({ openPage }) => {
    const page = await openPage()
    await page.setViewportSize({ width, height })
    const fits = async (text: string | RegExp) => {
      await expect(page.locator(".start").getByText(text)).toBeVisible()
      const all = page.locator(".start :is(button, p, input)")
      for (const each of await all.all()) {
        const box = (await each.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(12)
        expect(box.x + box.width).toBeLessThanOrEqual(width - 12)
      }
      const start = page.locator(".start")
      expect(
        await start.evaluate((it) => [
          it.scrollWidth - it.clientWidth,
          it.scrollHeight - it.clientHeight,
        ]),
      ).toEqual([0, 0])
    }
    const es = async () => page.goto("/?new&e2e=1&locale=es")
    await es()
    await fits("Traer una partida de otro ordenador")
    await keep(page, ALONE, writeSave(after(2, ["p1"])))
    await fits("Llevar tu partida a otro ordenador")
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error("No"))
    })
    await press(page, "Llevar tu partida a otro ordenador")
    await press(page, "Copiar el código")
    await fits(/^Tu navegador no ha dejado copiarlo/)
    const code = await page.getByLabel("Código de la partida").inputValue()
    await press(page, "Volver")
    await press(page, "Traer una partida de otro ordenador")
    await page.getByLabel("Código de la partida").fill(code.slice(1))
    await press(page, "Traerla")
    await fits(/^Eso no es un código/)
    await page.getByLabel("Código de la partida").fill(code)
    await press(page, "Traerla")
    await fits(/^En el código/)
  })
}
