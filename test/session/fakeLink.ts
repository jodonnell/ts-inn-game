import { vi } from "vitest"
import type { CloseReason, Connection } from "@/src/net/connection"

/** A link whose other end is the test. */
export const fakeLink = (waiting = 0) => {
  const sent: unknown[] = []
  const onMessage: ((message: unknown) => void)[] = []
  const onClose: ((reason: CloseReason) => void)[] = []
  const link = { waiting }
  const connection: Connection = {
    send: (message) => sent.push(message),
    waiting: () => link.waiting,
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
