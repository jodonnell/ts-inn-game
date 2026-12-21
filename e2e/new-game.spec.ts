import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { createWords, type AboutGuest } from "@/src/ui/words"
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
  twoPictures,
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

  // They may have gone past the door by now. Up to it first, as the closet's
  // door on the way says the same.
  await walkUpTo(page, doorOf("room-1"), "Open the door")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).doors["hallway/room-1"])
    .toBe(true)
  await expect(page.getByText("Close the door")).toBeVisible()
  // And then they can walk in.
  await goIntoRoom(page, "room-1")
})

test("draws the inn, and what changes in it", async ({ page }) => {
  // It walks the whole hallway.
  test.slow()
  // Small, as test browsers draw without a graphics card.
  await page.setViewportSize({ width: 640, height: 360 })
  // People breathe, blink and look round otherwise.
  await page.emulateMedia({ reducedMotion: "reduce" })
  await startNewGame(page)
  await skipScene(page)
  await goToHallway(page)
  // Up to the one at the far end, where the view stops going along with them.
  // Up to it first, as the doors on the way say the same.
  await walkUpTo(page, doorOf("room-3"), "Open the door")
  // Only the inn: the clock over it goes on by itself.
  await page.addStyleTag({ content: ".ui { display: none }" })

  // They take a moment to come to a stop.
  await page.waitForTimeout(500)
  const [hallway, again] = await twoPictures(page)
  // Not blank: no colour fills it, and there are many.
  const counts = new Map<number, number>()
  for (const color of hallway) counts.set(color, (counts.get(color) ?? 0) + 1)
  expect(Math.max(...counts.values())).toBeLessThan(hallway.length * 0.8)
  expect(counts.size).toBeGreaterThan(50)
  // Nothing moves by itself in the hallway with reduced motion.
  expect(differenceOf(hallway, again)).toBe(0)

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
  await goIntoRoom(page, "room-3")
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

  // Nor is there any on the answers of a conversation, and nothing ends it.
  await page.keyboard.press("e")
  await expect(marked(page)).toHaveAccessibleName("Room 1 is ready now. 50.", {
    timeout: ASKED_MS,
  })
  await expect(saysOnlyE).toHaveCount(0)
  await page.keyboard.press("e")
  await answers(page, "Room 1 is ready now. 50.")
  await expect(page.getByRole("button")).toHaveCount(0)
  await expect(saysOnlyE).toHaveCount(0)
})

/** Goes out behind the front desk, and greets the guest across it. */
const greetGuest = async (page: Page) => {
  await startNewGame(page)
  await skipScene(page)
  await goToLobby(page)
  await expect(page.getByText("E Talk", { exact: true })).toBeVisible()
  await page.keyboard.press("e")
  // Over their head, a sentence at a time, as screen readers are told.
  await says(page, "needsRoom")
  await expect(page.locator(".said")).toBeVisible()
  await expect(page.getByText("E Talk", { exact: true })).toBeHidden()
  // The answers come once they have asked.
  const heading = page.getByRole("heading", { name: "Guest" })
  await expect(heading).toBeHidden()
  await expect(heading).toBeVisible({ timeout: ASKED_MS })
}

/** Long enough for a guest to ask what they have to, in milliseconds. */
const ASKED_MS = 15_000

const marked = (page: Page) => page.locator("button[aria-current=true]")

/** Waits until the player's answer shows over their head, all typed out. */
const answers = (page: Page, answer: string) =>
  expect(page.locator(".said .typed").filter({ hasText: answer })).toBeVisible()

/** Waits until the guest has said all of their line, and the talk is over. */
const hearOut = (page: Page) =>
  expect
    .poll(async () => (await getState(page)).players[0].talk, {
      timeout: 15_000,
    })
    .toBeUndefined()

/**
 * Waits until the guest says a sentence of this line over their head, as
 * screen readers are told: any of them, as each goes on to the next by itself.
 */
const says = (page: Page, line: LineId, paid = 0) => {
  const about: AboutGuest = { paid, gotBack: 0, wrong: null }
  const sentences = createWords("en").sentences(line, about)
  // The answer the player gave is told too.
  const sentence = new RegExp(`^(${sentences.map(RegExp.escape).join("|")})$`)
  return expect(
    page.locator(".aloud").filter({ hasText: sentence }),
  ).toHaveCount(1)
}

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
  await expect(marked(page)).toHaveAccessibleName(
    "The master bedroom, if you can wait. 90.",
  )
  await page.keyboard.press("ArrowUp")
  await expect(marked(page)).toHaveAccessibleName("Room 1 is ready now. 50.")

  const other = page.locator("button[aria-current=false]").first()
  // With the colours of the system, as in Windows High Contrast
  await page.emulateMedia({ forcedColors: "active" })
  expect(await sideOf(page, marked(page))).not.toEqual(
    await sideOf(page, other),
  )
  await page.emulateMedia({ forcedColors: "none" })

  await page.keyboard.press("e")
  await says(page, "willWait")
  await answers(page, "Room 1 is ready now. 50.")
  // With no answers to it, nothing is by the player's head.
  await expect(page.getByRole("heading")).toBeHidden()
  expect((await getState(page)).guests[0].plan).toBe("wait")

  // E held as the line ends doesn't start it again.
  await page.keyboard.down("e")
  await hearOut(page)
  await page.waitForTimeout(400)
  await page.keyboard.up("e")
  await expect(page.getByRole("heading")).toBeHidden()
  expect((await getState(page)).players[0].talk).toBeUndefined()

  await walkTo(page, hookOf("room-1"), "Take the Room 1 key")
  await expect(page.getByText("Take the Room 1 key")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText("Put back the Room 1 key")).toBeVisible()
  await walkTo(page, innWorld.desk, "Give the Room 1 key")
  await expect(page.getByText("Give the Room 1 key")).toBeVisible()
  await page.keyboard.press("e")
  await says(page, "assigned", 50)
  const { keys, payments } = await getState(page)
  expect(keys["room-1"]).toEqual({ kind: "guest", id: "soaked-guest" })
  expect(payments).toHaveLength(1)
  await hearOut(page)
})

