import { writeSave } from "@/src/save/format"
import { quietInn as innWorld } from "../test/quietInn"
import { CONFIG } from "@/src/sim/config"
import { junkOf } from "@/src/sim/junk"
import { amountFor } from "@/src/sim/money"
import { type GameState } from "@/src/sim/state"
import { createWords } from "@/src/ui/words"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { stepAt } from "./helpers/innView"
import { getState, hasStarted } from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

const game = busyMorning(innWorld, { seed: 1, players: ["p1"] })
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
      ...{ guest: "pat", room: "room-3", fullPrice: 200 },
      amount: amountFor(200, 1, CONFIG),
      ...{ stars: 1, paidAt: 10 },
      reasons: ["both", "longWait"],
    },
    {
      ...{ guest: "kim", room: "room-2", fullPrice: 100 },
      amount: amountFor(100, 4, CONFIG),
      ...{ stars: 4, paidAt: 20 },
      reasons: [],
    },
  ],
}

/** All that they have paid. */
const TAKEN = SAVED.payments.reduce((sum, { amount }) => sum + amount, 0)

const goOn = async (page: Page, search = "") => {
  await page.goto(`/?new&e2e=1${search}`)
  await page.getByRole("button", { name: /^Continu/ }).click()
  await hasStarted(page)
}
const openSaved = async (page: Page, search = "", saved = SAVED) => {
  await page.goto("/?new&e2e=1")
  await page.evaluate(
    (text) => localStorage.setItem("inn-game/save/alone", text),
    writeSave(saved),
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
  await expect(report(page)).toContainText(`Taken in today$${TAKEN}`)
  await expect(report(page).getByRole("button")).toBeFocused()

  await goOn(page)
  await expect(report(page)).toBeVisible()
  await canClose(page)
  await report(page).getByRole("button", { name: "Continue" }).click()
  await expect(report(page)).toContainText("Mortgage")
  await canClose(page)
  const pay = `Pay $${CONFIG.mortgage.perDay}`
  await report(page).getByRole("button", { name: pay }).click()
  await expect(report(page)).toContainText("The shop")
  await canClose(page)
  await report(page).getByRole("button", { name: "Goodnight" }).click()
  await expect(report(page)).toBeHidden()
})

/** The last evening on which the bill tells of the weather to come. */
const STORM_NEXT =
  Math.max(...CONFIG.weather.map(({ from }) => Math.floor(from / (24 * 60)))) -
  1
/** What the bank writes in Spanish on each evening in a row, and on which it is longest. */
const LETTERS = ([1, 2, 3] as const).map(
  (id) => createWords("es").letter(id).text,
)
const lengths = LETTERS.map(({ length }) => length)
const LONGEST = lengths.indexOf(Math.max(...lengths))
/**
 * The bill with all that it can have on it, tomorrow's weather too, too little money to pay
 * it, and the longest letter from the bank.
 */
const LARGEST_BILL: GameState = {
  ...SAVED,
  paidUp: STORM_NEXT - (LONGEST + 1),
  step: stepAt(STORM_NEXT * 24 + 22),
  players: SAVED.players.map((each) => ({
    ...{ ...each, page: "mortgage", inBed: STORM_NEXT },
  })),
  handyman: { hired: [STORM_NEXT], random: 1, day: STORM_NEXT - 1 },
}

/** The same with something to sell for it. */
const BILL_WITH_SALE: GameState = {
  ...LARGEST_BILL,
  junk: Object.fromEntries(
    [...junkOf(innWorld).keys()].map((id) => [id, "gone"]),
  ),
}

/** The shop with all that it can have, and no money, which is too little for all but Sally. */
const FULLEST_SHOP: GameState = {
  ...SAVED,
  step: stepAt(24 + 22),
  players: SAVED.players.map((each) => ({ ...each, page: "shop", inBed: 1 })),
  ...{
    closedRooms: ["room-4", "room-5"],
    stormHit: { "room-4": 0, "room-5": 0 },
  },
  spent: { ...SAVED.spent, mortgage: TAKEN },
}

