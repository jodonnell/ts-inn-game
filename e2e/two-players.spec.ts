import { innWorld } from "@/src/sim/rooms"
import { expect, test, type BrowserContext, type Page } from "@playwright/test"
import {
  betweenFlashes,
  differenceOf,
  doorOf,
  getPicture,
  getState,
  goToHallway,
  hasStarted,
  skipScene,
  walkTo,
} from "./helpers/newGame"

// Two pages draw at once, without a graphics card.
test.describe.configure({ timeout: 120_000 })

/** Opens a window as one of the two players. Playwright keeps all in view. */
const openSeat = async (context: BrowserContext, seat: number) => {
  const page = await context.newPage()
  await page.setViewportSize({ width: 480, height: 320 })
  await page.goto(`/?new&e2e=1&seat=${seat}`)
  return page
}

const playersIn = async (page: Page) => {
  const [one, two] = (await getState(page)).players
  return { one, two }
}

const LEAK = innWorld.maps["room-2"].fixtures.find(
  ({ type }) => type === "leak",
)!
/** On the floor beside the leak, clear of the bed. */
const BY_LEAK = {
  map: "room-2",
  x: LEAK.x - 0.6 * LEAK.height,
  y: LEAK.y + 1.6 * LEAK.height,
}

test("two windows play together", async ({ context }) => {
  // It waits for lightning to pass.
  test.slow()
  const one = await openSeat(context, 1)
  await expect(one.getByText("Waiting for player 2.")).toBeVisible()
  const two = await openSeat(context, 2)
  const both = [one, two]
  for (const page of both) {
    await hasStarted(page)
    await expect(page.getByText("Waiting for")).toHaveCount(0)
    // Otherwise it would draw nothing.
    expect(await page.evaluate(() => document.visibilityState)).toBe("visible")
  }
  await skipScene(one, two)
  const start = await playersIn(one)
  expect(start.one.place).not.toEqual(start.two.place)

  // Player 2 goes out of the bedroom, where both start.
  await one.addStyleTag({ content: ".ui { visibility: hidden }" })
  // Rain falls and people breathe otherwise.
  await one.emulateMedia({ reducedMotion: "reduce" })
  await betweenFlashes(one)
  const together = await getPicture(one)
  // While both are there, nothing changes as much as someone leaving.
  expect(differenceOf(together, await getPicture(one))).toBeLessThan(0.0005)
  await goToHallway(two, "p2")
  await expect(two.getByText("Go into your room")).toBeVisible()
  for (const page of both) {
    await expect
      .poll(async () => (await playersIn(page)).two.place.map)
      .toBe("hallway")
    expect((await playersIn(page)).one).toEqual(start.one)
  }
  // Player 1 still sees the bedroom, but nobody beside them.
  await betweenFlashes(one)
  const alone = differenceOf(together, await getPicture(one))
  expect(alone).toBeGreaterThan(0.001)
  expect(alone).toBeLessThan(0.1)
  await one.addStyleTag({ content: ".ui { visibility: visible }" })

  // Player 2 starts on the leak in room 2, and player 1 comes to help.
  await walkTo(two, doorOf("room-2"), "Go into Room 2", "p2")
  await two.keyboard.press("e")
  await expect(two.getByText("Go out to the hallway")).toBeVisible()
  await walkTo(two, BY_LEAK, "Contain the leak", "p2")
  await goToHallway(one)
  await walkTo(one, doorOf("room-2"), "Go into Room 2")
  await one.keyboard.press("e")
  await expect(one.getByText("Go out to the hallway")).toBeVisible()
  await expect
    .poll(async () => (await playersIn(two)).one.place.map)
    .toBe("room-2")
  await walkTo(one, BY_LEAK, "Contain the leak")

  /** How much of it is done in a step, at most, until it all is. */
  const watchWork = one.evaluate(async (id) => {
    const read = () => {
      const { step, fixtures } = window.__newGameTestApi!.getState()
      return { step, ...fixtures[id] }
    }
    let most = 0
    for (let before = read(); !before.done;) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const now = read()
      const steps = now.step - before.step
      if (steps > 0) most = Math.max(most, (now.work - before.work) / steps)
      before = now
    }
    return most
  }, LEAK.id)
  await two.keyboard.down("e")
  for (const page of both) {
    await expect(
      page.getByRole("progressbar", { name: "Containing the leak" }),
    ).toBeVisible()
  }
  await one.keyboard.down("e")
  expect(await watchWork).toBe(2)
  for (const page of both) {
    await page.keyboard.up("e")
    await expect
      .poll(async () => (await getState(page)).fixtures[LEAK.id].done)
      .toBe(true)
    await expect(page.getByRole("progressbar")).toHaveCount(0)
  }
})

test("windows come back after a reload, and share no seat", async ({
  context,
}) => {
  const two = await openSeat(context, 2)
  await expect(two.getByText("Waiting for player 1.")).toBeVisible()
  const one = await openSeat(context, 1)
  await skipScene(one, two)
  await goToHallway(two, "p2")
  await expect
    .poll(async () => (await playersIn(one)).two.place.map)
    .toBe("hallway")

  // Window 2 comes back to where its player was.
  await two.reload()
  await expect(two.getByText("Go into your room")).toBeVisible()
  expect((await playersIn(one)).two.place.map).toBe("hallway")

  const other = await openSeat(context, 2)
  await expect(
    other.getByText("Player 2 is already playing in another window."),
  ).toBeVisible()
  await expect(two.getByText("Go into your room")).toBeVisible()
  await other.close()

  // Window 1 starts a new game, for both.
  await one.reload()
  await hasStarted(one)
  await expect(two.getByText("Go into your room")).toHaveCount(0)
  for (const page of [one, two]) {
    await expect
      .poll(async () => (await playersIn(page)).two.place.map)
      .toBe("manager-room")
  }

  // Without window 1 there is no game, and then there is one again.
  await one.close()
  await expect(two.getByText("Waiting for player 1.")).toBeVisible()
  await openSeat(context, 1)
  await hasStarted(two)
})

test("the game goes on at its pace while window 1 is hidden", async ({
  context,
}) => {
  const one = await openSeat(context, 1)
  const two = await openSeat(context, 2)
  await skipScene(one, two)
  // Playwright keeps every page in view, so this does what a hidden one sees.
  await one.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden" })
    document.dispatchEvent(new Event("visibilitychange"))
    window.requestAnimationFrame = () => 0
  })
  const { step } = await getState(two)
  const start = Date.now()
  await goToHallway(two, "p2")
  await expect
    .poll(async () => (await getState(two)).step - step)
    .toBeGreaterThan(40)
  const seconds = (Date.now() - start) / 1000
  const pace = ((await getState(two)).step - step) / seconds
  expect(pace).toBeGreaterThan(15)
  expect(pace).toBeLessThan(25)
})
