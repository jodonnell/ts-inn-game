import { innWorld } from "@/src/sim/rooms"
import { expect, test, type Locator, type Page } from "@playwright/test"
import {
  BEHIND_DESK,
  betweenFlashes,
  differenceOf,
  doorOf,
  getPicture,
  getPlace,
  getRoom,
  getState,
  goAroundDesk,
  goBackToLobby,
  goBehindDesk,
  goIntoRoom,
  goOutToHallway,
  goToHallway,
  goToLobby,
  hookOf,
  pickUp,
  roomOf,
  skipScene,
  startNewGame,
  takeKey,
  walkTo,
  walkUpTo,
} from "./helpers/newGame"

// Older links had ?new for this game, and ?old for one that is gone.
for (const address of ["/", "/?new", "/?old"]) {
  test(`opens the game at ${address}`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text())
    })
    await page.goto(address)
    await page.getByRole("button", { name: "Play alone" }).click()
    await expect(page.locator("canvas")).toHaveCount(1)
    await page.keyboard.press("e")
    await expect(page.getByText("Friday, Spring 13")).toBeVisible()
    expect(errors).toEqual([])
  })
}

test("walks up the screen and opens a door with E", async ({ page }) => {
  await startNewGame(page)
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
  expect(roomOf(beside)).toBe("hallway")
  expect(beside.y).toBeLessThan(start.y - 1000)

  // They may have gone past the door by now.
  await walkTo(page, doorOf("room-1"), "Open the door")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).doors["hallway/room-1"])
    .toBe(true)
  await expect(page.getByText("Close the door")).toBeVisible()
  // And then they can walk in.
  await goIntoRoom(page, "room-1")
})

test("draws the inn, and what changes in it", async ({ page }) => {
  // Small, as test browsers draw without a graphics card.
  await page.setViewportSize({ width: 640, height: 360 })
  // People breathe, blink and look round otherwise.
  await page.emulateMedia({ reducedMotion: "reduce" })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, doorOf("room-1"), "Open the door")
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
  // More than the hallway alone moves: the lobby is seen through its door.
  expect(walked).toBeLessThan(0.15)

  // They may have gone past the door by now.
  await goIntoRoom(page, "room-1")
  expect(differenceOf(hallway, await getPicture(page))).toBeGreaterThan(0.3)
})

test("shows nothing of what E does, and only tells screen readers", async ({
  page,
}) => {
  // Small, as test browsers draw without a graphics card.
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToLobby(page)
  const hint = page.locator(".hint")
  await expect(hint).toHaveText("E Talk")
  const { width, height } = (await hint.boundingBox())!
  expect(Math.max(width, height)).toBeLessThanOrEqual(1)
  const saysOnlyE = page.getByText("E", { exact: true })
  await expect(saysOnlyE).toHaveCount(0)

  // With the inn, the clock and the menu's button gone, the window is empty. Not for long: what is
  // drawn while hidden piles up, and the next page would have to wait for it.
  const hiding = await page.addStyleTag({
    content: "canvas, .clock, .open-menu { visibility: hidden }",
  })
  const picture = await getPicture(page)
  await hiding.evaluate((style) => (style as Element).remove())
  await expect(hint).toHaveText("E Talk")
  expect(new Set(picture).size).toBe(1)

  // Nor is there any on the answers of a conversation, or on what ends it.
  await page.keyboard.press("e")
  await expect(marked(page)).toHaveText("Room 1 is ready now. 50.")
  await expect(saysOnlyE).toHaveCount(0)
  await page.keyboard.press("e")
  await expect(page.getByRole("button")).toHaveText(["Go on"])
  await expect(saysOnlyE).toHaveCount(0)
})

