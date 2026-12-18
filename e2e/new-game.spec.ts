import type {} from "@/src/newGame"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { Place } from "@/src/sim/world"
import { expect, test, type Page } from "@playwright/test"

const getPlace = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi?.getState().players[0].place)

/** What is drawn on the page, as the colour of each pixel of it. */
const getPicture = async (page: Page) => {
  const png = (await page.screenshot()).toString("base64")
  return page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`)
    const image = await createImageBitmap(await response.blob())
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data: bytes } = context.getImageData(
      ...([0, 0, image.width, image.height] as const),
    )
    return [...new Uint32Array(bytes.buffer)]
  }, png)
}

/** How much of the picture differs, from 0 to 1. */
const differenceOf = (one: number[], other: number[]) =>
  one.filter((color, index) => color !== other[index]).length / one.length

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
      /deps\/(react|three)|\/src\/(newGame|ui|render|session|sim)/.test(url),
    ),
  ).toEqual([])
})

test("walks up the screen and opens a door with E", async ({ page }) => {
  await page.goto("/?new&e2e=1")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "hallway" })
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
  await page.goto("/?new&e2e=1")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "hallway" })
  // Only the inn: the clock over it goes on by itself.
  await page.addStyleTag({ content: ".ui { display: none }" })

  const hallway = await getPicture(page)
  // Not blank: no colour fills it, and there are many.
  const counts = new Map<number, number>()
  for (const color of hallway) counts.set(color, (counts.get(color) ?? 0) + 1)
  expect(Math.max(...counts.values())).toBeLessThan(hallway.length * 0.8)
  expect(counts.size).toBeGreaterThan(50)
  // Nothing moves by itself in the hallway.
  expect(differenceOf(hallway, await getPicture(page))).toBe(0)

  const start = (await getPlace(page))!
  await page.keyboard.down("ArrowRight")
  await expect
    .poll(async () => (await getPlace(page))!.x)
    .toBeGreaterThan(start.x + 2000)
  await page.keyboard.up("ArrowRight")
  const walked = differenceOf(hallway, await getPicture(page))
  expect(walked).toBeGreaterThan(0.001)
  expect(walked).toBeLessThan(0.1)

  // They may have gone past the door by now.
  await walkTo(page, doorOf("room-1"), "Go into Room 1")
  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "room-1" })
  expect(differenceOf(hallway, await getPicture(page))).toBeGreaterThan(0.3)
})

const getState = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi!.getState())

/**
 * Walks along the hallway towards a spot until a prompt says this, and stops.
 *
 * It looks and steers in the page, in every frame. Playwright's own key presses
 * can come half a second late on a busy machine, and then two keys pressed
 * together first walk somewhere else, or a key is let go of too far along.
 */
const walkTo = async (page: Page, spot: Place, prompt: string) => {
  await page.evaluate(
    async ({ spot, prompt, tile }) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      const isShown = () =>
        [...document.querySelectorAll(".prompt")].some((each) =>
          each.textContent?.endsWith(` ${prompt}`),
        )
      let held: string[] = []
      const hold = (codes: string[]) => {
        const send = (type: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { code }))
        held
          .filter((code) => !codes.includes(code))
          .forEach((code) => send("keyup", code))
        codes
          .filter((code) => !held.includes(code))
          .forEach((code) => send("keydown", code))
        held = codes
      }
      /** Which way to go along an axis, or neither when it is near enough. */
      const towards = (from: number, to: number) =>
        Math.abs(to - from) < tile / 4 ? 0 : Math.sign(to - from)
      /** The keys that walk each way on the map, by its x and then its y. */
      const KEYS: Record<string, string[]> = {
        "0,0": [],
        "1,0": ["ArrowRight", "ArrowDown"],
        "-1,0": ["ArrowLeft", "ArrowUp"],
        "0,1": ["ArrowLeft", "ArrowDown"],
        "0,-1": ["ArrowRight", "ArrowUp"],
        "1,1": ["ArrowDown"],
        "-1,-1": ["ArrowUp"],
        "1,-1": ["ArrowRight"],
        "-1,1": ["ArrowLeft"],
      }
      for (;;) {
        if (isShown()) {
          hold([])
          // Where they have stopped may be a little further on.
          await nextFrame()
          await nextFrame()
          if (isShown()) return
        }
        const { place } = window.__newGameTestApi!.getState().players[0]
        // Along the middle of the hallway, clear of the cabinets by its wall.
        const isFar = Math.abs(spot.x - place.x) > 1.5 * tile
        const y = isFar ? 8.5 * tile : spot.y
        hold(KEYS[`${towards(place.x, spot.x)},${towards(place.y, y)}`])
        await nextFrame()
      }
    },
    { spot, prompt, tile: CONFIG.unitsPerTile },
  )
}

/*
 * Spots to walk to. Each is well in reach of what is there, not just in reach,
 * as `walkTo` is content a quarter of a tile away.
 */
const hookOf = (room: string): Place => {
  const { map, x, y, width, height } = innWorld.guestRooms[room].keySlot
  return {
    map,
    x: x + width / 2,
    y: y + height + 0.6 * CONFIG.unitsPerTile,
  }
}
const doorOf = (room: string): Place => {
  const { hallwayEntrance } = innWorld.guestRooms[room]
  const y = hallwayEntrance.y - 0.5 * CONFIG.unitsPerTile
  return { ...hallwayEntrance, y }
}

/** Walks east along the hallway to the guest, and greets them. */
const greetGuest = async (page: Page) => {
  await page.goto("/?new&e2e=1")
  await expect(page.getByText("Go into Room 1")).toBeVisible()
  await walkTo(page, innWorld.desk, "Talk")
  await expect(page.getByText("Talk", { exact: true })).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByRole("heading", { name: "Guest" })).toBeVisible()
  await expect(page.getByText("Do you have a room?")).toBeVisible()
  await expect(page.getByText("Talk", { exact: true })).toBeHidden()
}

const marked = (page: Page) => page.locator("button[aria-current=true]")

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
  await page.keyboard.press("e")
  await expect(page.getByText("Thank you. I'll wait here.")).toBeVisible()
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
  await expect(page.getByText("Talk", { exact: true })).toBeHidden()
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
 * lasts: the bell is 2.7 and the drip 0.2. Only a file that loaded has a length.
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

const soundsStarted = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __soundsStarted: number[] }).__soundsStarted,
  )

const BELL = 2.7
const DRIP = 0.2

test("rings the bell once, and drips only by the leak", async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 640, height: 360 })
  await listenToPage(page)
  await page.goto("/?new&e2e=1")
  // Browsers play nothing until a real key is pressed. This one does nothing
  // else, but is pressed only once the game is there to be unblocked by it.
  await expect(page.getByText("Go into Room 1")).toBeVisible()
  await page.keyboard.press("x")
  await expect.poll(() => soundsStarted(page)).toEqual([BELL])

  await walkTo(page, doorOf("room-2"), "Go into Room 2")
  await expect(page.getByText("Go into Room 2")).toBeVisible()
  expect(await soundsStarted(page)).toEqual([BELL])
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await soundsStarted(page)).length)
    .toBeGreaterThan(2)
  const [bell, ...drips] = await soundsStarted(page)
  expect(bell).toBe(BELL)
  expect(new Set(drips)).toEqual(new Set([DRIP]))

  await page.keyboard.press("e")
  await expect.poll(() => getPlace(page)).toMatchObject({ map: "hallway" })
  const { length } = await soundsStarted(page)
  // Long enough for three more drops.
  await page.waitForTimeout(2600)
  expect(await soundsStarted(page)).toHaveLength(length)
})
