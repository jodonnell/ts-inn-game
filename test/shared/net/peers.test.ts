// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PUBLIC_BROKER } from "@/src/shared/net/broker"
import { LAST_WORDS_MS } from "@/src/shared/net/link"
import { createPeerTransport } from "@/src/shared/net/peers"
import { createFakeNetwork } from "./fakeNetwork"
import { itIsATransport, open } from "./transportContract"

let net: ReturnType<typeof createFakeNetwork>
const log = ["log", "warn", "error"] as const
beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  log.forEach((level) => vi.spyOn(console, level))
})
afterEach(() => {
  // A room's code lets anyone in, and no message of PeerJS's goes without it.
  for (const level of log) expect(console[level]).not.toHaveBeenCalled()
  vi.useRealTimers()
})

const settle = async (ms = 2000) => void (await vi.advanceTimersByTimeAsync(ms))

const host = () => open(net.openTransport(), "listen")
const guest = (code?: string) => open(net.openTransport(code), "connect")
const link = async () => {
  const both = { one: host(), two: guest() }
  await settle()
  return both
}

const connecting = { kind: "connecting" }
const isOpen = { kind: "open" }
const failed = (problem: string) => ({ kind: "failed", problem })

itIsATransport(() => ({ openTransport: net.openTransport, settle }))

describe("a window that can't be reached, or reach another, says why:", () => {
  it("the code is taken", async () => {
    const first = host()
    await settle()
    const second = host()
    await settle()
    expect(second.statuses).toEqual([connecting, failed("codeTaken")])
    expect(first.statuses).toEqual([connecting, isOpen])
  })

  it("nobody is there, and it doesn't ask again", async () => {
    host()
    const { statuses } = guest("XYZ789")
    await settle(60_000)
    expect(statuses).toEqual([connecting, failed("nobodyThere")])
    expect(net.peers).toHaveLength(2)
    expect(net.peers[1].destroyed).toBe(true)
  })

  it.each(["down", "silent"] as const)("the broker is %s", async (state) => {
    net.network.broker = state
    const both = [host(), guest()]
    await settle(20_000)
    for (const { statuses } of both)
      expect(statuses).toEqual([connecting, failed("noNetwork")])
  })

  it("PeerJS itself can't be loaded", async () => {
    const load = () => Promise.reject(new Error("offline"))
    const options = { code: "ABC234", broker: PUBLIC_BROKER, load }
    for (const way of ["listen", "connect"] as const) {
      const { statuses } = open(createPeerTransport(options), way)
      await settle()
      expect(statuses).toEqual([connecting, failed("noNetwork")])
    }
  })

  it("the browser has no WebRTC", async () => {
    net.network.hasWebRTC = false
    const both = [host(), guest()]
    await settle()
    for (const { statuses } of both)
      expect(statuses).toEqual([connecting, failed("unsupported")])
  })

  it.each(["blocked", "silent"] as const)(
    "the two networks find no way, and the link stays %s",
    async (state) => {
      net.network.links = state
      const { one, two } = await link()
      await settle(20_000)
      expect(two.statuses).toEqual([connecting, failed("cannotReach")])
      expect(one.statuses).toEqual([connecting, isOpen])
    },
  )

  it("anything else, such as settings that PeerJS refuses", async () => {
    const Peer = vi.fn(function () {
      throw new SyntaxError("The address is wrong")
    })
    const load = async () => ({ Peer }) as unknown as typeof import("peerjs")
    const options = { code: "ABC234", broker: PUBLIC_BROKER, load }
    const { statuses } = open(createPeerTransport(options), "connect")
    await settle()
    expect(statuses).toEqual([connecting, failed("other")])
  })
})

