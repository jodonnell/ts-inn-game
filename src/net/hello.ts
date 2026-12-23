import type { Connection } from "./connection"

/**
 * Two windows only play together if both have this one number. Raise it with
 * any change that has them send something else, or play or show the same game
 * another way: the messages, the state, the rules, the rooms or the numbers.
 * test/net/version.test.ts fails after most of those.
 *
 * 10 is out. 11 is a guest disturbed by somebody coming into their room, and
 * 12 bathrooms as rooms of their own. 13 is things carried and bins, 14 bags
 * taken out of bins, and 15 the street, with its big bin: docs/trash-plan.md.
 */
export const VERSION = 66

/** Every version says hello like this, for others to know it by. */
type Hello = Readonly<{ kind: "hello"; version: number }>

type GreetOptions = Readonly<{
  version?: number
  /** The other window has the same version. */
  onAgree: () => void
  /** It has another, so the link is of no use. It's told the same. */
  onMismatch: () => void
  /** Gives whatever comes after both agree. It is unchecked. */
  onMessage: (message: unknown) => void
}>

const isHello = (message: unknown): message is Partial<Hello> =>
  (message as Partial<Hello> | null)?.kind === "hello"

/**
 * Says hello over a new link and waits for the other window to. Until then, and
 * for good if its version is another, nothing it sends is read.
 *
 * The link stays open either way. If it closed, the two would meet again and
 * again, and so they meet anew as soon as one of them has reloaded.
 */
export const greet = (
  connection: Connection,
  { version = VERSION, onAgree, onMismatch, onMessage }: GreetOptions,
) => {
  let other: "unknown" | "same" | "different" = "unknown"
  connection.onMessage((message) => {
    if (other === "same") return onMessage(message)
    if (other === "different" || !isHello(message)) return
    other = message.version === version ? "same" : "different"
    if (other === "same") onAgree()
    else onMismatch()
  })
  connection.send({ kind: "hello", version } satisfies Hello)
}
