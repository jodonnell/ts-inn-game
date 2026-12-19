import { EventEmitter } from "node:events"
import { PUBLIC_BROKER } from "@/src/net/broker"
import { createPeerTransport } from "@/src/net/peers"

type ChannelOptions = { serialization?: string; reliable?: boolean }

/** The longest message that Chromium sends. */
const MAX_BYTES = 262_144

const problem = (type: string) => Object.assign(new Error(type), { type })

/**
 * A network in memory, for windows that use the real transport. It stands in for
 * PeerJS, with its broker and its links, and does what PeerJS 1.5.5 does as far
 * as src/net/peers.ts goes by it. Everything takes a timer, so use fake ones.
 */
export const createFakeNetwork = () => {
  /** Whom the broker knows. */
  const known = new Map<string, FakePeer>()
  const peers: FakePeer[] = []
  const channels = new Set<FakeChannel>()
  const network = {
    /** How long everything takes one way, from now on. */
    delayMs: 0,
    /** Set it with `setBroker`, unless it is to go silent. */
    broker: "up" as "up" | "down" | "silent",
    /** What comes of two who are introduced to each other. */
    links: "open" as "open" | "blocked" | "silent",
    /** How long it takes from being introduced until a link is open. */
    openingMs: 0,
    hasWebRTC: true,
  }

  class FakeChannel extends EventEmitter {
    open = false
    isCut = false
    other: FakeChannel | null = null
    readonly serialization: string
    readonly reliable: boolean
    private lastArrival = 0

    constructor({
      serialization = "binary",
      reliable = false,
    }: ChannelOptions) {
      super()
      this.serialization = serialization
      this.reliable = reliable
    }
    /** In order, also when the delay changes. */
    private toOther(arrive: (other: FakeChannel) => void) {
      const { other } = this
      const arrival = Math.max(Date.now() + network.delayMs, this.lastArrival)
      this.lastArrival = arrival
      setTimeout(() => {
        if (other && !this.isCut) arrive(other)
      }, arrival - Date.now())
    }
    start() {
      this.open = true
      channels.add(this)
      this.emit("open")
    }
    send(data: unknown) {
      if (!this.open) throw new Error("The channel isn't open")
      // PeerJS takes the browser's refusal for the end of the channel.
      if (Buffer.byteLength(String(data)) > MAX_BYTES) return this.close()
      // A real one, too, drops what it still has to send when it closes.
      this.toOther(
        (other) => this.open && other.open && other.emit("data", data),
      )
    }
    close() {
      channels.delete(this)
      if (!this.open) return
      this.open = false
      this.toOther((other) => other.close())
      this.emit("close")
    }
  }

  class FakePeer extends EventEmitter {
    disconnected = false
    destroyed = false
    readonly id: string
    readonly options: object
    private hasOpened = false
    private readonly own = new Set<FakeChannel>()

    constructor(id: string, options: object) {
      super()
      this.id = id
      this.options = options
      peers.push(this)
      this.register()
    }
    private register() {
      setTimeout(() => {
        // PeerJS says so even after it was destroyed.
        if (!network.hasWebRTC) return this.abort("browser-incompatible")
        if (this.disconnected || network.broker === "silent") return
        if (network.broker === "down") return this.loseBroker()
        if (known.has(this.id)) return this.abort("unavailable-id")
        known.set(this.id, this)
        this.hasOpened = true
        this.emit("open", this.id)
      }, network.delayMs)
    }
    private abort(type: string) {
      this.emit("error", problem(type))
      if (this.hasOpened) this.disconnect()
      else this.destroy()
    }
    loseBroker() {
      this.emit("error", problem("network"))
      this.disconnect()
    }
    connect(id: string, options: ChannelOptions) {
      const [here, there] = [new FakeChannel(options), new FakeChannel(options)]
      here.other = there
      there.other = here
      this.own.add(here)
      setTimeout(() => {
        const host = known.get(id)
        if (this.destroyed) return
        if (!host) return this.emit("error", problem("peer-unavailable"))
        host.own.add(there)
        host.emit("connection", there)
        if (network.links === "silent") return
        if (network.links === "blocked")
          return here.emit("error", problem("negotiation-failed"))
        setTimeout(() => {
          if (this.destroyed || host.destroyed) return
          there.start()
          here.start()
        }, network.openingMs)
      }, network.delayMs)
      return here
    }
    reconnect() {
      if (!this.disconnected || this.destroyed) throw new Error("It can't")
      this.disconnected = false
      this.register()
    }
    disconnect() {
      if (this.disconnected) return
      this.disconnected = true
      if (known.get(this.id) === this) known.delete(this.id)
      this.emit("disconnected", this.id)
    }
    destroy() {
      if (this.destroyed) return
      this.disconnect()
      this.own.forEach((channel) => channel.close())
      this.destroyed = true
    }
  }

  const library = { Peer: FakePeer } as unknown as typeof import("peerjs")

  return {
    ...{ network, peers, library },
    /** A window that is the host of a room, or joins it. */
    openTransport: (code = "ABC234") =>
      createPeerTransport({
        code,
        broker: PUBLIC_BROKER,
        load: async () => library,
      }),
    /** Takes the broker away from everyone, or brings it back. */
    setBroker(state: "up" | "down") {
      network.broker = state
      if (state === "down")
        [...known.values()].forEach((peer) => peer.loseBroker())
    },
    /** Closes every link there is, and both ends notice. */
    closeLinks: () => [...channels].forEach((channel) => channel.close()),
    /** Says once more that each link is open, as a second channel in it does. */
    openLinksAgain: () => channels.forEach((channel) => channel.emit("open")),
    /** Nothing gets through any link there is any more, and nobody is told. */
    cutLinks: () => channels.forEach((channel) => (channel.isCut = true)),
  }
}
