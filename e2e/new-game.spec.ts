import { innWorld } from "@/src/sim/rooms"
import { expect, test, type Locator, type Page } from "@playwright/test"
import {
  betweenFlashes,
  differenceOf,
  doorOf,
  getPicture,
  getPlace,
  getState,
  goToHallway,
  hasStarted,
  hookOf,
  skipScene,
  walkTo,
} from "./helpers/newGame"

test("starts the new game without loading the old one", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto("/?new&e2e=1")

  await expect(page.getByText("Friday, Spring 13")).toBeVisible()
  expect(requests.filter((url) => /pixi|\/src\/old\//.test(url))).toEqual([])
})

test("starts the old game by default without loading the new one", async ({
  page,
}) => {
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto("/?e2e=1")

  await expect(page.locator("canvas").first()).toBeVisible()
  expect(requests.filter((url) => /\/src\/old\//.test(url))).not.toEqual([])
  expect(
    requests.filter((url) =>
      /deps\/(react|three)|\/src\/(newGame|ui|render|session|net|sim)/.test(
        url,
      ),
    ),
  ).toEqual([])
})

test("walks up the screen and opens a door with E", async ({ page }) => {
  await page.goto("/?new&e2e=1")
  await skipScene(page)
  await goToHallway(page)
  const start = (await getPlace(page))!

  // The camera looks from the south-east, so up the screen is north-west.
  await page.keyboard.down("ArrowUp")
  await expect
    .poll(async () => (await getPlace(page))!.x)
    .toBeLessThan(start.x - 1000)
  await page.keyboard.up("ArrowUp")
  const beside = (await getPlace(page))!
  expect(beside).toMatchObject({ map: "hallway" })
  expect(beside.y).toBeLessThan(start.y - 1000)

  // They may have gone past the door by now.
  await walkTo(page, doorOf("room-1"), "Go into Room 1")
  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "room-1" })
})

test("draws the inn, and what changes in it", async ({ page }) => {
  // Small, as test browsers draw without a graphics card.
  await page.setViewportSize({ width: 640, height: 360 })
  // People breathe, blink and look round otherwise.
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/?new&e2e=1")
  await skipScene(page)
  await goToHallway(page)
  // Away from the guest, who drips
  await walkTo(page, doorOf("room-1"), "Go into Room 1")
  // Only the inn: the clock over it goes on by itself.
  await page.addStyleTag({ content: ".ui { display: none }" })

  await betweenFlashes(page)
  // They take a moment to come to a stop.
  await page.waitForTimeout(500)
  const hallway = await getPicture(page)
  // Not blank: no colour fills it, and there are many.
  const counts = new Map<number, number>()
  for (const color of hallway) counts.set(color, (counts.get(color) ?? 0) + 1)
  expect(Math.max(...counts.values())).toBeLessThan(hallway.length * 0.8)
  expect(counts.size).toBeGreaterThan(50)
  // Nothing moves by itself in the hallway with reduced motion.
  expect(differenceOf(hallway, await getPicture(page))).toBe(0)

  const start = (await getPlace(page))!
  await page.keyboard.down("ArrowRight")
  await expect
    .poll(async () => (await getPlace(page))!.x)
    .toBeGreaterThan(start.x + 2000)
  await page.keyboard.up("ArrowRight")
  await betweenFlashes(page)
  const walked = differenceOf(hallway, await getPicture(page))
  expect(walked).toBeGreaterThan(0.001)
  expect(walked).toBeLessThan(0.1)

  // They may have gone past the door by now.
  await walkTo(page, doorOf("room-1"), "Go into Room 1")
  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "room-1" })
  expect(differenceOf(hallway, await getPicture(page))).toBeGreaterThan(0.3)
})

test("shows nothing of what E does, and only tells screen readers", async ({
  page,
}) => {
  // Small, as test browsers draw without a graphics card.
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto("/?new&e2e=1")
  await skipScene(page)
  await goToHallway(page)
  const hint = page.locator(".hint")
  await expect(hint).toHaveText("E Go into your room")
  const { width, height } = (await hint.boundingBox())!
  expect(Math.max(width, height)).toBeLessThanOrEqual(1)
  const saysOnlyE = page.getByText("E", { exact: true })
  await expect(saysOnlyE).toHaveCount(0)

  // With the inn and the clock gone, the window is empty. Not for long: what is
  // drawn while hidden piles up, and the next page would have to wait for it.
  const hiding = await page.addStyleTag({
    content: "canvas, .clock { visibility: hidden }",
  })
  const picture = await getPicture(page)
  await hiding.evaluate((style) => (style as Element).remove())
  await expect(hint).toHaveText("E Go into your room")
  expect(new Set(picture).size).toBe(1)

  // Nor is there any on the answers of a conversation, or on what ends it.
  await walkTo(page, innWorld.desk, "Talk")
  await page.keyboard.press("e")
  await expect(marked(page)).toHaveText("I'll see what I can do.")
  await expect(saysOnlyE).toHaveCount(0)
  await page.keyboard.press("e")
  await expect(page.getByRole("button")).toHaveText(["Go on"])
  await expect(saysOnlyE).toHaveCount(0)
})

