import type { Connection, Status, Transport } from "@/src/net/connection"
import { test as base, expect, type Page } from "@playwright/test"
import { LOOPBACK, stayLocal } from "./helpers/localNetwork"

declare global {
  interface Window {
    online: {
      transport: Transport
      links: Connection[]
      heard: unknown[]
      statuses: Status[]
    }
  }
}

const isOpen = { kind: "open" }
const failed = (problem: string) => ({ kind: "failed", problem })

/*
 * The real PeerJS and the browser's own WebRTC, between two pages that are empty
 * but for src/net/. The game itself goes by them in lobby.spec.ts.
 */
const test = base.extend<{
  network: ReturnType<typeof stayLocal>
  openPage: (way: "listen" | "connect", code?: string) => Promise<Page>
}>({
  network: async ({ context, baseURL }, use) => {
    const network = stayLocal(baseURL!)
    await network.add(context)
    await context.route("**/empty-page", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    )
    await use(network)
    expect(network.strayed).toEqual([])
  },
  openPage: async ({ context, network }, use) => {
    await use(async (way, code = "ABC234") => {
      const page = await context.newPage()
      await page.goto("/empty-page")
      await page.evaluate(
        async ({ way, code, broker, path }) => {
          const { createPeerTransport } = await import(path)
          const transport: Transport = createPeerTransport({ code, broker })
          const links: Connection[] = []
          const heard: unknown[] = []
          const statuses: Status[] = []
          window.online = { transport, links, heard, statuses }
          transport[way](
            (link) => {
              links.push(link)
              link.onMessage((message) => heard.push(message))
              link.onClose((reason) => heard.push(`closed: ${reason}`))
            },
            (status) => statuses.push(status),
          )
        },
        { way, code, broker: network.broker, path: "/src/net/peers.ts" },
      )
      return page
    })
  },
})

test.use({ launchOptions: { args: LOOPBACK } })

const statusOf = (page: Page, timeout = 5000) =>
  expect.poll(() => page.evaluate(() => window.online.statuses.at(-1)), {
    timeout,
  })
const heardBy = (page: Page, timeout = 5000) =>
  expect.poll(() => page.evaluate(() => window.online.heard), { timeout })
const send = (page: Page, message: unknown) =>
  page.evaluate((message) => window.online.links.at(-1)!.send(message), message)

test("two pages link directly, and know when one goes", async ({
  openPage,
}) => {
  const host = await openPage("listen")
  await statusOf(host).toEqual(isOpen)
  const guest = await openPage("connect")
  await statusOf(guest).toEqual(isOpen)
  // More than a whole game's state.
  const long = "é".repeat(100_000)
  await send(guest, { n: [1, long] })
  await send(guest, 2)
  await send(host, "back")
  await heardBy(host).toEqual([{ n: [1, long] }, 2])
  await heardBy(guest).toEqual(["back"])

  // What doesn't fit on its way at once waits, until it has all gone out.
  const waiting = await host.evaluate((long) => {
    const link = window.online.links.at(-1)!
    for (let i = 0; i < 10; i += 1) link.send(long)
    return link.waiting()
  }, long)
  expect(waiting).toBeGreaterThan(1_000_000)
  await expect
    .poll(() => host.evaluate(() => window.online.links.at(-1)!.waiting()))
    .toBe(0)

  // Sooner than silence would tell.
  await guest.close()
  await heardBy(host, 3000).toContain("closed: gone")
  const next = await openPage("connect")
  await statusOf(next).toEqual(isOpen)
  await send(host, "welcome")
  await heardBy(next).toEqual(["welcome"])
  // The last words get out, though everything closes right after them.
  await host.evaluate(() => {
    const { links, transport } = window.online
    links.at(-1)!.send("bye")
    links.at(-1)!.close("replaced")
    transport.close()
  })
  await statusOf(next).toEqual(failed("replaced"))
  await heardBy(next).toEqual(["welcome", "bye", "closed: replaced"])
})

test("a page says why it can't link, and a host outlasts its broker", async ({
  openPage,
  network,
}) => {
  const lost = await openPage("connect")
  await statusOf(lost).toEqual(failed("nobodyThere"))
  const host = await openPage("listen")
  await statusOf(host).toEqual(isOpen)
  const second = await openPage("listen")
  await statusOf(second).toEqual(failed("codeTaken"))
  const guest = await openPage("connect")
  await statusOf(guest).toEqual(isOpen)

  network.setBroker("down")
  await statusOf(host).toEqual({ kind: "connecting" })
  await send(guest, "still here")
  await heardBy(host).toEqual(["still here"])
  const early = await openPage("connect")
  await statusOf(early).toEqual(failed("noNetwork"))

  network.setBroker("up")
  // It asks every 8 seconds at least.
  await statusOf(host, 10_000).toEqual(isOpen)
  // A link that is lost comes back by itself.
  await host.evaluate(() => window.online.links[0].close())
  await expect
    .poll(() => host.evaluate(() => window.online.links.length))
    .toBe(2)
  await send(host, "again")
  await heardBy(guest).toEqual(["closed: gone", "again"])
})
