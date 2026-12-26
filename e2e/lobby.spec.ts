import type {} from "@/src/newGame"
import type { GameState } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { holdClock, letRun } from "./helpers/fastGame"
import { areTogether, host, press, status, test } from "./helpers/friends"
import {
  getRoom,
  getState,
  goToHallway,
  goToLobby,
  hasStarted,
  hookOf,
  roomOf,
  skipScene,
  walkUpTo,
} from "./helpers/newGame"

/** Keeps every state that a page shows, for `statesSeen`. */
const keepStates = () => {
  const kept = new Map<number, GameState>()
  Object.assign(window, { __statesKept: kept })
  // A busy page would miss states if it only asked now and then, so it is told
  // of each, and of each game that a reload starts.
  let watched: Window["__newGameTestApi"]
  setInterval(() => {
    const api = window.__newGameTestApi
    if (api === watched) return
    watched = api
    api?.watch((state) => kept.set(state.step, state))
  }, 10)
}

/** Every state that a page has shown so far, by its step. */
const statesSeen = async (page: Page) => {
  const states = await page.evaluate(() =>
    JSON.stringify([
      ...(
        window as unknown as { __statesKept: Map<number, GameState> }
      ).__statesKept.values(),
    ]),
  )
  return new Map(
    (JSON.parse(states) as GameState[]).map((state) => [state.step, state]),
  )
}

/** Window 2 shows its own player where they will be, ahead of window 1. */
const withoutPlaceOf2 = ({ players, ...state }: GameState) => {
  const [one, { place: _, ...two }] = players
  void _
  return { ...state, players: [one, two] }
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
  // Two presses within one frame are as one that is held, and go on by one button.
  await expect(async () => {
    await page.keyboard.press("ArrowDown")
    const friend = page.getByRole("button", { name: "Play with a friend" })
    await expect(friend).toBeFocused({ timeout: 100 })
  }).toPass()
  await page.keyboard.press("e")
  await page.getByLabel("Your name").pressSequentially("Dewas")
  await expect(page.getByLabel("Your name")).toHaveValue("Dewas")
  expect(await page.evaluate(() => window.__newGameTestApi)).toBeUndefined()
  // Past hosting, on the first day and on the second
  for (const next of ["Host a game", "Skip to Saturday", "Join with a code"]) {
    await page.keyboard.press("Tab")
    await expect(page.getByRole("button", { name: next })).toBeFocused()
  }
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
  // Two pages draw at once.
  test.describe.configure({ timeout: 120_000 })

  test("two meet by a link, play, and keep their place", async ({
    context,
    openPage,
  }) => {
    await context.addInitScript(keepStates)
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

    // The scene mustn't be over by itself before one of them asks to skip it.
    await holdClock([ana, bo], true)
    await press(bo, "Ready")
    await expect(status(ana)).toHaveText(/^Bo is ready/)
    await press(ana, "Ready")
    await areTogether(ana, bo)
    expect((await getState(bo)).playFrom).toBeNull()
    await expect(async () => {
      // Each time, as the start screen may still be there to take the first.
      await ana.keyboard.press("e")
      await letRun([ana, bo], 3)
      const soon = { timeout: 100 }
      await expect(ana.getByText("Waiting for Bo")).toBeVisible(soon)
      await expect(bo.getByText("Ana wants to skip")).toBeVisible(soon)
    }).toPass({ timeout: 15_000 })
    await holdClock([ana, bo], false)
    await skipScene(bo, ana)

    // Each goes out, and the other sees it.
    await goToHallway(bo, "p2")
    await expect.poll(() => getRoom(ana, "p2")).toBe("hallway")
    await goToHallway(ana)
    await expect.poll(() => getRoom(bo)).toBe("hallway")

    // Whatever both windows showed of the same step was the same. Either skips
    // some while it is busy drawing, and on a slow computer many, but they
    // share some from after Bo went out.
    const [one, two] = await Promise.all([statesSeen(ana), statesSeen(bo)])
    const shared = [...two.keys()].filter((step) => one.has(step))
    const isOut = (state: GameState) =>
      roomOf(state.players[1].place) !== "manager-room"
    expect(shared.some((step) => isOut(one.get(step)!))).toBe(true)
    for (const step of shared)
      expect(withoutPlaceOf2(two.get(step)!), `step ${step}`).toEqual(
        withoutPlaceOf2(one.get(step)!),
      )

    // The link is in the address, and one press leads back to the same place.
    await bo.reload()
    await press(bo, "Join")
    await hasStarted(bo)
    // Not at once: Ana's window may still have to take them back in.
    await expect.poll(() => getRoom(bo, "p2")).toBe("hallway")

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
    await holdClock([ana, closing], true)
    for (const page of [closing, ana]) await press(page, "Ready")
    await areTogether(ana, closing)
    await holdClock([ana, closing], false)
    await skipScene(ana, closing)
    await goToLobby(closing, "p2")
    await walkUpTo(closing, hookOf("room-5"), "Take the Room 5 key", "p2")
    await closing.keyboard.press("e")
    await expect(closing.getByText("Put back the Room 5 key")).toBeVisible()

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
    // Ana hears of it only for a while, which a slow start of Bo's game can take.
    // Bo's place is kept for a minute of the game, so it waits for his page.
    await holdClock([ana], true)
    const bo = await join()
    await expect(ana.getByText("Bo is back.")).toBeVisible()
    await holdClock([ana], false)
    await hasStarted(bo)
    await expect(bo.getByText("Put back the Room 5 key")).toBeVisible()
    await expect(ana.getByText("Away", { exact: true })).toBeHidden()
    const { keys, players } = await getState(ana)
    expect(keys["room-5"]).toEqual({ kind: "player", id: "p2" })
    expect(players).toHaveLength(2)

    await ana.keyboard.press("Escape")
    await press(ana, "Leave the game")
    await expect(ana.getByRole("dialog")).toContainText("play on without you")
    await expect(ana.getByRole("button", { name: "Back" })).toBeFocused()
    await ana.keyboard.press("ArrowDown")
    await ana.keyboard.press("Enter")
    await expect(ana.getByRole("button", { name: "Play alone" })).toBeFocused()
    await expect(status(bo)).toContainText("either of you can host it again")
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

    // And beside the button to skip the scene, which mustn't be over by then
    await holdClock([ana, bo], true)
    await press(bo, "Ready")
    await press(ana, "Ready")
    await areTogether(ana, bo, "W".repeat(20))
    const words = ana.getByText(/^W{20} wants to skip/)
    await expect(async () => {
      // Each time, as the start screen may still be there to take the first.
      await bo.keyboard.press("e")
      await letRun([ana, bo], 3)
      await expect(words).toBeVisible({ timeout: 100 })
    }).toPass({ timeout: 15_000 })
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