/** Walks east along the hallway to the guest, and greets them. */
const greetGuest = async (page: Page) => {
  await page.goto("/?new&e2e=1")
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, innWorld.desk, "Talk")
  await expect(page.getByText("E Talk", { exact: true })).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByRole("heading", { name: "Guest" })).toBeVisible()
  await expect(page.getByText("Do you have a room?")).toBeVisible()
  await expect(page.getByText("E Talk", { exact: true })).toBeHidden()
}

const marked = (page: Page) => page.locator("button[aria-current=true]")

const backgroundOf = (button: Locator) =>
  button.evaluate((element) => getComputedStyle(element).backgroundColor)

/** The colours down a button's left side, where it has no words yet. */
const sideOf = async (page: Page, button: Locator) => {
  const { x, y, height } = (await button.boundingBox())!
  const { width } = page.viewportSize()!
  const pixels = await getPicture(page)
  const down = Array.from({ length: Math.floor(height) }, (_, i) => i)
  const at = (row: number) => (Math.round(y) + row) * width + Math.round(x) + 8
  return new Set(down.map((row) => pixels[at(row)]))
}

test("greets the guest and gives them a key, by keyboard", async ({ page }) => {
  // It goes on for a while, and test browsers draw without a graphics card.
  test.slow()
  await page.setViewportSize({ width: 960, height: 540 })
  await greetGuest(page)
  // The E that opened it has picked nothing.
  await expect(marked(page)).toContainText("I'll see what I can do.")

  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toContainText("I'm sorry")
  await page.keyboard.press("w")
  await expect(marked(page)).toContainText("I'll see what I can do.")

  const other = page.locator("button[aria-current=false]")
  const background = await backgroundOf(other)
  // With the colours of the system, as in Windows High Contrast
  await page.emulateMedia({ forcedColors: "active" })
  expect(await sideOf(page, marked(page))).not.toEqual(
    await sideOf(page, other),
  )
  await page.emulateMedia({ forcedColors: "none" })

  await page.keyboard.press("e")
  await expect(page.getByText("Thank you. I'll wait here.")).toBeVisible()
  // It looks like something to click, as the answers do.
  const goOn = page.getByRole("button", { name: "Go on" })
  expect(await backgroundOf(goOn)).toBe(background)
  expect((await getState(page)).guests[0].plan).toBe("wait")

  // The E that ends it doesn't start it again.
  await page.keyboard.down("e")
  await expect(page.getByRole("heading")).toBeHidden()
  await page.waitForTimeout(400)
  await page.keyboard.up("e")
  await expect(page.getByRole("heading")).toBeHidden()

  await walkTo(page, hookOf("room-1"), "Take the Room 1 key")
  await expect(page.getByText("Take the Room 1 key")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText("Put back the Room 1 key")).toBeVisible()
  await walkTo(page, innWorld.desk, "Give the Room 1 key")
  await expect(page.getByText("Give the Room 1 key")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText("Thank you for the key.")).toBeVisible()
  const { keys, payments } = await getState(page)
  expect(keys["room-1"]).toEqual({ kind: "guest", id: "soaked-guest" })
  expect(payments).toHaveLength(1)

  await page.keyboard.press("e")
  await expect(page.getByRole("heading")).toBeHidden()
  // They go to their room, leaving mud, which holding E cleans up.
  await expect
    .poll(async () => (await getState(page)).guests[0].plan, { timeout: 15000 })
    .toBe("stay")
  const { mud } = await getState(page)
  await walkTo(page, mud[0], "Clean up the mud")
  await expect(page.getByText("Clean up the mud")).toBeVisible()
  await page.keyboard.down("e")
  await expect(
    page.getByRole("progressbar", { name: "Cleaning up" }),
  ).toBeVisible()
  // This looks in every frame: if E stays down, they go on with the next patch.
  await page.waitForFunction(
    (left) => window.__newGameTestApi!.getState().mud.length === left,
    mud.length - 1,
  )
  await page.keyboard.up("e")
})

test("picks the marked choice with Tab, Down and Enter", async ({ page }) => {
  await greetGuest(page)
  await page.keyboard.press("Tab")
  await expect(marked(page)).toBeFocused()
  await expect(marked(page)).toContainText("I'll see what I can do.")
  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toContainText("I'm sorry")
  await expect(marked(page)).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByText("I understand.")).toBeVisible()
})

