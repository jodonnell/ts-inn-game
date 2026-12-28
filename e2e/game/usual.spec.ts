import { gameRules } from "@/src/game/session/rules"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { goOut } from "@/src/game/sim/leaving"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { readSave, writeSave } from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { expect, type Page } from "@playwright/test"
import { holdClock, letRun } from "../helpers/fastGame"
import { areTogether, host, press, status, test } from "../helpers/friends"
import { hasStarted } from "../helpers/newGame"

/* The usual game, as players begin it with nothing in the address, and go on with it. */

const USUAL = "/?new&e2e=town"
const ALONE = "inn-game/save/alone"
const TOGETHER = "inn-game/save/together"

const now = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi!.getState())

/** The game kept, once there is one: it is saved a little after it begins. */
const kept = async (page: Page, key: string) => {
  const found = await page.waitForFunction(
    (key) => localStorage.getItem(key),
    key,
  )
  const text = await found.jsonValue()
  const read = readSave(text, gameRules.stateOf)
  if (!read.ok) throw new Error(`The game kept can't be read: ${read.problem}`)
  return read.state as WholeState
}

/** What of a state stays as it is in the few steps between two looks at it. */
const sameIn = ({ players, town, yard }: WholeState) => ({
  seed: town?.seed,
  ids: players.map(({ id }) => id),
  opening: town?.opening && { at: town.opening.at, took: town.opening.took },
  out: Object.keys(yard?.fighters ?? {}),
})

const morning = firstMorning(innWorld, { seed: 5, players: ["p1"] })
const PLACES: [string, WholeState][] = [
  ["the opening", openingInTown(innWorld, { seed: 5, players: ["p1"] })],
  ["the inn", morning],
  ["the street", goOut(morning, morning.town!)],
]

test("a new game alone begins with the opening, and is kept", async ({
  openPage,
}) => {
  const page = await openPage(USUAL)
  await press(page, "Play alone")
  await hasStarted(page)
  await expect(page.locator(".opening-skip")).toContainText("skip")
  expect((await now(page)).town!.opening).toBeDefined()
  await page.reload()
  await expect(page.getByRole("button", { name: /^Continue/ })).toBeFocused()
  expect((await kept(page, ALONE)).town!.opening).toBeDefined()
})

for (const [name, state] of PLACES)
  test(`goes on in ${name} after a reload`, async ({ openPage }) => {
    const page = await openPage(USUAL)
    await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
      ALONE,
      writeSave(state),
    ] as const)
    // It stands still as it is looked at: on a busy computer a fast game is soon past the
    // time that one has in the street.
    await page.addInitScript(() => (window.isClockHeld = true))
    await page.reload()
    await page.getByRole("button", { name: /^Continue/ }).press("Enter")
    await hasStarted(page)
    expect(sameIn(await now(page))).toEqual(sameIn(state))

    // And again, from what this game has kept by itself
    await letRun([page], 10)
    expect((await now(page)).step).toBeGreaterThan(state.step)
    await page.reload()
    await page.getByRole("button", { name: /^Continue/ }).press("Enter")
    await hasStarted(page)
    expect(sameIn(await now(page))).toEqual(sameIn(state))
  })

test("a new game takes the place of the one kept, once that is confirmed", async ({
  openPage,
}) => {
  const page = await openPage(USUAL)
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
    ALONE,
    writeSave(morning),
  ] as const)
  await page.reload()
  await press(page, "Play alone")
  await press(page, "Start a new game")
  await hasStarted(page)
  const { town } = await now(page)
  expect(town!.opening).toBeDefined()
  expect(town!.seed).not.toBe(morning.town!.seed)
  await expect
    .poll(async () => (await kept(page, ALONE)).town!.seed)
    .toBe(town!.seed)
})

test("two friends begin with the opening, and go on with it", async ({
  openPage,
  openElsewhere,
}) => {
  test.setTimeout(120_000)
  const ana = await openPage(USUAL)
  const usual = (link: string) => link.replace("e2e=1", "e2e=town")
  let bo = await openElsewhere(usual(await host(ana)))
  await bo.getByLabel("Your name").fill("Bo")
  await press(bo, "Join")
  await expect(status(bo)).toHaveText(/^Ana is here/)
  await holdClock([ana, bo], true)
  for (const page of [bo, ana]) await press(page, "Ready")
  await areTogether(ana, bo)
  await holdClock([ana, bo], false)
  for (const page of [ana, bo]) {
    expect((await now(page)).town!.opening).toBeDefined()
    await expect(page.locator(".opening-skip")).toContainText("skip")
  }
  for (const page of [ana, bo])
    expect((await kept(page, TOGETHER)).players).toHaveLength(2)

  await ana.reload()
  const left = await kept(ana, TOGETHER)
  // Bo's window is shut, and the link opened in the same browser.
  await bo.close()
  bo = await openElsewhere(usual(await host(ana)))
  await press(bo, "Join")
  await expect(status(bo)).toHaveText(/^Ana is here/)
  await holdClock([ana, bo], true)
  for (const page of [ana, bo]) await press(page, "Ready")
  await areTogether(ana, bo)
  for (const page of [ana, bo])
    expect(sameIn(await now(page))).toEqual(sameIn(left))
})