/** The same with a kitchen, for which there are the menu, the chef and the bar to buy besides. */
const WITH_KITCHEN: GameState = {
  ...FULLEST_SHOP,
  innOwns: [...FULLEST_SHOP.innOwns, "kitchen"],
  kitchen: { opensOn: 0, menu: { juice: 0, soup: 0, trays: 0 } },
}

/** The same with all wood and no metal, so that some of it can be sold. */
const WITH_WOOD: GameState = {
  ...FULLEST_SHOP,
  junk: Object.fromEntries(
    [...junkOf(innWorld).values()]
      .filter(({ kind }) => CONFIG.cellar.junk[kind].metal === 0)
      .map(({ id }) => [id, "gone"]),
  ),
}

/** It is all in the window, and its paper doesn't scroll, as the keys can't do that. */
const expectToFit = async (page: Page, width: number, height: number) => {
  const buttons = await report(page).getByRole("button").all()
  for (const each of [report(page), ...buttons]) {
    const box = (await each.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(8)
    expect(box.y).toBeGreaterThanOrEqual(8)
    expect(box.x + box.width).toBeLessThanOrEqual(width - 8)
    expect(box.y + box.height).toBeLessThanOrEqual(height - 8)
  }
  const hidden = await report(page)
    .locator(".paper")
    .evaluate((it) => it.scrollHeight - it.clientHeight)
  expect(hidden).toBe(0)
}

/** The bank's letter is in the window, off the sign, and large enough to read. */
const expectLetterToFit = async (page: Page, width: number, height: number) => {
  const letter = report(page).locator(".bank-letter")
  await expect(letter).toContainText(LETTERS[LONGEST])
  const sign = (await report(page).boundingBox())!
  const box = (await letter.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(8)
  expect(box.y).toBeGreaterThanOrEqual(8)
  expect(box.x + box.width).toBeLessThanOrEqual(width - 8)
  expect(box.y + box.height).toBeLessThanOrEqual(height - 8)
  const isBeside = box.x >= sign.x + sign.width
  const isUnder = box.y >= sign.y + sign.height
  expect(isBeside || isUnder).toBe(true)
  const { hidden, size } = await letter.evaluate((it) => ({
    hidden: it.scrollWidth - it.clientWidth,
    size: parseFloat(getComputedStyle(it).fontSize),
  }))
  expect(hidden).toBe(0)
  expect(size).toBeGreaterThanOrEqual(12)
}

/** Calls back with each page of the shop's shelves open, and tells what all of them say. */
const onEachPage = async (page: Page, look: () => Promise<void>) => {
  const said: string[] = []
  const paper = report(page).locator(".paper")
  for (;;) {
    const text = await paper.innerText()
    if (said.includes(text)) return said.join()
    said.push(text)
    await look()
    await page.keyboard.press("ArrowRight")
    // It comes with the next step, and there is always another page.
    await expect.poll(() => paper.innerText()).not.toBe(text)
  }
}

/** How large the smallest letters in the shop are. */
const smallestIn = (page: Page) =>
  report(page).evaluate((sign) =>
    Math.min(
      ...[...sign.querySelectorAll("dt, dd, button, span")]
        .filter((each) => each.textContent !== "")
        .map((each) => parseFloat(getComputedStyle(each).fontSize)),
    ),
  )

/** In the shop nothing of one thing is over another, off the paper, or over its price. */
const expectThingsApart = async (page: Page) => {
  const isApart = await report(page)
    .locator(".item")
    .evaluateAll((items) =>
      items.map((item) => {
        const own = item.getBoundingClientRect()
        const price = item.querySelector(".price")!.getBoundingClientRect()
        const isInside = [...item.children].every((child) => {
          const { top, bottom, right } = child.getBoundingClientRect()
          return (
            top >= own.top - 0.5 &&
            bottom <= own.bottom + 0.5 &&
            right <= own.right + 0.5
          )
        })
        const texts = [...item.querySelectorAll("dt, .about")].map((text) => {
          const words = document.createRange()
          words.selectNodeContents(text)
          return words.getBoundingClientRect().right
        })
        return isInside && texts.every((right) => right <= price.left)
      }),
    )
  expect(isApart.length).toBeGreaterThan(0)
  expect(isApart).toEqual(isApart.map(() => true))
}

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
    await expect(report(page)).toContainText("la habitación principal: cama")
    await expect(report(page)).toContainText("papelera de la habitación 3")
    await expectToFit(page, width, height)
    // Drawn as part of the paper where it scrolls
    await expect(report(page).locator(".paper")).not.toHaveCSS(
      ...(["scrollbar-color", "auto"] as const),
    )
  })

  test(`the largest bill fits in a window of ${width} by ${height}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width, height })
    await openSaved(page, "&locale=es", LARGEST_BILL)
    await expect(report(page)).toContainText("Personal: Lyle")
    await expect(report(page)).toContainText("De los días anteriores")
    await expect(report(page)).toContainText("El banco te deja")
    await expect(report(page)).toContainText("Hipoteca de mañana")
    await expect(report(page)).toContainText("Mañana habrá tormenta.")
    await expectToFit(page, width, height)
    await expectLetterToFit(page, width, height)
    await openSaved(page, "&locale=es", BILL_WITH_SALE)
    await expect(report(page)).toContainText("Vender madera y metal")
    await expectToFit(page, width, height)
    await expectLetterToFit(page, width, height)
  })

  test(`the fullest shop fits in a window of ${width} by ${height}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width, height })
    await openSaved(page, "&locale=es", FULLEST_SHOP)
    await canClose(page)
    const expectAllInView = async (shelves = 4) => {
      const buttons = await report(page).getByRole("button").all()
      const tabs = await report(page).getByRole("tab").all()
      expect(tabs.length).toBe(shelves)
      for (const box of [...buttons, ...tabs]) {
        const { x, y, ...size } = (await box.boundingBox())!
        expect(x).toBeGreaterThanOrEqual(8)
        expect(y).toBeGreaterThanOrEqual(8)
        expect(x + size.width).toBeLessThanOrEqual(width - 8)
        expect(y + size.height).toBeLessThanOrEqual(height - 8)
      }
      await expectThingsApart(page)
      expect(await smallestIn(page)).toBeGreaterThanOrEqual(10)
    }
    const all = await onEachPage(page, () => expectAllInView())
    for (const each of [
      ...["Zapatillas de correr", "Cafetera más grande"],
      ...["Sally, jornada completa", "Café para Sally"],
      ...["Lyle, manitas", "Reparar la habitación 4"],
    ])
      expect(all).toContain(each)
    await openSaved(page, "&locale=es", WITH_WOOD)
    await canClose(page)
    const withWood = await onEachPage(page, () => expectAllInView())
    expect(withWood).toContain("Vender madera y metal")
    // What is missing takes more room in English.
    await openSaved(page, "&locale=en", FULLEST_SHOP)
    await canClose(page)
    const inEnglish = await onEachPage(page, () => expectAllInView())
    expect(inEnglish).toContain("Repair Room 4")
    for (const [locale, wares] of [
      ["es", ["Tortitas", "Sándwiches", "Lámpara", "Auguste", "bar"]],
      ["en", ["Pancakes", "Sandwiches", "Heat lamp", "Auguste", "bar"]],
    ] as const) {
      await openSaved(page, `&locale=${locale}`, WITH_KITCHEN)
      await canClose(page)
      const withKitchen = await onEachPage(page, () => expectAllInView(5))
      for (const ware of wares) expect(withKitchen).toContain(ware)
    }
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
