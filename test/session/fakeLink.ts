import { vi } from "vitest"
import type { CloseReason, Connection } from "@/src/shared/net/connection"
import { changed } from "@/src/shared/net/changes"
import type { ChangeMessage, StateMessage } from "@/src/shared/net/messages"
import type { GameState } from "@/src/sim/state"

/** The states in what a host sent, as the other end puts them together. */
export const statesIn = (sent: readonly unknown[]): GameState[] => {
  let state: unknown
  return (sent as (StateMessage | ChangeMessage)[]).flatMap((message) => {
    if (message.kind === "state") state = message.state
    else if (message.kind === "change") state = changed(state, message.change)
    else return []
    return [state as GameState]
  })
}

/** A link whose other end is the test. */
export const fakeLink = (waiting = 0) => {
  const sent: unknown[] = []
  const onMessage: ((message: unknown) => void)[] = []
  const onClose: ((reason: CloseReason) => void)[] = []
  const link = { waiting }
  const connection: Connection = {
    send: (message) => sent.push(message),
    waiting: () => link.waiting,
    stillHere: vi.fn(),
    onMessage: (listener) => onMessage.push(listener),
    onClose: (listener) => onClose.push(listener),
    close: vi.fn((reason = "gone") => onClose.forEach((each) => each(reason))),
  }
  return {
    sent,
    connection,
    /** How much waits to go out, for the test to set. */
    link,
    receive: (message: unknown) => onMessage.forEach((each) => each(message)),
  }
}
