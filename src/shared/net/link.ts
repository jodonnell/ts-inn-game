import { isCloseReason, type CloseReason, type Connection } from "./connection"

/** Brings text to the other end, in order, until either end closes it. */
export type Wire = Readonly<{
  send: (text: string) => void
  /** How many bytes of that still wait to go out. */
  waiting: () => number
  close: () => void
}>

/** What goes along the wire, as JSON. */
type Envelope = Readonly<
  { kind: "beat" | CloseReason } | { kind: "data"; message: unknown }
>

/**
 * A wire can stay open for minutes after the other computer went to sleep or
 * lost its network. So each end says something every second, and gives up once
 * this many of its own seconds went by in silence. Counting those, and not
 * looking at a clock, keeps a window that was held up itself from giving up.
 */
const BEAT_MS = 1000
const MAX_SILENT_BEATS = 5

/** How long a closed link keeps its wire, for the last words to get out. */
export const LAST_WORDS_MS = 250

/**
 * Longer text is neither sent nor read. Chromium sends no more bytes than this
 * at once, and PeerJS closes the link if asked to. A game's state is far shorter.
 */
const MAX_BYTES = 2 ** 18

const isTooLong = (text: string) =>
  new TextEncoder().encode(text).length > MAX_BYTES

const readEnvelope = (data: unknown): Partial<Envelope> => {
  if (typeof data !== "string" || isTooLong(data)) return {}
  try {
    return (JSON.parse(data) as Partial<Envelope> | null) ?? {}
  } catch {
    return {}
  }
}

/** Makes a link of an open wire, whose owner passes on what happens to it. */
export const createLink = (wire: Wire) => {
  let isOpen = true
  let silentBeats = 0
  let onMessage: ((message: unknown) => void)[] = []
  let onClose: ((reason: CloseReason) => void)[] = []

  const post = (kind: "beat" | CloseReason) =>
    wire.send(JSON.stringify({ kind } satisfies Envelope))

  const shut = (reason: CloseReason) => {
    isOpen = false
    clearInterval(heart)
    const listeners = onClose
    onMessage = []
    onClose = []
    listeners.forEach((listener) => listener(reason))
  }
  /** Ends it here at once, as the other end is gone or said why it goes. */
  const end = (reason: CloseReason) => {
    if (!isOpen) return
    shut(reason)
    wire.close()
  }
  let lastBeatAt = -Infinity
  const beat = () => {
    lastBeatAt = performance.now()
    post("beat")
  }
  const heart = setInterval(() => {
    silentBeats += 1
    if (silentBeats > MAX_SILENT_BEATS) end("gone")
    else beat()
  }, BEAT_MS)

  const connection: Connection = {
    send(message) {
      if (!isOpen) return
      const text = JSON.stringify({ kind: "data", message })
      if (isTooLong(text)) console.warn("A message is too long to send.")
      else wire.send(text)
    },
    waiting: () => (isOpen ? wire.waiting() : 0),
    stillHere() {
      if (isOpen && performance.now() - lastBeatAt >= BEAT_MS) beat()
    },
    onMessage: (listener) => onMessage.push(listener),
    onClose: (listener) => onClose.push(listener),
    close(reason = "gone") {
      if (!isOpen) return
      post(reason)
      shut(reason)
      setTimeout(wire.close, LAST_WORDS_MS)
    },
  }

  return {
    connection,
    /** Takes whatever came along the wire. */
    receive(data: unknown) {
      if (!isOpen) return
      silentBeats = 0
      const envelope = readEnvelope(data)
      if (envelope.kind === "data")
        onMessage.forEach((listener) => listener(envelope.message))
      else if (isCloseReason(envelope.kind)) end(envelope.kind)
    },
    /** The wire closed by itself. */
    lose: () => end("gone"),
  }
}
