import { CONFIG } from "@/src/sim/config"
import { FIRST_GUEST } from "@/src/sim/firstGuest"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { createWords, type AboutGuest } from "@/src/ui/words"
import { expect, type Locator, type Page } from "@playwright/test"
import { holdClock, test } from "./helpers/fastGame"
import {
  betweenFlashes,
  differenceOf,
  doorOf,
  frontOf,
  getPicture,
  getPlace,
  getRoom,
  getState,
  goIntoRoom,
  goPastGuest,
  goThrough,
  goToHallway,
  hasStarted,
  hookOf,
  pickUp,
  roomOf,
  skipScene,
  startAt,
  startNewGame,
  twoPictures,
  walkTo,
  walkUpTo,
} from "./helpers/newGame"

/** The answer that there is a room. */
const YES = createWords("en").choice("weHaveRoom", null)

test("opens the game with nothing wrong", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  await page.goto("/")
  await page.getByRole("button", { name: "Play alone" }).click()
  await expect(page.locator("canvas")).toHaveCount(1)
  await page.keyboard.press("e")
  await expect(page.getByText("Friday, Spring 13")).toBeVisible()
  expect(errors).toEqual([])
})

test("walks up the screen and opens a door with E", async ({ page }) => {
  // Without the mouse, or its guest is out of their door before anybody opens it
  const mice = { "room-3": "gone" } as const
  await startAt(page, frontOf("hallway", "lobby"), { mice })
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
  await walkUpTo(page, doorOf("room-3"), "Open the door")
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).doors["hallway/room-3"])
    .toBe(true)
  await expect(page.getByText("Close the door")).toBeVisible()
  // And then they can walk in.
  await goIntoRoom(page, "room-3")
})

test.describe("in real time", () => {
  // As two pictures are only the same if hardly any time goes by in between
  test.use({ isFast: false })
  test("draws the inn, and what changes in it @draws", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    // People breathe, blink and look round otherwise.
    await page.emulateMedia({ reducedMotion: "reduce" })
    // By the one at the far end, where the view stops going along with them
    await startAt(page, doorOf("room-5"))
    await walkUpTo(page, doorOf("room-5"), "Open the door")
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
    await goIntoRoom(page, "room-5")
    expect(differenceOf(hallway, await getPicture(page))).toBeGreaterThan(0.3)
  })
})

test("shows no words for what E does, only a light, and tells screen readers @draws", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await startAt(page, frontOf("lobby", "manager-room"))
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
  // The guest calls out if it takes long, over their
  // head, which is no word for E: so at a moment when they say nothing.
  await expect(async () => {
    await holdClock([page], true)
    const isQuiet = (await page.locator(".said").count()) === 0
    if (!isQuiet) await holdClock([page], false)
    expect(isQuiet).toBe(true)
  }).toPass()
  const picture = await getPicture(page)
  await holdClock([page], false)
  await hiding.evaluate((style) => (style as Element).remove())
  await expect(hint).toHaveText("E Talk")
  expect(new Set(picture).size).toBe(1)

  // Nor is there any on the answers of a conversation, and nothing ends it.
  await page.keyboard.press("e")
  // There is one thing to say to the first guest.
  const answer = "Yes, I just need to go clean the room real quick."
  await expect(marked(page)).toHaveAccessibleName(answer, {
    timeout: ASKED_MS,
  })
  await expect(saysOnlyE).toHaveCount(0)
  await answersWithE(page, answer)
  await expect(page.getByRole("button")).toHaveCount(0)
  await expect(saysOnlyE).toHaveCount(0)
})

/** Any guest who asks for a room: the first one never leaves, or has a choice. */
const GUS = "gus"

/**
 * Behind the front desk, greets a guest across it, who isn't the first. They begin there, as
 * the guest leaves if it takes them long to come.
 */
const greetGuest = async (page: Page) => {
  await startWithGuest(page, frontOf("lobby", "manager-room"))
  await askGuest(page)
}

const startWithGuest = (page: Page, place: Place) => {
  const { guests } = createGame(innWorld, { seed: 1, players: ["p1"] })
  return startAt(page, place, {
    guests: guests.map((guest) =>
      guest.id === FIRST_GUEST ? { ...guest, id: GUS } : guest,
    ),
  })
}

