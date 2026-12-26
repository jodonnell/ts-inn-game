import type {} from "@/src/newGame"
import { expect, type BrowserContext, type Page } from "@playwright/test"
import { drawOnlyFor, test as base } from "./drawing"
import { runFast } from "./fastGame"
import { stayLocal } from "./localNetwork"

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
  expect(link.search).toBe("")
  link.searchParams.set("e2e", "1")
  return link.href
}
