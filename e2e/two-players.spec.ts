import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { expect, type BrowserContext, type Page } from "@playwright/test"
import { holdClock, letRun, test } from "./helpers/fastGame"
import {
  differenceOf,
  getPicture,
  getState,
  frontOf,
  goThrough,
  goToHallway,
  hasStarted,
  isFlashBetween,
  roomOf,
  walkTo,
  walkUpTo,
} from "./helpers/newGame"

const MACHINE = innWorld.rooms.lobby.fixtures.find(
  ({ type }) => type === "coffee",
)!
/** In front of the coffee machine */
const BY_MACHINE = {
  x: MACHINE.x + MACHINE.width / 2,
  y: MACHINE.y + MACHINE.height + 0.6 * CONFIG.unitsPerTile,
}

// Two pages draw at once.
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

/**
 * Has pages draw at one quality, as without a graphics card. With one it falls
 * while the computer is busy, and that changes the whole picture.
 */
const keepQuality = (context: BrowserContext) =>
  context.addInitScript(() => {
    const { prototype } = WebGL2RenderingContext
    const read = Reflect.get(prototype, "getParameter")
    const UNMASKED_RENDERER_WEBGL = 0x9246
    prototype.getParameter = function (name) {
      return name === UNMASKED_RENDERER_WEBGL
        ? "SwiftShader"
        : (read.call(this, name) as unknown)
    }
  })

/**
 * A picture of the first page with nobody but players in the lobby or the bedroom, no lightning
 * and the front door shut behind who left. The game stands still for it in all the pages.
 */
const quietPicture = async (pages: readonly Page[]) => {
  const isQuiet = async () => {
    const state = await getState(pages[0])
    const step = state.step
    return (
      !isFlashBetween(step, step) &&
      !state.doors["lobby/street"] &&
      state.guests.every(
        ({ place }) => !["lobby", "manager-room"].includes(roomOf(place) ?? ""),
      )
    )
  }
  for (;;) {
    if (!(await isQuiet())) continue
    await holdClock(pages, true)
    // It went on until it was held.
    const picture = (await isQuiet()) && (await getPicture(pages[0]))
    await holdClock(pages, false)
    if (picture) return picture
  }
}

test("two windows play together @draws", async ({ context }) => {
  await keepQuality(context)
  // It waits for lightning to pass.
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
  const start = await playersIn(one)
  expect(start.one.place).not.toEqual(start.two.place)

  // Player 2 goes out of the bedroom, where both start. They open its door
  // first, as the lobby is seen through it.
  await walkTo(two, frontOf("manager-room", "lobby"), "Open the door", "p2")
  await two.keyboard.press("e")
  await expect
    .poll(async () => (await getState(two)).doors["lobby/manager-room"])
    .toBe(true)
  await one.addStyleTag({ content: ".ui { visibility: hidden }" })
  // Rain falls and people breathe otherwise.
  await one.emulateMedia({ reducedMotion: "reduce" })
  // The guest at the desk is seen through the door.
  const together = await quietPicture(both)
  // While both are there, nothing changes as much as someone leaving.
  expect(differenceOf(together, await quietPicture(both))).toBeLessThan(0.0005)
  await goToHallway(two, "p2")
  // They left the doors open behind them.
  await expect(two.getByText("Close the door")).toBeVisible()
  for (const page of both) {
    await expect
      .poll(async () => roomOf((await playersIn(page)).two.place))
      .toBe("hallway")
    expect((await playersIn(page)).one).toEqual(start.one)
  }
  // Player 1 still sees the bedroom, but nobody beside them.
  const alone = differenceOf(together, await quietPicture(both))
  expect(alone).toBeGreaterThan(0.001)
  expect(alone).toBeLessThan(0.1)
  await one.addStyleTag({ content: ".ui { visibility: visible }" })

  // Player 2 comes back to make coffee, and player 1 comes to help.
  await goThrough(two, "hallway", "lobby", "p2")
  await walkUpTo(two, BY_MACHINE, "Make coffee", "p2")
  await goToHallway(one)
  await goThrough(one, "hallway", "lobby")
  await walkTo(one, BY_MACHINE, "Make coffee")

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
  }, MACHINE.id)
  // One alone is soon done, so only a little of it goes by until the other helps.
  await holdClock(both, true)
  await two.keyboard.down("e")
  await letRun(both, 10)
  for (const page of both) {
    await expect(
      page.getByRole("progressbar", { name: "Making coffee" }),
    ).toBeVisible()
  }
  await one.keyboard.down("e")
  await holdClock(both, false)
  expect(await watchWork).toBe(2)
  for (const page of both) {
    await page.keyboard.up("e")
    await expect
      .poll(async () => (await getState(page)).fixtures[MACHINE.id].done)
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
  for (const page of [one, two]) await hasStarted(page)
  await goToHallway(two, "p2")
  await expect
    .poll(async () => roomOf((await playersIn(one)).two.place))
    .toBe("hallway")

  // Once window 1 knows that they stand still: it has whoever it stops hearing
  // from walk on for a few steps, which can be out of reach of the door.
  const { step } = await getState(one)
  await expect
    .poll(async () => (await getState(one)).step)
    .toBeGreaterThan(step + CONFIG.stepsPerSecond)
  await walkTo(two, frontOf("hallway", "lobby"), "Close the door", "p2")
  await expect(async () => {
    const { two: stopped } = await playersIn(two)
    expect((await playersIn(one)).two.place).toEqual(stopped.place)
  }).toPass()

  // Window 2 comes back to where its player was.
  await two.reload()
  // The page loads anew first, which takes a busy computer longer than any hint.
  await expect(two.getByText("Close the door")).toBeVisible({ timeout: 45_000 })
  expect(roomOf((await playersIn(one)).two.place)).toBe("hallway")

  const other = await openSeat(context, 2)
  await expect(
    other.getByText("Player 2 is already playing in another window."),
  ).toBeVisible()
  await expect(two.getByText("Close the door")).toBeVisible()
  await other.close()

  // Window 1 starts a new game, for both.
  await one.reload()
  await hasStarted(one)
  await expect(two.getByText("Close the door")).toHaveCount(0)
  for (const page of [one, two]) {
    await expect
      .poll(async () => roomOf((await playersIn(page)).two.place))
      .toBe("manager-room")
  }

  // Without window 1 there is no game, and then there is one again.
  await one.close()
  await expect(two.getByText("Waiting for player 1.")).toBeVisible()
  await openSeat(context, 1)
  await hasStarted(two)
})

test.describe("in real time", () => {
  test.use({ isFast: false })
  test("the game goes on at its pace while window 1 is hidden", async ({
    context,
  }) => {
    const one = await openSeat(context, 1)
    const two = await openSeat(context, 2)
    for (const page of [one, two]) await hasStarted(page)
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
})