/** Talks to the guest beside the player, until there are answers to pick. */
const askGuest = async (page: Page) => {
  // They are soon angry, and then ask in other words.
  await holdClock([page], true)
  await expect(page.getByText("E Talk", { exact: true })).toBeVisible()
  await page.keyboard.press("e")
  await holdClock([page], false)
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

/**
 * Does something that has one of these words said, and has the game stand still in the
 * frame in which they show, all typed out. They are soon gone: a busy computer may
 * only get round to looking for them after that.
 */
const standStillAt = async (
  page: Page,
  [where, words]: readonly [where: string, words: readonly string[]],
  act: () => Promise<void>,
) => {
  const isShown = page.waitForFunction(
    ([where, words]) => {
      const shown = [...document.querySelectorAll(where)].some(
        (each) =>
          words.includes(each.textContent ?? "") && each.checkVisibility(),
      )
      if (shown) window.isClockHeld = true
      return shown
    },
    ...([[where, words], { polling: "raf", timeout: 15_000 }] as const),
  )
  await Promise.all([isShown, act()])
}

/** Gives the marked answer with E. The game stands still as it is over their head. */
const answersWithE = (page: Page, answer: string) =>
  standStillAt(page, [".said .typed", [answer]], () => page.keyboard.press("e"))

/** Waits until the guest has said all of their line, and the talk is over. */
const hearOut = (page: Page) =>
  expect
    .poll(async () => (await getState(page)).players[0].talk, {
      timeout: 15_000,
    })
    .toBeUndefined()

const sentencesOf = (line: LineId) => {
  const night = CONFIG.roomPrices["room-5"]
  const about: AboutGuest = { bill: 0, night, wrong: null, room: "" }
  return createWords("en").sentences(line, about)
}

/**
 * Waits until the guest says a sentence of this line over their head, as
 * screen readers are told: any of them, as each goes on to the next by itself.
 */
const says = (page: Page, line: LineId) => {
  const sentences = sentencesOf(line)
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

test("greets the guest and gives them a key, by keyboard @draws", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 })
  await greetGuest(page)
  // The E that opened it has picked nothing.
  await expect(marked(page)).toContainText(YES)

  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toHaveAccessibleName("I'm sorry, we have no room.")
  await page.keyboard.press("ArrowUp")
  await expect(marked(page)).toHaveAccessibleName(YES)

  const other = page.locator("button[aria-current=false]").first()
  // With the colours of the system, as in Windows High Contrast
  await page.emulateMedia({ forcedColors: "active" })
  expect(await sideOf(page, marked(page))).not.toEqual(
    await sideOf(page, other),
  )
  await page.emulateMedia({ forcedColors: "none" })

  await answersWithE(page, YES)
  await standStillAt(page, [".aloud", sentencesOf("willWait")], () =>
    holdClock([page], false),
  )
  // With no answers to it, nothing is by the player's head.
  await expect(page.getByRole("heading")).toBeHidden()
  expect((await getState(page)).guests[0].plan).toBe("wait")

  // E held as the line ends doesn't start it again.
  await page.keyboard.down("e")
  await holdClock([page], false)
  await hearOut(page)
  await page.waitForTimeout(400)
  await page.keyboard.up("e")
  await expect(page.getByRole("heading")).toBeHidden()
  expect((await getState(page)).players[0].talk).toBeUndefined()

  await walkTo(page, hookOf("room-5"), "Take the Room 5 key")
  await expect(page.getByText("Take the Room 5 key")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText("Put back the Room 5 key")).toBeVisible()
  await walkTo(page, innWorld.desk, "Give the Room 5 key")
  await expect(page.getByText("Give the Room 5 key")).toBeVisible()
  await page.keyboard.press("e")
  await says(page, "assigned")
  const { keys } = await getState(page)
  expect(keys["room-5"]).toEqual({ kind: "guest", id: GUS })
  await hearOut(page)
})

test("picks the marked choice with Tab, Down and Enter", async ({ page }) => {
  await greetGuest(page)
  await page.keyboard.press("Tab")
  await expect(marked(page)).toBeFocused()
  await expect(marked(page)).toContainText(YES)
  await page.keyboard.press("ArrowDown")
  await expect(marked(page)).toContainText("I'm sorry")
  await expect(marked(page)).toBeFocused()
  await page.keyboard.press("Enter")
  await says(page, "turnedAway")
})

