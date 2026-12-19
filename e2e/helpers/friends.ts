import type {} from "@/src/newGame"
import { test as base, expect, type Page } from "@playwright/test"
import { stayLocal } from "./localNetwork"

/*
 * Two pages meet through the menu, over the real PeerJS and the browser's own
 * WebRTC, with the test itself as their broker.
 */
/** The file that uses it also needs LOOPBACK in its `launchOptions`. */
export const test = base.extend<{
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

export const press = (page: Page, name: string) =>
  page.getByRole("button", { name }).click()
export const status = (page: Page) => page.getByRole("status")

/** Opens a room as Ana, and gives the link that invites a friend. */
export const host = async (page: Page) => {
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