test("picks the marked choice with Tab, Down and Enter", async ({ page }) => {
  await greetGuest(page)
  await page.keyboard.press("Tab")
  await expect(marked(page)).toBeFocused()
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toHaveAccessibleName("You can choose.")
  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toContainText("I'm sorry")
  await expect(marked(page)).toBeFocused()
  await page.keyboard.press("Enter")
  await says(page, "turnedAway")
})

test("picks an answer by its number", async ({ page }) => {
  await greetGuest(page)
  await page.keyboard.press("2")
  await says(page, "willWaitLonger")
  await answers(page, "The master bedroom, if you can wait. 90.")
  await expect(page.getByRole("button")).toHaveCount(0)
})

test("ends the talk with no answer once the player walks out of earshot", async ({
  page,
}) => {
  await greetGuest(page)
  // By the lobby's east wall, behind the desk's line, past earshot of the
  // guest. Clear of the stove by the back wall: the walk takes a place within
  // a quarter tile as reached, and there one would just touch it.
  const { lobby } = innWorld.rooms
  const tile = CONFIG.unitsPerTile
  const stove = lobby.furniture.find(({ kind }) => kind === "stove")!
  const far = {
    x: lobby.x + lobby.width - 3 * tile,
    y: stove.y + stove.height + CONFIG.playerHalfSize + tile / 2,
  }
  const { behind } = innWorld.counter!
  expect(far.y + CONFIG.playerHalfSize).toBeLessThan(behind.y + behind.height)
  const tiles = Math.hypot(far.x - innWorld.desk.x, far.y - innWorld.desk.y)
  expect(tiles / tile).toBeGreaterThan(CONFIG.earshot.noneTiles)
  // With the walking keys, while the answers show
  await walkTo(page, far, null)
  await expect(page.getByRole("heading")).toBeHidden()
  const { players, guests } = await getState(page)
  expect(players[0].talk).toBeUndefined()
  expect(guests[0].plan).toBe("wait")
  // Which is rude: it shows in how their stay goes.
  expect(guests[0].ignored).toBe(true)
})

test("says they'll be right with the guest with Q, and walks on", async ({
  page,
}) => {
  await greetGuest(page)
  const later = page.getByRole("button", { name: "I'll be right with you." })
  await expect(later).toBeVisible()
  await expect(later).toHaveAttribute("aria-keyshortcuts", "Q")
  await page.keyboard.down("d")
  await page.keyboard.press("q")
  await answers(page, "I'll be right with you.")
  await expect(page.getByRole("heading")).toBeHidden()
  const before = (await getPlace(page))!
  await expect.poll(async () => (await getPlace(page))!.x).not.toBe(before.x)
  await page.keyboard.up("d")
  const { players, guests } = await getState(page)
  expect(players[0].talk).toBeUndefined()
  expect(guests[0].answer).toBe("told")
  expect(guests[0].ignored).toBeUndefined()
})

test("turns the guest away with the mouse, leaving nothing in focus", async ({
  page,
}) => {
  // The guest asks twice, and says goodbye.
  test.slow()
  await greetGuest(page)
  const no = page.getByRole("button", { name: "we have no room" })
  const { x, y, width, height } = (await no.boundingBox())!
  const middle = { x: x + width / 2, y: y + height / 2 }
  // Asked again from the same spot, they come up in the same place: one who
  // was told someone will be right with them asks again, in short.
  await page.keyboard.press("q")
  await hearOut(page)
  // A mouse that happens to lie where the choices come up picks none.
  await page.mouse.move(middle.x, middle.y)
  await page.keyboard.press("e")
  await expect(no).toBeVisible()
  expect(await no.boundingBox()).toEqual({ x, y, width, height })
  await page.waitForTimeout(300)
  await expect(marked(page)).toContainText("Room 1 is ready now. 50.")
  await page.mouse.move(middle.x + 4, middle.y + 1)
  await expect(marked(page)).toContainText("I'm sorry")
  await no.click()
  await says(page, "turnedAway")
  expect((await getState(page)).guests).toHaveLength(1)
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
    "BODY",
  )

  // They go once they have said so.
  await hearOut(page)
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
 * it likes. Only a file that loaded has a length. A voice's syllables are all
 * parts of one file, of 0.9.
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
const VOICE = 0.9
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
  // lobby's were opened on the way. The guest asked on the way, and was
  // answered, in voices.
  const unvoiced = async () =>
    (await soundsStarted(page)).filter((each) => each !== VOICE)
  const opened = [...bells, CREAK, CREAK]
  await expect.poll(unvoiced).toEqual(opened)
  const heard = await soundsStarted(page)
  expect(heard).toContain(VOICE)
  await goIntoRoom(page, "room-2")
  await expect.poll(() => soundsStarted(page)).toEqual([...heard, CREAK])
  // Nothing in there makes a sound by itself.
  await page.waitForTimeout(1500)
  expect(await soundsStarted(page)).toEqual([...heard, CREAK])
  await pickUp(page, "towels")
  await expect
    .poll(() => soundsStarted(page))
    .toEqual([...heard, CREAK, RUSTLE])
})

test("babbles in the guest's voice as their words type out", async ({
  page,
}) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await greetGuest(page)
  const voiced = async () =>
    (await soundsStarted(page)).filter((each) => each === VOICE).length
  // A blip every few letters, of a sentence or more
  await expect.poll(voiced).toBeGreaterThan(3)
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
