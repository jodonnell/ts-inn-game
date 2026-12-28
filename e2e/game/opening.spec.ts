import { expect } from "@playwright/test"
import { OPENING } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import { THINGS, thingsIn } from "@/src/game/sim/openingActs"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { GAME_NAME } from "@/src/ui/gameName"
import { innWorld } from "@/src/sim/rooms"
import type { Page } from "@playwright/test"
import { test } from "../helpers/drawing"

/** So far into the opening, for one player. */
const at = (more: Partial<Opening>, state: Partial<WholeState> = {}) => {
  const begun = openingInTown(innWorld, { seed: 5, players: ["p1"] })
  const { town } = begun
  return {
    ...{ ...begun, ...state },
    town: { ...town!, opening: { ...town!.opening!, ...more } },
  }
}
const open = async (page: Page, state?: WholeState) => {
  if (state)
    await page.addInitScript((given) => {
      window.__newGameTestTown = () => given
    }, state)
  await page.goto(`/?new&e2e=1&event=${state ? "town" : "opening"}`)
  await page.getByRole("button", { name: "Play alone" }).click()
}
const openingIn = (page: Page) =>
  page.evaluate(
    () => window.__newGameTestApi!.getState().town?.opening?.at ?? null,
  )

test("the opening begins by its address, and is skipped by a held key", async ({
  page,
}) => {
  await open(page)
  await expect(page.locator(".opening-over")).toBeAttached()
  await expect(page.locator(".opening-skip")).toContainText("skip")
  await page.keyboard.down("x")
  await expect.poll(() => openingIn(page)).toBeNull()
  await page.keyboard.up("x")
  await expect(page.locator(".opening-over")).toHaveCount(0)
  // The first morning has its quiet word, and its clock.
  await expect(page.locator(".town-door")).toContainText("supply closet")
  await expect(page.locator(".clock")).toBeVisible()
})

test("what lies in the lean-to is taken by E", async ({ page }) => {
  const begun = at({ at: "seeks", took: ["pistol", "can"] })
  const [{ place }] = thingsIn(innWorld, begun)
  await open(page, {
    ...begun,
    players: begun.players.map((each) => ({ ...each, place })),
  })
  await expect(page.locator(".opening-prompt")).toContainText("siphon")
  await page.keyboard.press("e")
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__newGameTestApi!.getState().town!.opening!.took.length,
      ),
    )
    .toBe(THINGS.length)
})

test("the title has the name of the game, and then it is morning", async ({
  page,
}) => {
  const { noVacancy: _, ...title } = at(
    { at: "title", since: 0, took: THINGS, lit: { lobby: 0 } },
    { power: null, step: OPENING.title.arrives },
  )
  void _
  await open(page, title)
  // The inn makes way for the outside, and is back in the morning.
  const [inside, outside] = [0, 1].map((i) =>
    page.locator("div:has(> canvas)").nth(i),
  )
  await expect(outside).not.toHaveAttribute("hidden")
  await expect(inside).toHaveAttribute("hidden")
  await expect(page.locator(".opening-title h1")).toHaveText(GAME_NAME)
  await expect.poll(() => openingIn(page)).toBeNull()
  await expect(page.locator(".opening-title")).toHaveCount(0)
  await expect(inside).not.toHaveAttribute("hidden")
  await expect(outside).toHaveAttribute("hidden")
  await expect(page.locator(".clock")).toBeVisible()
})

test("who waits in the street and the friend are both told so, and go out together", async ({
  context,
}) => {
  const begun = openingInTown(innWorld, { seed: 5, players: ["p1", "p2"] })
  const opening = { ...begun.town!.opening!, at: "seeks", took: THINGS }
  const [first, ...others] = begun.players
  const state = {
    ...begun,
    players: [{ ...first, place: innWorld.wayOut! }, ...others],
    town: { ...begun.town!, opening },
  }
  const pages = [await context.newPage(), await context.newPage()]
  await Promise.all(
    pages.map(async (page, i) => {
      await page.addInitScript((given) => {
        window.__newGameTestTown = () => given as WholeState
      }, state)
      await page.goto(`/?new&e2e=1&event=town&seat=${i + 1}`)
    }),
  )
  const [waits, comes] = pages.map((page) => page.locator(".opening-prompt"))
  await expect(waits).toContainText("Waiting for the other")
  await expect(comes).toContainText("The other is at the front door")
  for (const page of pages)
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              Object.keys(
                window.__newGameTestApi!.getState().yard?.fighters ?? {},
              ).length,
          ),
        { timeout: 60_000 },
      )
      .toBe(2)
})