/** Goes out behind the front desk, and greets the guest across it. */
const greetGuest = async (page: Page) => {
  await startNewGame(page)
  await skipScene(page)
  await goToLobby(page)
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
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")

  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toHaveText(
    "The master bedroom, if you can wait. 90.",
  )
  await page.keyboard.press("w")
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")

  const other = page.locator("button[aria-current=false]").first()
  const background = await backgroundOf(other)
  // With the colours of the system, as in Windows High Contrast
  await page.emulateMedia({ forcedColors: "active" })
  expect(await sideOf(page, marked(page))).not.toEqual(
    await sideOf(page, other),
  )
  await page.emulateMedia({ forcedColors: "none" })

  await page.keyboard.press("e")
  await expect(
    page.getByText("Thank you. I'll wait here for the key."),
  ).toBeVisible()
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
  await expect(page.getByText("Here is 50 for the room.")).toBeVisible()
  const { keys, payments } = await getState(page)
  expect(keys["room-1"]).toEqual({ kind: "guest", id: "soaked-guest" })
  expect(payments).toHaveLength(1)

  await page.keyboard.press("e")
  await expect(page.getByRole("heading")).toBeHidden()
  // They go to their room, leaving mud, which holding E cleans up. They walk
  // through every door, and open it, which takes them longer than 15 seconds.
  await expect
    .poll(async () => (await getState(page)).guests[0].plan, { timeout: 30000 })
    .toBe("stay")
  const { mud } = await getState(page)
  await goAroundDesk(page)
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

test("hangs a key back, and moves a guest who complains to the other room", async ({
  page,
}) => {
  // It goes on for a while, and test browsers draw without a graphics card.
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToLobby(page)
  const getKeys = async () => (await getState(page)).keys
  const player = { kind: "player", id: "p1" }
  const guest = { kind: "guest", id: "soaked-guest" }

  // A key goes through a door with them, and back to its hook.
  await takeKey(page, "room-1")
  await goAroundDesk(page)
  await goOutToHallway(page)
  expect(await getKeys()).toEqual({ "room-1": player, "room-2": "rack" })
  await goBackToLobby(page)
  await goBehindDesk(page)
  await walkUpTo(page, hookOf("room-1"), "Put back the Room 1 key")
  await page.keyboard.press("e")
  await expect.poll(getKeys).toEqual({ "room-1": "rack", "room-2": "rack" })

  // Nobody has made up room 2, so the guest comes back.
  await takeKey(page, "room-2")
  await walkUpTo(
    page,
    BEHIND_DESK,
    "Give the Room 2 key, for the master bedroom",
  )
  await page.keyboard.press("e")
  await expect(page.getByText("Here is 90 for the room.")).toBeVisible()
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).guests[0].plan, { timeout: 30000 })
    .toBe("complain")
  await walkUpTo(page, BEHIND_DESK, "Talk")
  await page.keyboard.press("e")
  await page.getByRole("button", { name: "Room 1 is ready now." }).click()
  await page.getByRole("button", { name: "Go on" }).click()
  await expect(page.getByRole("heading")).toBeHidden()

  await takeKey(page, "room-1")
  await walkUpTo(page, BEHIND_DESK, "Give the Room 1 key")
  await page.keyboard.press("e")
  await expect(page.getByText("Thank you for the other room")).toBeVisible()
  expect(await getKeys()).toEqual({ "room-1": guest, "room-2": "rack" })
  await page.keyboard.press("e")
  await expect
    .poll(
      async () => {
        const [guest] = (await getState(page)).guests
        return guest && { plan: guest.plan, room: roomOf(guest.place) }
      },
      { timeout: 30000 },
    )
    .toEqual({ plan: "stay", room: "room-1" })
})

test("picks the marked choice with Tab, Down and Enter", async ({ page }) => {
  await greetGuest(page)
  await page.keyboard.press("Tab")
  await expect(marked(page)).toBeFocused()
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toHaveText("You can choose.")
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
  const no = page.getByRole("button", { name: "we have no room" })
  const { x, y, width, height } = (await no.boundingBox())!
  expect(x < 640 && x + width > 640 && y < 660 && y + height > 660).toBe(true)
  await page.waitForTimeout(300)
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")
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
  await startNewGame(page)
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
  await page.goto("/")
  await page.getByRole("button", { name: "Play alone" }).click()
  await expect(page.getByRole("alert")).toContainText("WebGL")
  await expect(page.locator("canvas")).toHaveCount(0)
})

/**
 * Keeps a list of the sounds that start in the page, by how many seconds each
 * lasts: the bell is 2.7, a rustle 0.3 and a door's creak 0.6. Thunder is left out, as it comes when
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
const RUSTLE = 0.3
const BUZZ = 0.7
const CREAK = 0.6
const THUNDER = [6, 7.5]

const allSoundsStarted = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __soundsStarted: number[] }).__soundsStarted,
  )
const soundsStarted = async (page: Page) =>
  (await allSoundsStarted(page)).filter((each) => !THUNDER.includes(each))

test("rings the bell in the opening scene, creaks each door that opens, and rustles only for what is picked up", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await startNewGame(page)
  await expect.poll(async () => (await soundsStarted(page))[0]).toBe(BELL)
  await skipScene(page)
  const bells = await soundsStarted(page)

  expect(await getRoom(page)).toBe("manager-room")
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Open the door")
  await expect(page.getByText("Open the door")).toBeVisible()
  // Skipping the scene left no bell to ring later. The manager's door and the
  // lobby's were opened on the way.
  const opened = [...bells, CREAK, CREAK]
  await expect.poll(() => soundsStarted(page)).toEqual(opened)
  await goIntoRoom(page, "room-2")
  await expect.poll(() => soundsStarted(page)).toEqual([...opened, CREAK])
  // Nothing in there makes a sound by itself.
  await page.waitForTimeout(1500)
  expect(await soundsStarted(page)).toEqual([...opened, CREAK])
  await pickUp(page, "towels")
  await expect
    .poll(() => soundsStarted(page))
    .toEqual([...opened, CREAK, RUSTLE])
})

test("the opening scene locks the controls, and E skips it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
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
  // The scene alone takes 24 seconds.
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await startNewGame(page)
  const [near] = THUNDER
  await expect
    .poll(() => allSoundsStarted(page), { timeout: 25_000 })
    .toEqual([BELL, near, BELL, BELL, near, BUZZ, BUZZ])
  expect(await getState(page)).toMatchObject({ playFrom: null })
  await expect(page.locator(".clock")).toHaveCount(0)

  await expect
    .poll(async () => (await getState(page)).playFrom, { timeout: 20_000 })
    .toBe(470)
  await expect(page.locator(".clock")).toContainText("5:3")
  await goToHallway(page)
})
