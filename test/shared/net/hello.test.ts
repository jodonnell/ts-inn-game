import { beforeEach, expect, it, vi } from "vitest"
import type { Connection } from "@/src/shared/net/connection"
import { greet } from "@/src/shared/net/hello"

const hello = (version: unknown) => ({ kind: "hello", version })

/** One end of a link, with the test at the other. */
const openEnd = (version?: string) => {
  const sent: unknown[] = []
  let receive: (message: unknown) => void = () => {}
  const connection: Connection = {
    send: (message) => sent.push(message),
    waiting: () => 0,
    stillHere() {},
    onMessage: (listener) => (receive = listener),
    onClose: () => {},
    close: vi.fn(),
  }
  const heard: unknown[] = []
  greet(connection, {
    version,
    onAgree: () => heard.push("agreed"),
    onMismatch: () => heard.push("mismatch"),
    onMessage: (message) => heard.push(message),
  })
  return { sent, heard, receive: (message: unknown) => receive(message) }
}
let end: ReturnType<typeof openEnd>
beforeEach(() => {
  end = openEnd("4")
})

it("says its version first", () => {
  expect(end.sent).toEqual([hello("4")])
  expect(end.heard).toEqual([])
})

it("passes on what comes once both have said the same version", () => {
  for (const message of [hello("4"), { n: 1 }, null, hello("4")])
    end.receive(message)
  expect(end.heard).toEqual(["agreed", { n: 1 }, null, hello("4")])
})

it.each(["3", "5", 4, null, undefined, {}])(
  "tells of another version, such as %o, and reads nothing after it",
  (version) => {
    for (const message of [hello(version), { n: 1 }, hello("4")])
      end.receive(message)
    expect(end.heard).toEqual(["mismatch"])
  },
)

it("reads nothing of who hasn't said hello", () => {
  for (const message of [null, "hello", 4, [], { version: "4" }, { n: 1 }])
    end.receive(message)
  expect(end.heard).toEqual([])
  end.receive(hello("4"))
  expect(end.heard).toEqual(["agreed"])
})

it("has two windows of this version agree", () => {
  const [one, two] = [openEnd(), openEnd()]
  one.sent.forEach(two.receive)
  two.sent.forEach(one.receive)
  expect([one.heard, two.heard]).toEqual([["agreed"], ["agreed"]])
})