test("turns the guest away with the mouse, leaving nothing in focus", async ({
  page,
}) => {
  // Without it, the view may still glide as the button is looked for.
  await page.emulateMedia({ reducedMotion: "reduce" })
  await greetGuest(page)
  const no = page.getByRole("button", { name: "we have no room" })
  const { x, y, width, height } = (await no.boundingBox())!
  const middle = { x: x + width / 2, y: y + height / 2 }
  // Asked again from the same spot, they come up in the same place.
  const { place } = (await getState(page)).players[0]
  await startWithGuest(page, place)
  // A mouse that happens to lie where the choices come up picks none.
  await page.mouse.move(middle.x, middle.y)
  await askGuest(page)
  expect(await no.boundingBox()).toEqual({ x, y, width, height })
  await page.waitForTimeout(300)
  await expect(marked(page)).toContainText(YES)
  await page.mouse.move(middle.x + 4, middle.y + 1)
  await expect(marked(page)).toContainText("I'm sorry")
  await no.click()
  await says(page, "turnedAway")
  // They are still there to say it.
  expect((await getState(page)).guests[0].plan).toBe("wait")
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
    "BODY",
  )

  // They walk out once they have said so, and are gone from the street. They are
  // there for less than a second of a fast game, which a busy page would miss if
  // it only looked now and then: so it is told of each state.
  await page.evaluate(() => {
    const places: Place[] = []
    Object.assign(window, { __placesOfWalkIn: places })
    window.__newGameTestApi!.watch(({ guests }) => {
      const walkIn = guests.find(({ wasHere }) => !wasHere)
      if (walkIn) places.push(walkIn.place)
    })
  })
  await hearOut(page)
  await expect(page.getByText("E Talk", { exact: true })).toBeHidden()
  const walkIn = async () =>
    // The others were staying already, some of them awake by now.
    (await getState(page)).guests.find(({ wasHere }) => !wasHere)
  expect((await walkIn())?.plan).toBe("leave")
  await expect.poll(walkIn).toBeUndefined()
  const last = await page.evaluate(() =>
    (window as unknown as { __placesOfWalkIn: Place[] }).__placesOfWalkIn.at(
      -1,
    ),
  )
  expect(roomOf(last)).toBe(roomOf(innWorld.wayOut))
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
 * lasts: the bell is 2.7, a rustle 0.3 and a door that opens 0.6. Thunder is left
 * out, as it comes when it likes, and the rain, which starts once and loops. So is the
 * music, whose notes are parts of files longer than any other. Only a file that loaded
 * has a length. A voice's syllables are all parts of one file,
 * of 0.9.
 */
const listenToPage = (page: Page) =>
  page.addInitScript(() => {
    const started: number[] = []
    Object.assign(window, { __soundsStarted: started })
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...args) {
      // Howler also plays nothing at all for a moment, to wake the browser up.
      const { duration } = this.buffer!
      const isMusic = duration > 8
      if (duration > 0.01 && !isMusic) started.push(Number(duration.toFixed(1)))
      return start.apply(this, args)
    }
  })

const BELL = 2.7
const RUSTLE = 0.3
const BUZZ = 0.7
const UNLATCH = 0.6
const VOICE = 0.9
const THUNDER = [6, 7.5]
const RAIN = 5

const allSoundsStarted = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __soundsStarted: number[] }).__soundsStarted,
  )
const soundsStarted = async (page: Page) =>
  (await allSoundsStarted(page)).filter(
    (each) => ![...THUNDER, RAIN].includes(each),
  )

test.describe("in real time", () => {
  // As a sound that loads too late is never heard
  test.use({ isFast: false })
  test("unlatches each door that opens, and rustles only for what is picked up", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await listenToPage(page)
    // Or a guest would burst out of their door on the way, and scream.
    const mice = { "room-3": "gone" } as const
    await startAt(page, frontOf("lobby", "hallway"), { mice })
    // The guest asks at once, and is answered, in voices.
    await goPastGuest(page)
    const unvoiced = async () =>
      (await soundsStarted(page)).filter((each) => each !== VOICE)
    await expect.poll(unvoiced).toEqual([UNLATCH])
    expect(await soundsStarted(page)).toContain(VOICE)
    await goIntoRoom(page, "room-5")
    await expect.poll(unvoiced).toEqual([UNLATCH, UNLATCH])
    // Nothing in there makes a sound by itself.
    const heard = await soundsStarted(page)
    await page.waitForTimeout(1500)
    expect(await soundsStarted(page)).toEqual(heard)
    await pickUp(page, "towels")
    await expect.poll(() => soundsStarted(page)).toEqual([...heard, RUSTLE])
  })
})