describe("giving up", () => {
  it.each([
    ["before PeerJS is there", 0, 0],
    ["while the broker answers", 50, 2],
    ["while the two are introduced", 150, 2],
  ])("works %s", async (_, after, peers) => {
    net.network.delayMs = 100
    const both = [host(), guest()]
    if (after) await settle(after)
    both.forEach(({ transport }) => transport.close())
    await settle(60_000)
    expect(net.peers).toHaveLength(peers)
    expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
    for (const { connections, statuses } of both) {
      expect(connections).toEqual([])
      expect(statuses.filter(({ kind }) => kind === "failed")).toEqual([])
    }
  })

  it("works in a browser that has no WebRTC", async () => {
    net.network.hasWebRTC = false
    net.network.delayMs = 100
    const both = [host(), guest()]
    await settle(50)
    both.forEach(({ transport }) => transport.close())
    await settle()
    for (const { statuses } of both) expect(statuses).toEqual([connecting])
  })

  it("works while a lost link is on its way back", async () => {
    const { one, two } = await link()
    net.network.delayMs = 100
    net.closeLinks()
    // It asked for an introduction, which is still under way.
    await settle(650)
    expect(net.peers).toHaveLength(3)
    two.transport.close()
    await settle()
    expect(one.connections).toHaveLength(1)
  })
})

describe("a link that is lost", () => {
  it("is noticed within a few seconds by both, and there is a new one", async () => {
    const { one, two } = await link()
    net.cutLinks()
    two.connections[0].send("lost")
    await settle(7000)
    expect(two.statuses).toEqual([connecting, isOpen, connecting, isOpen])
    expect(one.connections).toHaveLength(2)
    two.connections[1].send("found")
    await settle()
    expect(one.heard).toEqual([
      [1, "gone"],
      [2, "found"],
    ])
    expect(two.heard).toEqual([[1, "gone"]])
    // Its old way to the broker is closed too.
    expect(net.peers.map(({ destroyed }) => destroyed)).toEqual([
      ...[false, true, false],
    ])
  })

  it("is tried for over a minute, less and less often", async () => {
    const { one, two } = await link()
    one.transport.close()
    await settle(40_000)
    expect(two.statuses).toEqual([connecting, isOpen, connecting])
    expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
    const tries = net.peers.length
    expect(tries).toBeGreaterThan(5)
    expect(tries).toBeLessThan(12)
    const back = host()
    await settle(10_000)
    expect(back.connections).toHaveLength(1)
    expect(two.statuses.at(-1)).toEqual(isOpen)

    back.transport.close()
    await settle(60_000)
    expect(two.statuses.at(-1)).toEqual(connecting)
    await settle(240_000)
    expect(two.statuses.at(-1)).toEqual(failed("nobodyThere"))
    const { length } = net.peers
    await settle(240_000)
    expect(net.peers).toHaveLength(length)
  })

  it("is known at once when the browser knows it", async () => {
    const { one, two } = await link()
    net.closeLinks()
    await settle(100)
    expect([one.heard, two.heard]).toEqual([[[1, "gone"]], [[1, "gone"]]])
  })

  it("is known at once when the other window closes", async () => {
    const { one, two } = await link()
    const before = [one.statuses.length, two.statuses.length]
    window.dispatchEvent(new Event("pagehide"))
    // Both windows of this test have gone, so neither tries anything.
    expect([one.heard, two.heard]).toEqual([[[1, "gone"]], [[1, "gone"]]])
    await settle(60_000)
    expect([one.statuses.length, two.statuses.length]).toEqual(before)
    expect(net.peers).toHaveLength(2)
  })
})

