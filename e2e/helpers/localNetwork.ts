import type { BrowserContext, WebSocketRoute } from "@playwright/test"

/** Where the pages think PeerJS's broker is. Nothing listens there. */
const BROKER = {
  ...{ host: "127.0.0.1", port: 9, path: "/", secure: false, key: "test" },
  config: { iceServers: [] },
}

/** For `launchOptions`, so that two pages can meet on this computer itself. */
export const LOOPBACK = ["--allow-loopback-in-peer-connection"]

const isLocal = ({ hostname }: URL) =>
  hostname === "127.0.0.1" || hostname === "localhost"

/** A candidate's address is the fifth of its words. */
const isLoopback = (candidate: string) =>
  ["127.0.0.1", "::1"].includes(candidate.split(" ")[4])

type Message = {
  type: string
  dst: string
  payload?: { candidate?: { candidate: string } }
}

/**
 * Lets the pages of browsers talk to each other over WebRTC without leaving
 * this computer. The test itself is their broker, and introduces them only by
 * their loopback addresses. It does what PeerJS's own broker does. Each browser
 * has to be added before it opens a page.
 */
export const stayLocal = (baseURL: string) => {
  /** What a page asked for outside this computer. Nobody got it. */
  const strayed: string[] = []
  const known = new Map<string, WebSocketRoute>()
  let isUp = true
  let met = 0

  const add = async (context: BrowserContext) => {
    // With it, the browser uses addresses as they are. Without, it makes up names
    // for them, and asks the local network who has each.
    await context.grantPermissions(["microphone"], { origin: baseURL })
    await context.exposeFunction("stray", (what: string) => strayed.push(what))
    await context.addInitScript(() => {
      const Original = window.RTCPeerConnection
      window.RTCPeerConnection = class extends Original {
        private readonly servers: number
        constructor(config?: RTCConfiguration) {
          super({ ...config, iceServers: [] })
          this.servers = config?.iceServers?.length ?? 0
        }
        // From here on it would ask its servers. PeerJS makes a connection with
        // some of its own as it loads, but only to see whether it can.
        override async setLocalDescription(
          to?: RTCLocalSessionDescriptionInit,
        ) {
          if (this.servers > 0)
            (window as unknown as { stray: (what: string) => void }).stray(
              "ICE",
            )
          return super.setLocalDescription(to)
        }
      }
    })
    await context.route(
      (url) => /^https?:$/.test(url.protocol) && !isLocal(url),
      (route) => {
        strayed.push(new URL(route.request().url()).host)
        return route.abort()
      },
    )
    await context.routeWebSocket(
      (url) => !isLocal(url),
      (socket) => {
        strayed.push(new URL(socket.url()).host)
        void socket.close()
      },
    )
    await context.routeWebSocket(
      (url) => isLocal(url) && Number(url.port) === BROKER.port,
      (socket) => {
        met += 1
        if (!isUp) return void socket.close()
        const tell = (to: WebSocketRoute, message: object) =>
          to.send(JSON.stringify(message))
        const id = new URL(socket.url()).searchParams.get("id")!
        if (known.has(id))
          return tell(socket, { type: "ID-TAKEN", payload: {} })
        known.set(id, socket)
        socket.onClose(() => known.delete(id))
        socket.onMessage((data) => {
          const { type, dst, payload } = JSON.parse(String(data)) as Message
          if (type === "HEARTBEAT") return
          const other = known.get(dst)
          if (!other) return tell(socket, { type: "EXPIRE", src: dst })
          const candidate = payload?.candidate?.candidate
          if (candidate === undefined || isLoopback(candidate))
            tell(other, { type, src: id, dst, payload })
        })
        tell(socket, { type: "OPEN" })
      },
    )
  }

  return {
    add,
    broker: BROKER,
    strayed,
    /** How many times a page has turned to the broker. */
    met: () => met,
    setBroker(state: "up" | "down") {
      isUp = state === "up"
      if (isUp) return
      known.forEach((socket) => void socket.close())
      known.clear()
    },
  }
}