test("has the letters of a scream side by side on one line", async ({
  page,
}) => {
  // The guest with the mouse bursts out as soon as somebody is at their door.
  const [room] = Object.entries(innWorld.guestRooms).find(
    ([, { mouse }]) => mouse,
  )!
  await startAt(page, doorOf(room))
  const letters = page.locator(".bouncing .letter")
  // While there are only dots to see, as the guest is far off, the letters are nowhere.
  await expect(async () => {
    // Where each is without its bounce, from left to right
    const places = await letters.evaluateAll((all) =>
      (all as HTMLElement[]).map(({ offsetLeft, offsetTop }) => ({
        left: offsetLeft,
        top: offsetTop,
      })),
    )
    expect(places.length).toBeGreaterThan(1)
    for (const [i, { left, top }] of places.entries()) {
      expect(top).toBe(places[0].top)
      if (i > 0) expect(left).toBeGreaterThan(places[i - 1].left)
    }
  }).toPass({ timeout: 15_000 })
})

test("carries a bag out of the front door, and throws it in the big bin in the street", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  // The guest has been told to wait, and so doesn't stop them on the way.
  const { guests } = createGame(innWorld, { seed: 1, players: ["p1"] })
  await startAt(page, frontOf("room-5", "hallway"), {
    guests: guests.map((guest) =>
      guest.plan === "wait" ? { ...guest, waited: 0, answer: "told" } : guest,
    ),
  })
  // Room 5's bin has something in it from the start. Beside its lower end, as
  // the tray is in reach of its upper one, but no further than one can walk.
  const { bin, floors } = innWorld.rooms["room-5"]
  const byWall = floors[0].y + floors[0].height - CONFIG.playerHalfSize - 1
  const byBin = {
    x: bin!.x - CONFIG.reach / 2,
    y: Math.min(bin!.y + 0.9 * bin!.height, byWall),
  }
  // Down first, and then along the wall: who comes from above and goes a little
  // too far, as in a late frame, has the bin in their way.
  const beside = { x: byBin.x - 1.25 * CONFIG.unitsPerTile, y: byBin.y }
  await walkTo(page, beside, null)
  await walkUpTo(page, byBin, "Take out the bag")
  await page.keyboard.press("e")
  const bags = async () => Object.values((await getState(page)).bags)
  await expect.poll(bags).toEqual([{ kind: "carried", by: "p1" }])

  await goThrough(page, "room-5", "hallway")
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

test.describe("on a clock of its own", () => {
  test.use({ isFast: false })
  test("the opening scene is heard, and ends by itself", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await listenToPage(page)
    // Stopped, and run on by the test: the scene would take 20 seconds.
    await page.clock.install({ time: 0 })
    await page.goto("/?new&e2e=1")
    // Before the game starts, as it gives up on a sound that loads too late
    await page.clock.pauseAt(60_000)
    await page.getByRole("button", { name: "Play alone" }).press("Enter")
    await hasStarted(page)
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
    await runTo(1)
    // It rains from the start, and once is enough.
    const all = async () => (await allSoundsStarted(page)).toSorted()
    await expect
      .poll(async () => {
        // Howler tells of a file that has loaded by a timer: stopped, none fires.
        await page.clock.fastForward(1)
        return all()
      })
      .toEqual([BELL, RAIN].toSorted())
    await page.waitForLoadState("networkidle")
    await runTo(sceneSteps - 1)
    const [near] = THUNDER
    await expect
      .poll(async () =>
        (await allSoundsStarted(page)).filter((each) => each !== RAIN),
      )
      .toEqual([BELL, near, BELL, BELL, near, BUZZ])
    expect((await all()).filter((each) => each === RAIN)).toHaveLength(1)
    expect(await getState(page)).toMatchObject({ playFrom: null })
    await expect(page.locator(".clock")).toHaveCount(0)

    await runTo(sceneSteps)
    expect((await getState(page)).playFrom).toBe(sceneSteps)
    await page.clock.resume()
    await expect(page.locator(".clock")).toContainText("5:3")
    await goToHallway(page)
  })
})
