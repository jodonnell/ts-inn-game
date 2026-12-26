/** Why the other side closed a link for good, so it must be left alone. */
const FINAL_REASONS = [
  /** It has another window to talk to instead of this one. */
  "replaced",
  /** Someone else has the only place there is. */
  "full",
  /** Its player has closed the room. */
  "left",
] as const
type FinalReason = (typeof FINAL_REASONS)[number]

/** Why a link closed. One that is only gone may come back. */
export type CloseReason = "gone" | FinalReason

export const isFinal = (reason: unknown): reason is FinalReason =>
  FINAL_REASONS.some((each) => each === reason)

export const isCloseReason = (reason: unknown): reason is CloseReason =>
  reason === "gone" || isFinal(reason)

/**
 * A link to another player's window. What is sent comes in order, each once,
 * for as long as the link is open.
 */
export type Connection = Readonly<{
  /**
   * Sends plain data, as JSON has it. It does nothing once the link is closed,
   * and may refuse what is longer than 256 KB.
   */
  send: (message: unknown) => void
  /**
   * How many bytes of what was sent still wait for the network, as far as this
   * window can tell. It stays near 0 unless the network can't keep up.
   */
  waiting: () => number
  /**
   * Lets the other side know that this window is there, though something holds it up
   * for so long that it can't by itself. It may be called as often as one likes.
   */
  stillHere: () => void
  /** Whatever comes is unchecked. Listen right away, to miss nothing. */
  onMessage: (listener: (message: unknown) => void) => void
  /** Called once, when the other side goes or either side closes the link. */
  onClose: (listener: (reason: CloseReason) => void) => void
  /** Both sides are told the reason, which is "gone" if none is given. */
  close: (reason?: CloseReason) => void
}>

/** Why a window can't be reached, or can't reach another, for a menu to say. */
export type Problem =
  /** Another game is already found under this code. */
  | "codeTaken"
  /** Nobody is there under this code. */
  | "nobodyThere"
  /** The service that introduces players can't be reached. */
  | "noNetwork"
  /** This browser can't talk to another directly. */
  | "unsupported"
  /** Both were introduced, but their networks let them find no way. */
  | "cannotReach"
  /** The other side closed the link for good. */
  | FinalReason
  | "other"

/** How it goes with listening or connecting. */
export type Status = Readonly<
  /**
   * On its way, also when it was open before. A window that listens and lost the
   * service that introduces players keeps the links it has.
   */
  | { kind: "connecting" }
  /** There is a link or, for a window that listens, a new one can come. */
  | { kind: "open" }
  /** It has given up and closed. Another try takes another transport. */
  | { kind: "failed"; problem: Problem }
>

/**
 * A way for players to reach each other. A window either listens or connects,
 * once. Listeners aren't called before `listen` or `connect` returns, except
 * for the first status.
 */
export type Transport = Readonly<{
  /** Calls back for everyone who connects. */
  listen: (
    onConnection: (connection: Connection) => void,
    onStatus?: (status: Status) => void,
  ) => void
  /**
   * Calls back once it reaches someone who listens. When that link closes, it
   * tries again, for the next, unless it was closed for good.
   */
  connect: (
    onConnection: (connection: Connection) => void,
    onStatus?: (status: Status) => void,
  ) => void
  /** Closes every link, for good, and gives up one on its way. */
  close: () => void
}>
