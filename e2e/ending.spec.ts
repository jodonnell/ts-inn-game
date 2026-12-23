import { endingOverAt, endingStartOf, TITLE } from "@/src/sim/ending"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { expect, type Page } from "@playwright/test"
import { test } from "./helpers/fastGame"
import { getState, startAt } from "./helpers/newGame"

declare global {
  interface Window {
    /** All that was said and all of the title that was seen, in order. */
    seen?: string[]
  }
}

/** The first evening, just before the headlights, with nobody having done anything. */
const beforeIt = () => {
  let state = createGame(innWorld, { seed: 1, players: ["p1"] })
  while (state.step < endingStartOf("headlights") - 5)
    state = tick(innWorld, state, {})
  const { players: _, ...inn } = state
  void _
  return inn
}

/** Has the page write down what comes, as each is gone again before a test looks twice. */
const writeDown = (page: Page) =>
  page.addInitScript(() => {
    const seen: string[] = (window.seen = [])
    new MutationObserver(() => {
      for (const each of document.querySelectorAll(".sayings, .ending-title")) {
        const text = (each as HTMLElement).innerText.replace(/\s+/g, " ").trim()
        if (text && text !== seen.at(-1)) seen.push(text)
      }
    }).observe(document, {
      ...{ subtree: true, childList: true },
      ...{ characterData: true, attributes: true },
    })
  })

test("the first day ends with somebody at the desk, the title, and then its report", async ({
  page,
}) => {
  test.slow()
  await writeDown(page)
  await startAt(
    page,
    innWorld.rooms["manager-room"].markers["by-bed"],
    beforeIt(),
  )
  const report = page.getByRole("dialog", { name: "End of the day" })
  await expect(report).toContainText("Taken in today", { timeout: 60_000 })
  await expect(page.locator(".ending-title")).toHaveCount(0)

  const seen = (await page.evaluate(() => window.seen ?? [])).join("\n")
  const inOrder = [
    ...["Is my room ready?", "they won't mind", "get the kids"],
    TITLE.map(({ word }) => word).join(" "),
  ].map((text) => seen.indexOf(text))
  expect(inOrder).not.toContain(-1)
  expect(inOrder).toEqual([...inOrder].sort((a, b) => a - b))

  const after = await getState(page)
  expect(after.step).toBeGreaterThanOrEqual(endingOverAt())
  expect(after.players[0].inBed).toBe(0)
})
