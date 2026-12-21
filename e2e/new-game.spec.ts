import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { expect, test, type Locator, type Page } from "@playwright/test"
import {
  betweenFlashes,
  differenceOf,
  doorOf,
  getPicture,
  getPlace,
  getRoom,
  getState,
  goIntoRoom,
  goThrough,
  goToHallway,
  goToLobby,
  hookOf,
  pickUp,
  roomOf,
  skipScene,
  startNewGame,
  walkTo,
  walkUpTo,
  BY_BED,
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

  // A little way right on the screen, which is up the map and along it.
  // Steered in the page, so that they stop there and not wherever they are when
  // a busy computer gets round to it.
  const start = (await getPlace(page))!
  const along = { ...start, x: start.x + 2400, y: start.y - 2400 }
  expect(await walkTo(page, along, null, "p1", true)).toBe(true)
  await betweenFlashes(page)
  const walked = differenceOf(hallway, await getPicture(page))
  expect(walked).toBeGreaterThan(0.001)
  // More than the hallway alone moves: the lobby is seen through its door.
  expect(walked).toBeLessThan(0.15)

  // They may have gone past the door by now.
  await goIntoRoom(page, "room-1")
  expect(differenceOf(hallway, await getPicture(page))).toBeGreaterThan(0.3)
})

test("shows no words for what E does, only a light, and tells screen readers", async ({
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

  // What E would act on has a small light over it, and no words.
  await expect(page.locator(".mark")).toBeVisible()

  // With the inn, the clock, the menu's button and that light gone, the window is empty. Not for
  // long: what is drawn while hidden piles up, and the next page would have to wait for it.
  const hiding = await page.addStyleTag({
    content: "canvas, .clock, .open-menu, .mark { visibility: hidden }",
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

test("carries the pillow with E, and puts it back on the bed with E", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Open the door")
  await goIntoRoom(page, "room-2")
  await pickUp(page, "pillow")
  expect((await getState(page)).litter["pillow-1"]).toEqual({
    kind: "carried",
    by: "p1",
  })
  await expect(page.getByText("Put down the pillow")).toBeVisible()
  await walkUpTo(page, BY_BED, "Put the pillow back")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).litter["pillow-1"])
    .toEqual({ kind: "putAway" })
  await expect(page.getByText("Make the bed")).toBeVisible()
})

test("carries the towels to the bathroom with E, and hangs them back on their rail with E", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Open the door")
  await goIntoRoom(page, "room-2")
  await pickUp(page, "towels")
  expect((await getState(page)).litter["towels-1"]).toEqual({
    kind: "carried",
    by: "p1",
  })
  await expect(page.getByText("Put down the towels")).toBeVisible()
  const { bathroom } = innWorld.guestRooms["room-2"]
  await goThrough(page, "room-2", bathroom!)
  const rail = innWorld.rooms[bathroom!].rail!
  const belowRail = {
    x: rail.x + rail.width / 2,
    y: rail.y + rail.height + 0.6 * CONFIG.unitsPerTile,
  }
  await walkUpTo(page, belowRail, "Hang the towels back")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).litter["towels-1"])
    .toEqual({ kind: "putAway" })
})

test("carries the bottle and the tray to the bin with E, which fills up, and its bag", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Open the door")
  await goIntoRoom(page, "room-2")
  const bin = innWorld.rooms["room-2"].bin!
  const byBin = { x: bin.x - CONFIG.reach / 2, y: bin.y + bin.height / 2 }
  const fill = async () => (await getState(page)).bins["room-2"]
  const first = await fill()
  for (const [kind, id] of [
    ["bottle", "bottle-1"],
    ["tray", "tray-1"],
  ] as const) {
    await pickUp(page, kind)
    // In hand: by the bin, it already offers to go in it.
    await expect(
      page.getByText(
        new RegExp(`Put down the ${kind}|Put the ${kind} in the bin`),
      ),
    ).toBeVisible()
    await walkUpTo(page, byBin, `Put the ${kind} in the bin`)
    await page.keyboard.press("e")
    await expect
      .poll(async () => (await getState(page)).litter[id])
      .toEqual({ kind: "putAway" })
  }
  expect(await fill()).toBe(first + 2)

  // Its bag is taken out, carried, put down and picked up again.
  await expect(page.getByText("Take out the bag")).toBeVisible()
  const bag = async () => Object.values((await getState(page)).bags)
  await page.keyboard.press("e")
  await expect.poll(bag).toEqual([{ kind: "carried", by: "p1" }])
  expect(await fill()).toBe(0)
  await expect(page.getByText("Put down the bag")).toBeVisible()
  await page.keyboard.press("e")
  await expect.poll(async () => (await bag())[0]?.kind).toBe("floor")
  await expect(page.getByText("Pick up the bag")).toBeVisible()
  await page.keyboard.press("e")
  await expect.poll(async () => (await bag())[0]?.kind).toBe("carried")
})

test("carries a bag out of the front door, and throws it in the big bin in the street", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  await walkTo(page, doorOf("room-2"), "Open the door")
  await goIntoRoom(page, "room-2")
  // Room 2's bin has something in it from the start. Beside its lower end, as
  // the tray is in reach of its upper one.
  const bin = innWorld.rooms["room-2"].bin!
  const byBin = { x: bin.x - CONFIG.reach / 2, y: bin.y + 0.9 * bin.height }
  await walkUpTo(page, byBin, "Take out the bag")
  await page.keyboard.press("e")
  const bags = async () => Object.values((await getState(page)).bags)
  await expect.poll(bags).toEqual([{ kind: "carried", by: "p1" }])

  await goThrough(page, "room-2", "hallway")
  await goThrough(page, "hallway", "lobby")
  await goThrough(page, "lobby", "street")
  const bigBin = innWorld.rooms.street.dumpster!
  const below = {
    x: bigBin.x + bigBin.width / 2,
    y: bigBin.y + bigBin.height + CONFIG.unitsPerTile,
  }
  await walkUpTo(page, below, "Throw the bag in the big bin")
  await page.keyboard.press("e")
  await expect.poll(bags).toEqual([])
  expect(await getRoom(page)).toBe("street")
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
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  // Stopped, and run on by the test: the scene would take 24 seconds.
  await page.clock.install({ time: 0 })
  await startNewGame(page)
  await page.clock.pauseAt(60_000)
  const sceneSteps = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
  /** Runs the game on, a few steps at a time, up to this step. */
  const runTo = async (step: number) => {
    for (;;) {
      const now = (await getState(page)).step
      if (now >= step) return
      const ms = (1000 / CONFIG.stepsPerSecond) * Math.min(4, step - now)
      await page.clock.fastForward(ms)
    }
  }
  await runTo(sceneSteps - 1)
  const [near] = THUNDER
  await expect
    .poll(() => allSoundsStarted(page))
    .toEqual([BELL, near, BELL, BELL, near, BUZZ, BUZZ])
  expect(await getState(page)).toMatchObject({ playFrom: null })
  await expect(page.locator(".clock")).toHaveCount(0)

  await runTo(sceneSteps)
  expect((await getState(page)).playFrom).toBe(sceneSteps)
  await page.clock.resume()
  await expect(page.locator(".clock")).toContainText("5:3")
  await goToHallway(page)
})
