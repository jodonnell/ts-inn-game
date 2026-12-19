import type {} from "@/src/newGame"
import { test as base, expect, type Page } from "@playwright/test"
import { LOOPBACK, stayLocal } from "./helpers/localNetwork"
import {
  getPlace,
  getState,
  goToHallway,
  goToLobby,
  hasStarted,
  hookOf,
  skipScene,
  walkTo,
} from "./helpers/newGame"

/*
 * Two pages meet through the menu, over the real PeerJS and the browser's own
 * WebRTC, with the test itself as their broker.
 */
const test = base.extend<{
  network: Awaited<ReturnType<typeof stayLocal>>
  openPage: (address?: string) => Promise<Page>
}>({
  network: async ({ context, baseURL }, use) => {
    const network = await stayLocal(context, baseURL!)
    await context.addInitScript((broker) => {
      window.__newGameTestBroker = broker
      // The real one is the clipboard of whoever runs the tests.
      const clipboard = {
        writeText: async (text: string) => void (document.title = text),
      }
      Object.defineProperty(navigator, "clipboard", { value: clipboard })
    }, network.broker)
    await use(network)
    expect(network.strayed).toEqual([])
  },
  openPage: async ({ context, network }, use) => {
    void network
    await use(async (address = "/?new&e2e=1") => {
      const page = await context.newPage()
      // Small, as test browsers draw without a graphics card.
      await page.setViewportSize({ width: 480, height: 640 })
      await page.goto(address)
      return page
    })
  },
})

test.use({ launchOptions: { args: LOOPBACK } })

const press = (page: Page, name: string) =>
  page.getByRole("button", { name }).click()
const status = (page: Page) => page.getByRole("status")

/** Opens a room as Ana, and gives the link that invites a friend. */
const host = async (page: Page) => {
  await press(page, "Play with a friend")
  await page.getByLabel("Your name").fill("Ana")
  await page.keyboard.press("Enter")
  await expect(status(page)).toHaveText(/^Waiting for your friend/)
  await press(page, "Copy invite link")
  await expect(page.getByText(/^Copied/)).toBeVisible()
  const link = new URL(await page.title())
  expect(link.search).toBe("?new")
  link.searchParams.set("e2e", "1")
  return link.href
}

test("the menu reaches for nobody", async ({ openPage, context, network }) => {
  const asked: string[] = []
  context.on("request", (request) => asked.push(request.url()))
  const page = await openPage()
  page.on("websocket", (socket) => asked.push(socket.url()))
  await press(page, "Play with a friend")
  await press(page, "Join with a code")
  await page.waitForLoadState("networkidle")
  expect(asked.filter((url) => /peerjs/i.test(url))).toEqual([])
  expect(network.met()).toBe(0)

  // As soon as somebody asks, it does.
  await page.getByLabel("Room code").fill("abc 234")
  await page.keyboard.press("Enter")
  await expect(status(page)).toContainText("no room with this code")
  expect(asked.filter((url) => /peerjs/i.test(url))).not.toEqual([])
  expect(network.met()).toBe(1)
})

