import { expect, it } from "vitest"
import type { Connection, Status, Transport } from "@/src/shared/net/connection"

/** Windows that can reach each other, and only each other. */
type Network = Readonly<{
  openTransport: () => Transport
  /** Lets everything under way come to an end. */
  settle: () => Promise<void>
}>

/** Records what a window is told, and everything its links bring. */
export const open = (transport: Transport, way: "listen" | "connect") => {
  const connections: Connection[] = []
  const heard: unknown[] = []
  const statuses: Status[] = []
  transport[way](
    (connection) => {
      const number = connections.push(connection)
      connection.onMessage((message) => heard.push([number, message]))
      connection.onClose((reason) => heard.push([number, reason]))
    },
    (status) => statuses.push(status),
  )
  return { transport, connections, heard, statuses }
}

const connecting = { kind: "connecting" }
const isOpen = { kind: "open" }

/** What every transport does, so that the game can go by any of them. */
export const itIsATransport = (createNetwork: () => Network) => {
  const link = async () => {
    const { openTransport, settle } = createNetwork()
    const host = open(openTransport(), "listen")
    await settle()
    const guest = open(openTransport(), "connect")
    await settle()
    return { host, guest, openTransport, settle }
  }

  it("links a window that connects to the one that listens", async () => {
    const { host, guest, settle } = await link()
    expect(host.connections).toHaveLength(1)
    expect(guest.connections).toHaveLength(1)
    expect(host.statuses.at(-1)).toEqual(isOpen)
    expect(guest.statuses).toEqual([connecting, isOpen])
    const messages = [{ n: 1 }, { n: [2, null, "é"] }, "three", null]
    messages.forEach((message) => guest.connections[0].send(message))
    host.connections[0].send("back")
    await settle()
    expect(host.heard).toEqual(messages.map((message) => [1, message]))
    expect(guest.heard).toEqual([[1, "back"]])
  })

  it("has nothing waiting to be sent on a network that keeps up", async () => {
    const { host, settle } = await link()
    const [connection] = host.connections
    for (let n = 0; n < 5; n += 1) {
      expect(connection.waiting()).toBe(0)
      connection.send({ n })
      await settle()
    }
  })

  it("brings what was sent before a link closes, and nothing after", async () => {
    const { host, guest, settle } = await link()
    const [connection] = guest.connections
    connection.send("last")
    guest.transport.close()
    connection.send("late")
    connection.close()
    expect(guest.heard).toEqual([[1, "gone"]])
    await settle()
    expect(host.heard).toEqual([
      [1, "last"],
      [1, "gone"],
    ])
    host.connections[0].send("late")
    await settle()
    expect(guest.heard).toHaveLength(1)
    expect(host.statuses.at(-1)).toEqual(isOpen)
  })

  it("links again after a link was lost", async () => {
    const { host, guest, settle } = await link()
    host.connections[0].close()
    await settle()
    expect(host.connections).toHaveLength(2)
    expect(guest.connections).toHaveLength(2)
    expect(guest.statuses).toEqual([connecting, isOpen, connecting, isOpen])
    host.connections[1].send("again")
    await settle()
    expect(guest.heard).toEqual([
      [1, "gone"],
      [2, "again"],
    ])
  })

  it("links two at once, which hear nothing of each other", async () => {
    const { host, guest, openTransport, settle } = await link()
    const other = open(openTransport(), "connect")
    await settle()
    expect(host.connections).toHaveLength(2)
    host.connections[1].send("to the other")
    other.connections[0].send("from the other")
    await settle()
    expect(guest.heard).toEqual([])
    expect(other.heard).toEqual([[1, "to the other"]])
    expect(host.heard).toEqual([[2, "from the other"]])
  })

  it.each(["replaced", "full", "left"] as const)(
    "never links again once the other window closed it as %s",
    async (reason) => {
      const { host, guest, settle } = await link()
      host.connections[0].close(reason)
      await settle()
      expect(guest.heard).toEqual([[1, reason]])
      expect(guest.connections).toHaveLength(1)
      expect(guest.statuses.slice(2)).toEqual([
        { kind: "failed", problem: reason },
      ])
      expect(host.connections).toHaveLength(1)
    },
  )

  it("passes on why, also when everything closes right after", async () => {
    const { host, guest, settle } = await link()
    host.connections[0].send("last")
    host.connections[0].close("replaced")
    host.transport.close()
    await settle()
    expect(guest.heard).toEqual([
      [1, "last"],
      [1, "replaced"],
    ])
    expect(guest.statuses.at(-1)).toMatchObject({ problem: "replaced" })
  })

  it("says no more once it is closed", async () => {
    const { host, guest, settle } = await link()
    const told = [host, guest].map(({ statuses }) => [...statuses])
    host.transport.close()
    guest.transport.close()
    host.transport.close()
    await settle()
    expect([host.statuses, guest.statuses]).toEqual(told)
    expect(host.connections).toHaveLength(1)
    expect(guest.connections).toHaveLength(1)
  })
}
