import {
  isCloseReason,
  isFinal,
  type CloseReason,
  type Connection,
  type Status,
  type Transport,
} from "./connection"

/** The parts of a `BroadcastChannel` that are used. */
export type Channel = Pick<
  BroadcastChannel,
  "postMessage" | "onmessage" | "close"
>

/*
 * Every window on the channel hears everything the others post. So each link has
 * an id that the connecting window made up, and others ignore it.
 *
 * That window knocks with "open" when it starts, and again whenever another says
 * "here", as it starts to listen. So they may come in either order, and nobody
 * has to try again and again.
 */
type Envelope = Readonly<
  | { kind: "here" }
  | { kind: "open" | "accept" | CloseReason; link: string }
  | { kind: "data"; link: string; message: unknown }
>

type LinkEnd = Connection &
  Readonly<{
    receive: (message: unknown) => void
    shut: (reason: CloseReason) => void
  }>

const readEnvelope = (data: unknown): Envelope | null => {
  const { kind, link } = (data ?? {}) as Partial<{ kind: string; link: string }>
  return kind === "here" || typeof link === "string" ? (data as Envelope) : null
}

const newId = () => Math.random().toString(36).slice(2)

/**
 * Links windows of one browser on one computer, without any network. One that
 * connects waits for as long as it takes for another to listen.
 */
export const createWindowTransport = (
  openChannel: () => Channel = () => new BroadcastChannel("inn-game/1"),
): Transport => {
  const channel = openChannel()
  const ends = new Map<string, LinkEnd>()
  let onConnection: ((connection: Connection) => void) | null = null
  let onStatus: ((status: Status) => void) | undefined
  let isListening = false
  /** The id this window knocks with, while it has no link. */
  let knocking: string | null = null

  const post = (envelope: Envelope) => channel.postMessage(envelope)

  const createEnd = (link: string): LinkEnd => {
    let onMessage: ((message: unknown) => void)[] = []
    let onClose: ((reason: CloseReason) => void)[] = []
    const shut = (reason: CloseReason) => {
      if (!ends.delete(link)) return
      const listeners = onClose
      onMessage = []
      onClose = []
      listeners.forEach((listener) => listener(reason))
    }
    return {
      send(message) {
        if (ends.has(link)) post({ kind: "data", link, message })
      },
      // A browser hands it over at once, and doesn't tell if nobody reads it.
      waiting: () => 0,
      // Nobody gives up on a window that is silent.
      stillHere() {},
      onMessage: (listener) => onMessage.push(listener),
      onClose: (listener) => onClose.push(listener),
      close(reason = "gone") {
        if (!ends.has(link)) return
        post({ kind: reason, link })
        shut(reason)
      },
      receive: (message) => onMessage.forEach((listener) => listener(message)),
      shut,
    }
  }
  const addEnd = (link: string) => {
    const end = createEnd(link)
    ends.set(link, end)
    return end
  }
  const knock = () => {
    knocking ??= newId()
    post({ kind: "open", link: knocking })
  }

  const onEnvelope = (envelope: Envelope) => {
    if (envelope.kind === "here") {
      if (isListening || !onConnection) return
      // Only one listens at a time, so whoever did before is gone.
      ends.forEach((end) => end.shut("gone"))
      knock()
      return
    }
    const { kind, link } = envelope
    if (kind === "open") {
      // A window that knocked twice is let in once.
      if (!isListening || ends.has(link)) return
      const end = addEnd(link)
      post({ kind: "accept", link })
      onConnection?.(end)
    } else if (kind === "accept") {
      if (link !== knocking) return
      knocking = null
      const end = addEnd(link)
      end.onClose((reason) => {
        // If one that was replaced knocked, the two would go on forever.
        if (isFinal(reason)) {
          onConnection = null
          onStatus?.({ kind: "failed", problem: reason })
        }
        if (!onConnection) return
        onStatus?.({ kind: "connecting" })
        knock()
      })
      onStatus?.({ kind: "open" })
      onConnection?.(end)
    } else if (kind === "data") {
      ends.get(link)?.receive(envelope.message)
    } else if (isCloseReason(kind)) {
      ends.get(link)?.shut(kind)
    }
  }
  channel.onmessage = ({ data }) => {
    const envelope = readEnvelope(data)
    if (envelope) onEnvelope(envelope)
  }

  const close = () => {
    window.removeEventListener("pagehide", close)
    onConnection = null
    onStatus = undefined
    ends.forEach((end) => end.close())
    channel.close()
  }
  // So that the other window knows at once when this one closes or reloads.
  window.addEventListener("pagehide", close)

  return {
    listen(listener, statusListener) {
      onConnection = listener
      onStatus = statusListener
      isListening = true
      onStatus?.({ kind: "open" })
      post({ kind: "here" })
    },
    connect(listener, statusListener) {
      onConnection = listener
      onStatus = statusListener
      onStatus?.({ kind: "connecting" })
      knock()
    },
    close,
  }
}