describe("a host whose broker goes away", () => {
  it("keeps its links, and can be found again under the same code", async () => {
    const { one, two } = await link()
    net.setBroker("down")
    await settle(30_000)
    expect(one.statuses).toEqual([connecting, isOpen, connecting])
    two.connections[0].send("still here")
    await settle()
    expect(one.heard).toEqual([[1, "still here"]])
    expect(two.statuses).toEqual([connecting, isOpen])

    net.setBroker("up")
    await settle(10_000)
    expect(one.statuses.slice(2)).toEqual([connecting, isOpen])
    const late = guest()
    await settle()
    expect(late.statuses.at(-1)).toEqual(isOpen)
  })

  it("asks again when the broker says nothing", async () => {
    const { one } = await link()
    net.setBroker("down")
    net.network.broker = "silent"
    await settle(5000)
    net.setBroker("up")
    await settle(30_000)
    expect(one.statuses.at(-1)).toEqual(isOpen)
  })

  it("is soon back each time, however long it took before", async () => {
    const { one } = await link()
    net.setBroker("down")
    await settle(60_000)
    net.setBroker("up")
    await settle(8000)
    expect(one.statuses.at(-1)).toEqual(isOpen)
    net.setBroker("down")
    net.setBroker("up")
    await settle(600)
    expect(one.statuses.at(-1)).toEqual(isOpen)
  })

  it("says nothing while its last words get out", async () => {
    const { one } = await link()
    net.network.delayMs = 100
    net.setBroker("down")
    net.setBroker("up")
    await settle(520)
    const before = one.statuses.length
    one.transport.close()
    await settle()
    expect(one.statuses).toHaveLength(before)
    expect(net.peers[0].destroyed).toBe(true)
  })

  it("takes nobody whose link opens once it is closed", async () => {
    const { one } = await link()
    net.network.delayMs = 100
    net.network.openingMs = 100
    guest()
    // The two are introduced by now, but their link isn't open yet.
    await settle(250)
    one.transport.close()
    await settle(200)
    expect(one.connections).toHaveLength(1)
  })

  it("stops asking once it is closed", async () => {
    const { one } = await link()
    net.setBroker("down")
    one.transport.close()
    net.setBroker("up")
    await settle(60_000)
    expect(one.statuses).toEqual([connecting, isOpen, connecting])
    expect(net.peers[0].destroyed).toBe(true)
  })
})

it("takes only the kind of channel that this game opens", async () => {
  const { transport, connections } = host()
  await settle()
  const stranger = new net.library.Peer("stranger")
  // PeerJS puts the pieces of other kinds together before anybody can check
  // how long they get.
  const options = [{ reliable: true }, { serialization: "raw" }]
  await settle()
  options.forEach((each) => stranger.connect("inn-game-ABC234", each))
  await settle()
  expect(connections).toEqual([])
  transport.close()
})

it("counts a link once, though a stranger opens another channel in it", async () => {
  const { one, two } = await link()
  net.openLinksAgain()
  await settle()
  expect(one.connections).toHaveLength(1)
  expect(two.connections).toHaveLength(1)
})

it("keeps the link when a message is too long to send", async () => {
  const warn = vi.mocked(console.warn).mockImplementation(() => {})
  const { one, two } = await link()
  two.connections[0].send("é".repeat(140_000))
  two.connections[0].send("short")
  await settle()
  expect(one.heard).toEqual([[1, "short"]])
  expect(two.statuses).toEqual([connecting, isOpen])
  expect(warn).toHaveBeenCalledExactlyOnceWith("A message is too long to send.")
  warn.mockClear()
})

it("leaves nothing running once it is closed", async () => {
  const added = vi.spyOn(window, "addEventListener")
  const removed = vi.spyOn(window, "removeEventListener")
  const { one, two } = await link()
  one.transport.close()
  two.transport.close()
  await settle(LAST_WORDS_MS + 50)
  expect(vi.getTimerCount()).toBe(0)
  expect(added).toHaveBeenCalledTimes(2)
  expect(removed.mock.calls).toEqual(added.mock.calls)
})

it("tells PeerJS to print nothing, and where the broker is", async () => {
  await link()
  for (const { options } of net.peers)
    expect(options).toEqual({ ...PUBLIC_BROKER, debug: 0 })
})

it("brings everything late but in order on a slow network", async () => {
  const { one, two } = await link()
  net.network.delayMs = 400
  two.connections[0].send(1)
  net.network.delayMs = 100
  two.connections[0].send(2)
  await settle(399)
  expect(one.heard).toEqual([])
  await settle(1)
  expect(one.heard).toEqual([1, 2].map((n) => [1, n]))
})

it("tells how much still waits to be sent on a narrow network", async () => {
  const { one, two } = await link()
  // It takes a second for ten of these, and they go out one after another.
  net.network.bytesPerSecond = 10_000
  const [connection] = one.connections
  const message = "x".repeat(970)
  for (let n = 0; n < 10; n += 1) connection.send(message)
  expect(connection.waiting()).toBeCloseTo(10_000, -3)
  await settle(500)
  expect(connection.waiting()).toBeCloseTo(5000, -3)
  expect(two.heard).toHaveLength(5)
  await settle(700)
  expect(connection.waiting()).toBe(0)
  expect(two.heard).toHaveLength(10)
})
