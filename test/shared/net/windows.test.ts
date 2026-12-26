// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from "vitest"
import type { Connection, Transport } from "@/src/shared/net/connection"
import { createWindowTransport } from "@/src/shared/net/windows"
import { createFakeChannels } from "./fakeChannel"
import { itIsATransport } from "./transportContract"

let channels: ReturnType<typeof createFakeChannels>
let transports: Transport[]
beforeEach(() => {
  channels = createFakeChannels()
  transports = []
})
afterEach(() => transports.forEach((transport) => transport.close()))

itIsATransport(() => ({
  openTransport() {
    const transport = createWindowTransport(channels.openChannel)
    transports.push(transport)
    return transport
  },
  settle: async () => channels.deliver(),
}))

/** A window, and everything that happens to its connections. */
const openWindow = (way: "listen" | "connect") => {
  const transport = createWindowTransport(channels.openChannel)
  transports.push(transport)
  const connections: Connection[] = []
  const heard: unknown[] = []
  transport[way]((connection) => {
    const number = connections.push(connection)
    connection.onMessage((message) => heard.push([number, message]))
    connection.onClose((reason) =>
      heard.push([number, reason === "gone" ? "closed" : reason]),
    )
    connection.send(`hello from ${way}`)
  })
  return { transport, connections, heard }
}

it.each([
  ["listen", "connect"],
  ["connect", "listen"],
] as const)("connects two windows when the first is to %s", (one, other) => {
  const first = openWindow(one)
  channels.deliver()
  const second = openWindow(other)
  channels.deliver()
  expect(first.heard).toEqual([[1, `hello from ${other}`]])
  expect(second.heard).toEqual([[1, `hello from ${one}`]])
})

it("connects once when both open at the same moment", () => {
  const host = openWindow("listen")
  const guest = openWindow("connect")
  channels.deliver()
  expect(host.connections).toHaveLength(1)
  expect(guest.connections).toHaveLength(1)
  expect(host.heard).toEqual([[1, "hello from connect"]])
})

it("brings plain data across, in order", () => {
  const host = openWindow("listen")
  const guest = openWindow("connect")
  channels.deliver()
  host.heard.length = 0
  for (let n = 0; n < 3; n += 1) guest.connections[0].send({ n })
  channels.deliver()
  expect(host.heard).toEqual([0, 1, 2].map((n) => [1, { n }]))
})

it("tells the other when a window goes, and connects to the next", () => {
  const host = openWindow("listen")
  const guest = openWindow("connect")
  channels.deliver()
  window.dispatchEvent(new Event("pagehide"))
  expect(channels.count()).toBe(0)

  const rest = { host: openWindow("listen"), guest: openWindow("connect") }
  channels.deliver()
  rest.host.transport.close()
  channels.deliver()
  expect(rest.guest.heard).toEqual([
    [1, "hello from listen"],
    [1, "closed"],
  ])
  openWindow("listen")
  channels.deliver()
  expect(rest.guest.heard.slice(2)).toEqual([[2, "hello from listen"]])
  expect(host.connections).toHaveLength(1)
  expect(guest.connections).toHaveLength(1)
})

it("hears nothing of an old connection once there is a new one", () => {
  const host = openWindow("listen")
  const old = openWindow("connect")
  channels.deliver()
  old.connections[0].send("late")
  old.transport.close()
  openWindow("connect")
  channels.deliver()
  expect(host.heard).toEqual([
    [1, "hello from connect"],
    [1, "late"],
    [1, "closed"],
    [2, "hello from connect"],
  ])
  old.connections[0].send("later")
  host.connections[0].send("later")
  channels.deliver()
  expect(host.heard).toHaveLength(4)
})

it("leaves a host that went without a word for the next one", () => {
  const { heard } = openWindow("connect")
  const silent = createWindowTransport(() => {
    const channel = channels.openChannel()
    const { postMessage } = channel
    channel.postMessage = (message) => {
      if ((message as { kind: string }).kind !== "close") postMessage(message)
    }
    return channel
  })
  transports.push(silent)
  silent.listen((connection) => connection.send("first"))
  channels.deliver()
  silent.close()
  openWindow("listen")
  channels.deliver()
  expect(heard).toEqual([
    [1, "first"],
    [1, "closed"],
    [2, "hello from listen"],
  ])
})

it("leaves a window alone once another has replaced it", () => {
  const host = openWindow("listen")
  const old = openWindow("connect")
  channels.deliver()
  openWindow("connect")
  channels.deliver()
  host.connections[0].close("replaced")
  channels.deliver()
  expect(old.heard).toEqual([
    [1, "hello from listen"],
    [1, "replaced"],
  ])
  expect(host.connections).toHaveLength(2)

  // Not even another host brings it back.
  host.transport.close()
  const next = openWindow("listen")
  channels.deliver()
  expect(old.connections).toHaveLength(1)
  expect(next.connections).toHaveLength(1)
})

it("ignores anything else on the channel", () => {
  const host = openWindow("listen")
  openWindow("connect")
  channels.deliver()
  const stray = channels.openChannel()
  const before = host.heard.length
  for (const message of [null, 1, "open", {}, { kind: "data", link: "x" }])
    stray.postMessage(message)
  stray.postMessage({ kind: "open", link: 5 })
  channels.deliver()
  expect(host.heard).toHaveLength(before)
  expect(host.connections).toHaveLength(1)
})
