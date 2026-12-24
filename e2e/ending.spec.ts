import { endingAt, isEndingOver, TITLE } from "@/src/sim/ending"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/fastGame"
import {
  BEHIND_DESK,
  getState,
  startAt,
  takeKey,
  walkTo,
} from "./helpers/newGame"

declare global {
  interface Window {
    /** All that was said and all of the title that was seen, in order. */
    seen?: string[]
  }
}

/** The first evening, as somebody gets to the desk, with nobody else waiting there. */
const beforeIt = () => {
  let state = createGame(innWorld, { seed: 1, players: ["p1"] })
  while (endingAt(state)?.part !== "asks") state = tick(innWorld, state, {})
  const { players: _, ...inn } = state
  void _
  // The first guest never leaves, and would be talked to first.
  return { ...inn, guests: inn.guests.filter(({ plan }) => plan !== "wait") }
}

/** Has the page write down what comes, as each is gone again before a test looks twice. */
const writeDown = (page: Page) =>
  page.addInitScript(() => {
    const seen: string[] = (window.seen = [])
    new MutationObserver(() => {
      for (const each of document.querySelectorAll(
        ".sayings, .aloud, .ending-title",
      )) {
        const text = (each as HTMLElement).innerText.replace(/\s+/g, " ").trim()
        if (text && text !== seen.at(-1)) seen.push(text)
      }
    }).observe(document, {
      ...{ subtree: true, childList: true },
      ...{ characterData: true, attributes: true },
    })
  })

test("the first day ends as somebody gets their key at the desk, with the title, and then its report", async ({
  page,
}) => {
  test.slow()
  await writeDown(page)
  await startAt(page, BEHIND_DESK, beforeIt())
  const talk = async () => (await getState(page)).players[0].talk
  await page.keyboard.press("e")
  await expect.poll(async () => (await talk())?.line).toBe("hasReservation")
  // "I'll be right with you"
  const sayLater = async () => {
    await page.keyboard.press("q")
    return talk()
  }
  await expect.poll(sayLater, { timeout: 15_000 }).toBeUndefined()
  await takeKey(page, MASTER_BEDROOM)
  await walkTo(page, BEHIND_DESK, null)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).visit)
    .toMatchObject({ served: expect.any(Number) })
  const report = page.getByRole("dialog", { name: "End of the day" })
  await expect(report).toContainText("Taken in today", { timeout: 60_000 })
  await expect(page.locator(".ending-title")).toHaveCount(0)

  const seen = (await page.evaluate(() => window.seen ?? [])).join("\n")
  const inOrder = [
    ...["I have a reservation", "get the kids"],
    TITLE.map(({ word }) => word).join(" "),
  ].map((text) => seen.indexOf(text))
  expect(inOrder).not.toContain(-1)
  expect(inOrder).toEqual([...inOrder].sort((a, b) => a - b))

  const after = await getState(page)
  expect(isEndingOver(after)).toBe(true)
  expect(after.players[0].inBed).toBe(0)
})
