import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { createLink } from "@/src/shared/net/link"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const BEAT = '{"kind":"beat"}'

/** One end of a link, and what goes out of it. */
const openEnd = () => {
  const sent: string[] = []
  const heard: unknown[] = []
  const closeWire = vi.fn()
  const wire = { waiting: 0 }
  const link = createLink({
    send: (text) => sent.push(text),
    waiting: () => wire.waiting,
    close: closeWire,
  })
  link.connection.onMessage((message) => heard.push(message))
  link.connection.onClose((reason) => heard.push(`closed: ${reason}`))
  return { ...link, sent, heard, closeWire, wire }
}

/** Two ends that hear each other at once. */
const openBoth = () => {
  const [one, two] = [openEnd(), openEnd()]
  const pass = () => {
    one.sent.splice(0).forEach(two.receive)
    two.sent.splice(0).forEach(one.receive)
  }
  return { one, two, pass }
}

it("stays open for as long as both ends are there, though none says a word", () => {
  const { one, two, pass } = openBoth()
  for (let second = 0; second < 60; second += 1) {
    vi.advanceTimersByTime(1000)
    pass()
  }
  expect([one.heard, two.heard]).toEqual([[], []])
})

it("closes within a few seconds when nothing comes any more", () => {
  const { one, two, pass } = openBoth()
  vi.advanceTimersByTime(3000)
  pass()
  vi.advanceTimersByTime(4900)
  expect(one.heard).toEqual([])
  vi.advanceTimersByTime(1100)
  expect(one.heard).toEqual(["closed: gone"])
  expect(two.heard).toEqual(["closed: gone"])
  expect(one.closeWire).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it("doesn't take its own standstill for that", () => {
  const { heard, receive } = openEnd()
  vi.advanceTimersByTime(3000)
  // A window that was held up runs late timers once, and then hears the rest.
  vi.setSystemTime(Date.now() + 60_000)
  vi.advanceTimersByTime(1000)
  receive(BEAT)
  vi.advanceTimersByTime(4000)
  expect(heard).toEqual([])
})

it("says that it is there in the middle of a standstill, once a second", () => {
  const { one, two } = openBoth()
  // Its timers don't run while it stands still, but the clock goes on.
  let held = 0
  const clock = performance.now.bind(performance)
  vi.spyOn(performance, "now").mockImplementation(() => clock() + held)
  const standsStill = (ms: number) => (held += ms)
  one.connection.stillHere()
  expect(one.sent).toEqual([BEAT])
  standsStill(300)
  one.connection.stillHere()
  expect(one.sent).toEqual([BEAT])
  standsStill(700)
  one.connection.stillHere()
  expect(one.sent).toEqual([BEAT, BEAT])
  // For the other end that is as good as any beat.
  vi.advanceTimersByTime(4000)
  two.receive(BEAT)
  vi.advanceTimersByTime(4000)
  expect(two.heard).toEqual([])
  one.connection.close()
  one.sent.splice(0)
  standsStill(5000)
  one.connection.stillHere()
  expect(one.sent).toEqual([])
})

it("leaves the last words time to get out", () => {
  const { connection, sent, closeWire } = openEnd()
  connection.send("last")
  connection.close("replaced")
  connection.close()
  expect(sent).toEqual([
    '{"kind":"data","message":"last"}',
    '{"kind":"replaced"}',
  ])
  expect(closeWire).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(closeWire).toHaveBeenCalledOnce()
  expect(sent).toHaveLength(2)
})

it("tells how much still waits to go out, and nothing once it is closed", () => {
  const { connection, wire } = openEnd()
  expect(connection.waiting()).toBe(0)
  wire.waiting = 900
  expect(connection.waiting()).toBe(900)
  connection.close()
  expect(connection.waiting()).toBe(0)
})

it("closes when the wire does", () => {
  const { connection, heard, lose, sent } = openEnd()
  lose()
  lose()
  connection.send("late")
  expect(heard).toEqual(["closed: gone"])
  expect(sent).toEqual([])
  expect(vi.getTimerCount()).toBe(0)
})

it("drops what it can't read, and goes on", () => {
  const { heard, receive } = openEnd()
  const tooLong = JSON.stringify({ kind: "data", message: "x".repeat(2 ** 18) })
  const strange = [undefined, null, 5, new ArrayBuffer(8), { kind: "data" }]
  const unreadable = ["", "{", "null", "5", "[]", '{"kind":"other"}', tooLong]
  for (const data of [...strange, ...unreadable]) receive(data)
  expect(heard).toEqual([])
  receive('{"kind":"data","message":"fine"}')
  expect(heard).toEqual(["fine"])
})
