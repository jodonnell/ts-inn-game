/**
 * Why a link closed: its other side went, or has another window to talk to
 * instead of this one, which must then leave it alone.
 */
export type CloseReason = "gone" | "replaced"

/**
 * A link to another player's window. What is sent comes in order, each once,
 * for as long as the link is open.
 */
export type Connection = Readonly<{
  /** Sends plain data. It does nothing once the link is closed. */
  send: (message: unknown) => void
  /** Whatever comes is unchecked. Listen right away, to miss nothing. */
  onMessage: (listener: (message: unknown) => void) => void
  /** Called once, when the other side goes or either side closes the link. */
  onClose: (listener: (reason: CloseReason) => void) => void
  /** Both sides are told the reason, which is "gone" if none is given. */
  close: (reason?: CloseReason) => void
}>

/** A way for players to reach each other. A window either listens or connects. */
export type Transport = Readonly<{
  /** Calls back for everyone who connects. */
  listen: (onConnection: (connection: Connection) => void) => void
  /**
   * Calls back once it reaches someone who listens, whether they are there yet
   * or not. When that link closes, it tries again, for the next,
   * unless this window was replaced.
   */
  connect: (onConnection: (connection: Connection) => void) => void
  /** Closes every link, for good. */
  close: () => void
}>
