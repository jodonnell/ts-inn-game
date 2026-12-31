import type {} from "@/src/newGame"
import { expect, type BrowserContext, type Page } from "@playwright/test"
import { drawOnlyFor, test as base } from "./drawing"
import { runFast } from "./fastGame"
import { stayLocal } from "./localNetwork"
import { getPlace, hasStarted } from "./newGame"

const prepare = async (
  context: BrowserContext,
  network: ReturnType<typeof stayLocal>,
) => {
  await network.add(context)
  await runFast(context)
  await context.addInitScript((broker) => {
    window.__newGameTestBroker = broker
    // The real one is the clipboard of whoever runs the tests.
    const clipboard = {
      writeText: async (text: string) => void (document.title = text),
    }
    Object.defineProperty(navigator, "clipboard", { value: clipboard })
  }, network.broker)
}

const openIn = async (
  context: BrowserContext,
  address = "/?new&e2e=1",
): Promise<Page> => {
  const page = await context.newPage()
  // Small, so that there is less to draw.
  await page.setViewportSize({ width: 480, height: 640 })
  await page.goto(address)
  return page
}

/*
 * Two pages meet through the menu, over the real PeerJS and the browser's own
 * WebRTC, with the test itself as their broker.
 */
export const test = base.extend<{
  network: ReturnType<typeof stayLocal>
  openPage: (address?: string) => Promise<Page>
  /** Opens a page in another browser, which shares nothing with the first. */
  openElsewhere: (address?: string) => Promise<Page>
}>({
  network: async ({ context, baseURL }, use) => {
    const network = stayLocal(baseURL!)
    await prepare(context, network)
    await use(network)
    expect(network.strayed).toEqual([])
  },
  openPage: async ({ context, network }, use) => {
    void network
    await use((address) => openIn(context, address))
  },
  openElsewhere: async ({ browser, baseURL, network }, use, testInfo) => {
    const context = await browser.newContext({ baseURL })
    await drawOnlyFor(testInfo, context)
    await prepare(context, network)
    await use((address) => openIn(context, address))
    await context.close()
  },
})

/**
 * Waits until the friend is in the host's game, and stays. A window that builds the inn is
 * held up, and without a graphics card that can be for longer than the five seconds after
 * which the other one gives their link up. The friend is let back in by itself then, and
 * builds it once more. The clock of both has to be held meanwhile, or the game goes on.
 */
export const areTogether = async (host: Page, friend: Page, name = "Bo") => {
  const lost = host.getByText(`${name} lost the connection`)
  await expect(async () => {
    // One that answers has heard from the other by then, or has given the link up. So the
    // friend is asked again after the host, who may have been held up in between.
    await hasStarted(friend)
    await expect(lost).toBeHidden({ timeout: 100 })
    expect(await getPlace(friend, "p2")).toBeDefined()
  }).toPass({ timeout: 60_000 })
}

export const press = (page: Page, name: string) =>
  page.getByRole("button", { name }).click()
export const status = (page: Page) => page.getByRole("status")

/**
 * Opens a room, for the saved game if there is one, and gives the link that
 * invites a friend.
 */
export const host = async (page: Page, name = "Ana") => {
  await press(page, "Play with a friend")
  await page.getByLabel("Your name").fill(name)
  await page.keyboard.press("Enter")
  await expect(status(page)).toHaveText(/^Waiting for your friend/)
  await press(page, "Copy invite link")
  await expect(page.getByText(/^Copied/)).toBeVisible()
  const link = new URL(await page.title())
  expect(link.search).toBe("?new")
  link.searchParams.set("e2e", "1")
  return link.href
}
