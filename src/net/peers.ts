import type { DataConnection, Peer } from "peerjs"
import { brokerOf, type Broker } from "./broker"
import {
  isFinal,
  type Connection,
  type Problem,
  type Status,
  type Transport,
} from "./connection"
import { createLink, LAST_WORDS_MS } from "./link"
import { createGuestId, peerIdOf } from "./rooms"

/*
 * PeerJS asks a broker to introduce two browsers, which then talk directly. The
 * host is found under its room's id. Its way to the broker can go away and come
 * back without harm to the links it has.
 *
 * What PeerJS says went wrong names the room, so only the kind of it is used.
 */

type PeerTransportOptions = Readonly<{
  /** The room to listen for, or to connect to. */
  code: string
  broker?: Broker
  /** Loads PeerJS, which those who play alone never need. */
  load?: () => Promise<Pick<typeof import("peerjs"), "Peer">>
}>

/** How long to wait for an answer: from the broker, and then from the host. */
const PATIENCE_MS = 20_000

/**
 * How long to wait before each new try after a loss. Then one that connects
 * gives up, and one that listens goes on with the last.
 */
const RETRY_MS = [500, 1000, 2000, 4000, ...Array<number>(7).fill(8000)]

/** What the types of PeerJS's errors mean. The rest are "other". */
const PROBLEMS: Partial<Record<string, Problem>> = {
  "unavailable-id": "codeTaken",
  "peer-unavailable": "nobodyThere",
  network: "noNetwork",
  disconnected: "noNetwork",
  "socket-error": "noNetwork",
  "socket-closed": "noNetwork",
  "browser-incompatible": "unsupported",
  "negotiation-failed": "cannotReach",
}
const problemOf = ({ type }: { type: string }) => PROBLEMS[type] ?? "other"

/** Only this kind brings each text as it was sent, and in order. */
const CHANNEL = { reliable: true, serialization: "raw" } as const

/** Links windows on any two computers. */
export const createPeerTransport = ({
  code,
  broker = brokerOf(import.meta.env),
  load = () => import("peerjs"),
}: PeerTransportOptions): Transport => {
  const roomId = peerIdOf(code)
  const links: Connection[] = []
  let peer: Peer | null = null
  /** Whether that one ever had a link, whose last words may be on their way. */
  let hasLinked = false
  let isClosed = false
  /** Runs out when an answer takes too long, or when it's time to try again. */
  let timer: ReturnType<typeof setTimeout> | undefined
  let status: Status["kind"] | null = null
  let onStatus: (status: Status) => void = () => {}

  const tell = (next: Status) => {
    if (isClosed || next.kind === status) return
    status = next.kind
    onStatus(next)
  }
  const after = (ms: number, act: () => void) => {
    clearTimeout(timer)
    timer = setTimeout(act, ms)
  }

  const close = () => {
    isClosed = true
    window.removeEventListener("pagehide", close)
    clearTimeout(timer)
    const last = peer
    if (!hasLinked) return last?.destroy()
    links.forEach((link) => link.close())
    setTimeout(() => last?.destroy(), LAST_WORDS_MS)
  }
  // So that the other window knows at once when this one closes or reloads.
  window.addEventListener("pagehide", close)

  const fail = (problem: Problem) => {
    if (isClosed) return
    close()
    onStatus({ kind: "failed", problem })
  }

  /** Goes to the broker under this id, unless it is closed meanwhile. */
  const openPeer = async (
    id: string,
    onProblem: (problem: Problem) => void,
  ) => {
    const library = await load().catch(() => null)
    if (isClosed) return null
    if (!library) return onProblem("noNetwork")
    try {
      peer = new library.Peer(id, { ...broker, debug: 0 })
      hasLinked = false
      return peer
    } catch {
      onProblem("other")
    }
  }

  /** Makes a link of a channel that is open. */
  const addLink = (channel: DataConnection, closeWire: () => void) => {
    const { connection, receive, lose } = createLink({
      send: (text) => void channel.send(text),
      // PeerJS takes it away once the channel is closed.
      waiting: () => channel.dataChannel?.bufferedAmount ?? 0,
      close: closeWire,
    })
    channel.on("data", receive)
    channel.on("close", lose)
    hasLinked = true
    links.push(connection)
    return connection
  }

  const listen = async (onConnection: (connection: Connection) => void) => {
    let wasOpen = false
    let tries = 0
    const host = await openPeer(roomId, fail)
    if (!host) return
    after(PATIENCE_MS, () => fail("noNetwork"))
    host.on("open", () => {
      wasOpen = true
      tries = 0
      clearTimeout(timer)
      tell({ kind: "open" })
    })
    host.on("error", (error) => {
      // Later ones are about one link, or the broker, which comes next.
      if (!wasOpen) fail(problemOf(error))
    })
    host.on("disconnected", () => {
      if (isClosed) return
      tell({ kind: "connecting" })
      after(RETRY_MS[Math.min(tries, RETRY_MS.length - 1)], () => {
        host.reconnect()
        // It then says that it is disconnected, again.
        after(PATIENCE_MS, () => host.disconnect())
      })
      tries += 1
    })
    host.on("connection", (channel) => {
      // PeerJS would put together the pieces of another kind, however long.
      const { reliable, serialization } = channel
      if (!reliable || serialization !== CHANNEL.serialization)
        return channel.close()
      // Whoever opens another channel in the same link would make it "open" again.
      channel.once("open", () => {
        if (!isClosed) onConnection(addLink(channel, () => channel.close()))
      })
    })
  }

  const connect = (onConnection: (connection: Connection) => void) => {
    let wasOpen = false
    let tries = 0
    const tryAgain = (problem: Problem) => {
      if (isClosed) return
      // Whoever was never there may never come, or the code is wrong.
      if (!wasOpen || tries === RETRY_MS.length) return fail(problem)
      tell({ kind: "connecting" })
      after(RETRY_MS[tries], () => void attempt())
      tries += 1
    }
    const attempt = async () => {
      const guest = await openPeer(createGuestId(), tryAgain)
      if (!guest) return
      let isOver = false
      const giveUp = (problem: Problem) => {
        if (isOver) return
        isOver = true
        guest.destroy()
        tryAgain(problem)
      }
      after(PATIENCE_MS, () => giveUp("noNetwork"))
      guest.on("error", (error) => giveUp(problemOf(error)))
      guest.on("open", () => {
        const channel = guest.connect(roomId, CHANNEL)
        after(PATIENCE_MS, () => giveUp("cannotReach"))
        channel.on("error", (error) => giveUp(problemOf(error)))
        channel.once("open", () => {
          isOver = true
          wasOpen = true
          tries = 0
          const link = addLink(channel, () => guest.destroy())
          link.onClose((reason) =>
            // If one that was replaced came back, the two would go on forever.
            isFinal(reason) ? fail(reason) : tryAgain("noNetwork"),
          )
          tell({ kind: "open" })
          onConnection(link)
        })
      })
    }
    void attempt()
  }

  const start =
    (begin: (onConnection: (connection: Connection) => void) => unknown) =>
    (
      onConnection: (connection: Connection) => void,
      statusListener: (status: Status) => void = () => {},
    ) => {
      onStatus = statusListener
      tell({ kind: "connecting" })
      void begin(onConnection)
    }
  return { listen: start(listen), connect: start(connect), close }
}
