import { afterEach, expect, it, vi } from "vitest"
import { createWatchers } from "@/src/shared/session/watchers"

afterEach(() => vi.unstubAllGlobals())

it("tells everyone what is new, starting with how it is", () => {
  const watchers = createWatchers(() => "now")
  const heard: string[] = []
  const unwatch = watchers.watch((value) => heard.push(value))
  watchers.tell("next")
  unwatch()
  watchers.tell("last")
  expect(heard).toEqual(["now", "next"])
})

it("reports an error of one, and still tells the others", () => {
  const reportError = vi.fn()
  vi.stubGlobal("reportError", reportError)
  const error = new Error("broken")
  const watchers = createWatchers(() => 0)
  const heard: number[] = []
  watchers.watch((value) => {
    if (value === 1) throw error
  })
  watchers.watch((value) => heard.push(value))
  watchers.tell(1)
  expect(heard).toEqual([0, 1])
  expect(reportError.mock.calls).toEqual([[error]])
})