test("can be gone through with the keyboard, and types every letter", async ({
  openPage,
}) => {
  const page = await openPage()
  await expect(page.getByRole("button", { name: "Play alone" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("e")
  await page.getByLabel("Your name").pressSequentially("Dewas")
  await expect(page.getByLabel("Your name")).toHaveValue("Dewas")
  expect(await page.evaluate(() => window.__newGameTestApi)).toBeUndefined()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")
  const code = page.getByLabel("Room code")
  await expect(code).toBeFocused()
  await code.pressSequentially("wasd")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("alert")).toContainText("6 letters and digits")
  await page.keyboard.press("Escape")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Play alone" })).toBeFocused()
  // It is remembered.
  await page.reload()
  await press(page, "Play with a friend")
  await expect(page.getByLabel("Your name")).toHaveValue("Dewas")
})

test("takes a double click or a held Enter as one press", async ({
  openPage,
  network,
}) => {
  const page = await openPage()
  const withFriend = page.getByRole("button", { name: "Play with a friend" })
  const host = page.getByRole("button", { name: "Host a game" })
  // Right where the next screen has a button
  await withFriend.click()
  const { x, y, width, height } = (await host.boundingBox())!
  await page.keyboard.press("Escape")
  await withFriend.evaluate(
    (button, at) => {
      const { style } = button
      Object.assign(style, { position: "fixed", left: "0", top: "0" })
      Object.assign(style, { width: `${at.x}px`, height: `${at.y}px` })
    },
    { x: x + width, y: y + height },
  )
  await page.mouse.dblclick(x + width / 2, y + height / 2)
  await expect(host).toBeVisible()
  await page.keyboard.press("Escape")

  await withFriend.focus()
  for (let i = 0; i < 5; i += 1) await page.keyboard.down("Enter")
  await page.keyboard.up("Enter")
  await expect(host).toBeVisible()
  expect(network.met()).toBe(0)
})

test("says what went wrong, and tries again", async ({ openPage, network }) => {
  const page = await openPage()
  network.setBroker("down")
  await press(page, "Play with a friend")
  await press(page, "Host a game")
  await expect(status(page)).toContainText("can't be reached")
  network.setBroker("up")
  await press(page, "Try again")
  await expect(status(page)).toHaveText(/^Waiting for your friend/)
})

test.describe("with a friend", () => {
  // Two pages draw at once, without a graphics card.
  test.describe.configure({ timeout: 120_000 })

  test("two meet by a link, play, and keep their place", async ({
    openPage,
  }) => {
    const ana = await openPage()
    const link = await host(ana)
    const bo = await openPage(link)
    await bo.getByLabel("Your name").fill("Bo")
    await press(bo, "Join")
    await expect(status(bo)).toHaveText(/^Ana is here/)
    await expect(status(ana)).toHaveText(/^Bo is here/)

    const cy = await openPage(link)
    await press(cy, "Join")
    await expect(status(cy)).toContainText("Nobody else can come in")
    await cy.close()

    await press(bo, "Ready")
    await expect(status(ana)).toHaveText(/^Bo is ready/)
    await press(ana, "Ready")
    for (const page of [ana, bo]) await hasStarted(page)
    expect((await getState(bo)).playFrom).toBeNull()
    await ana.keyboard.press("e")
    await expect(ana.getByText("Waiting for Bo")).toBeVisible()
    await expect(bo.getByText("Ana wants to skip")).toBeVisible()
    await skipScene(bo, ana)

    // Each goes out, and the other sees it.
    await goToHallway(bo, "p2")
    await expect
      .poll(() => getPlace(ana, "p2"))
      .toMatchObject({
        ...{ map: "hallway" },
      })
    await goToHallway(ana)
    await expect.poll(() => getPlace(bo)).toMatchObject({ map: "hallway" })

    // The link is in the address, and one press leads back to the same place.
    await bo.reload()
    await press(bo, "Join")
    await hasStarted(bo)
    expect(await getPlace(bo, "p2")).toMatchObject({ map: "hallway" })

    // It crashes, and can't say that the game is over.
    ana.goto("chrome://crash").catch(() => {})
    await expect(status(bo)).toContainText("connection was lost", {
      // A link is given up after five seconds of silence.
      timeout: 10_000,
    })
    await press(bo, "Leave the room")
    await bo.keyboard.press("Escape")
    await bo.keyboard.press("Escape")
    await expect(bo.getByRole("button", { name: "Play alone" })).toBeFocused()
    expect(new URL(bo.url()).hash).toBe("")
  })

  test("a friend comes back to their key, until the host ends the game", async ({
    openPage,
  }) => {
    const ana = await openPage()
    const link = await host(ana)
    const join = async () => {
      const bo = await openPage(link)
      await bo.getByLabel("Your name").fill("Bo")
      await press(bo, "Join")
      return bo
    }
    const closing = await join()
    await expect(status(ana)).toHaveText(/^Bo is here/)
    for (const page of [closing, ana]) await press(page, "Ready")
    await skipScene(ana, closing)
    await goToLobby(closing, "p2")
    await walkTo(closing, hookOf("room-1"), "Take the Room 1 key", "p2")
    await closing.keyboard.press("e")
    await expect(closing.getByText("Put back the Room 1 key")).toBeVisible()

    // The page closes, and Ana plays on.
    await closing.close()
    await expect(ana.getByText("Bo lost the connection")).toBeVisible()
    await expect
      .poll(async () => (await getState(ana)).players[1].away)
      .toBe(true)
    await goToLobby(ana)
    await expect(ana.getByText("Away", { exact: true })).toBeVisible()
    await press(ana, "Copy invite link")
    expect(await ana.title()).toContain(new URL(link).hash)

    // Nothing but the link leads them back, in another window.
    const bo = await join()
    await hasStarted(bo)
    await expect(bo.getByText("Put back the Room 1 key")).toBeVisible()
    await expect(ana.getByText("Bo is back.")).toBeVisible()
    await expect(ana.getByText("Away", { exact: true })).toBeHidden()
    const { keys, players } = await getState(ana)
    expect(keys["room-1"]).toEqual({ kind: "player", id: "p2" })
    expect(players).toHaveLength(2)

    await ana.keyboard.press("Escape")
    await press(ana, "Leave the game")
    await expect(ana.getByRole("dialog")).toContainText("over for both of you")
    await expect(ana.getByRole("button", { name: "Back" })).toBeFocused()
    await ana.keyboard.press("ArrowDown")
    await ana.keyboard.press("Enter")
    await expect(ana.getByRole("button", { name: "Play alone" })).toBeFocused()
    await expect(status(bo)).toContainText("the game is over for both of you")
    await bo.keyboard.press("Enter")
    await expect(bo.getByRole("button", { name: "Play alone" })).toBeFocused()
  })

  test("a long name without a space fits on a small screen", async ({
    openPage,
  }) => {
    const ana = await openPage()
    const link = await host(ana)
    const bo = await openPage(link)
    await ana.setViewportSize({ width: 390, height: 700 })
    await bo.getByLabel("Your name").fill("W".repeat(20))
    await press(bo, "Join")
    await expect(status(ana)).toHaveText(/^W{20} is here/)
    const isWider = (element: Element) =>
      element.scrollWidth > element.clientWidth
    for (const name of [".status", ".players", ".sheet", ".start"])
      expect(await ana.locator(name).evaluate(isWider), name).toBe(false)

    // And beside the button to skip the scene
    await press(bo, "Ready")
    await press(ana, "Ready")
    for (const page of [ana, bo]) await hasStarted(page)
    await bo.keyboard.press("e")
    const words = ana.getByText(/^W{20} wants to skip/)
    await expect(words).toBeVisible()
    expect((await words.boundingBox())!.x).toBeGreaterThanOrEqual(0)
    const skip = ana.getByRole("button", { name: "Skip" })
    const { x, width } = (await skip.boundingBox())!
    expect(x + width).toBeLessThanOrEqual(390)
  })

  test("a link opened in the menu leads to the room, until its host leaves", async ({
    openPage,
  }) => {
    const ana = await openPage()
    const link = await host(ana)
    const bo = await openPage()
    await bo.evaluate(
      (hash) => (window.location.hash = hash),
      new URL(link).hash,
    )
    await expect(bo.getByRole("button", { name: "Join" })).toBeFocused()
    await bo.keyboard.press("Enter")
    await expect(status(bo)).toHaveText(/^Ana is here/)
    await press(ana, "Leave the room")
    await expect(status(bo)).toContainText("closed the room")
    await press(bo, "Back to the menu")
    await expect(bo.getByRole("button", { name: "Play alone" })).toBeFocused()
  })
})