test("turns the guest away with the mouse, leaving nothing in focus", async ({
  page,
}) => {
  // A mouse that happens to lie where the choices come up picks none.
  await page.mouse.move(640, 660)
  await greetGuest(page)
  const no = page.getByRole("button", { name: "we can't take you tonight" })
  const { x, y, width, height } = (await no.boundingBox())!
  expect(x < 640 && x + width > 640 && y < 660 && y + height > 660).toBe(true)
  await page.waitForTimeout(300)
  await expect(marked(page)).toContainText("I'll see what I can do.")
  await page.mouse.move(660, 662)
  await expect(marked(page)).toContainText("I'm sorry")
  await no.click()
  await expect(page.getByText("I understand.")).toBeVisible()
  expect((await getState(page)).guests).toHaveLength(1)
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
    "BODY",
  )

  await page.getByRole("button", { name: "Go on" }).click()
  await expect(page.getByRole("heading")).toBeHidden()
  expect((await getState(page)).guests).toEqual([])
  await expect(page.getByText("E Talk", { exact: true })).toBeHidden()
})

test("fits the window again when its size changes", async ({ page }) => {
  await page.goto("/?new&e2e=1")
  const sizeOf = () =>
    page
      .locator("canvas")
      .evaluate(({ width, height }: HTMLCanvasElement) => [width, height])
  await expect.poll(sizeOf).toEqual([1280, 720])
  await page.setViewportSize({ width: 700, height: 900 })
  await expect.poll(sizeOf).toEqual([700, 900])
})

test("says so when the browser can't draw in 3D", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto("/?new")
  await expect(page.getByRole("alert")).toContainText("WebGL")
  await expect(page.locator("canvas")).toHaveCount(0)
})

/**
 * Keeps a list of the sounds that start in the page, by how many seconds each
 * lasts: the bell is 2.7 and the drip 0.2. Thunder is left out, as it comes when
 * it likes. Only a file that loaded has a length.
 */
const listenToPage = (page: Page) =>
  page.addInitScript(() => {
    const started: number[] = []
    Object.assign(window, { __soundsStarted: started })
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      // Howler also plays nothing at all for a moment, to wake the browser up.
      const { duration } = this.buffer!
      if (duration > 0.01) started.push(Number(duration.toFixed(1)))
      return start.apply(this, args)
    }
  })

const BELL = 2.7
const DRIP = 0.2
const THUNDER = [6, 7.5]

const allSoundsStarted = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __soundsStarted: number[] }).__soundsStarted,
  )
const soundsStarted = async (page: Page) =>
  (await allSoundsStarted(page)).filter((each) => !THUNDER.includes(each))

test("rings the bell in the opening scene, and drips only by the leak", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await page.goto("/?new&e2e=1")
  // Browsers play nothing until a real key is pressed. This one does nothing
  // else, but is pressed only once the game is there to be unblocked by it.
  await hasStarted(page)
  await page.keyboard.press("x")
  await expect.poll(async () => (await soundsStarted(page))[0]).toBe(BELL)
  await skipScene(page)
  const bells = await soundsStarted(page)

  expect(await getPlace(page)).toMatchObject({ map: "manager-room" })
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Go into Room 2")
  await expect(page.getByText("Go into Room 2")).toBeVisible()
  // Skipping the scene left no bell to ring later.
  expect(await soundsStarted(page)).toEqual(bells)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await soundsStarted(page)).length)
    .toBeGreaterThan(bells.length + 1)
  const drips = (await soundsStarted(page)).slice(bells.length)
  expect(new Set(drips)).toEqual(new Set([DRIP]))

  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "hallway" })
  const { length } = await soundsStarted(page)
  // Long enough for three more drops.
  await page.waitForTimeout(2600)
  expect(await soundsStarted(page)).toHaveLength(length)
})

test("the opening scene locks the controls, and E skips it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto("/?new&e2e=1")
  await hasStarted(page)
  const start = await getState(page)
  expect(start.playFrom).toBeNull()
  await page.keyboard.down("ArrowRight")
  await expect
    .poll(async () => (await getState(page)).step)
    .toBeGreaterThan(start.step + 20)
  const { playFrom, players } = await getState(page)
  expect(playFrom).toBeNull()
  expect(players).toEqual(start.players)

  await skipScene(page)
  await expect
    .poll(async () => (await getPlace(page))!.x)
    .toBeGreaterThan(start.players[0].place.x)
  await page.keyboard.up("ArrowRight")
})

test("the opening scene is heard, and ends by itself", async ({ page }) => {
  // The scene alone takes 20 seconds.
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await page.goto("/?new&e2e=1")
  await hasStarted(page)
  // Only to have the browser play sounds.
  await page.keyboard.press("x")
  const [near] = THUNDER
  await expect
    .poll(() => allSoundsStarted(page), { timeout: 20_000 })
    .toEqual([BELL, near, BELL, BELL, near])
  expect(await getState(page)).toMatchObject({ playFrom: null })
  await expect(page.locator(".clock")).toContainText("5:32")

  await expect
    .poll(async () => (await getState(page)).playFrom, { timeout: 20_000 })
    .toBe(390)
  await goToHallway(page)
})
