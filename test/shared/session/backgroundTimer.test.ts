import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createBackgroundTimer } from "@/src/shared/session/backgroundTimer"

const pageTimeout = vi.fn()
const pageSetTimeout = globalThis.setTimeout

/** Runs a worker's code in this thread, once it has loaded. */
class FakeWorker {
  static all: FakeWorker[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  terminate = vi.fn()
  private readonly inside: Promise<{
    onmessage?: (event: { data: unknown }) => void
  }>

  constructor(url: string) {
    FakeWorker.all.push(this)
    const answer = (data: unknown) => this.onmessage?.({ data })
    this.inside = blobs
      .get(url)!
      .text()
      .then((code) => {
        const self = {}
        new Function("self", "postMessage", "setTimeout", code)(
          ...[self, answer, pageSetTimeout],
        )
        return self
      })
  }
  postMessage(data: unknown) {
    void this.inside.then(({ onmessage }) => onmessage?.({ data }))
  }
}

let blobs: Map<string, Blob>
beforeEach(() => {
  blobs = new Map()
  FakeWorker.all = []
  vi.stubGlobal("Worker", FakeWorker)
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    blobs.set("blob:timer", blob as Blob)
    return "blob:timer"
  })
  vi.stubGlobal("setTimeout", (callback: () => void, ms: number) => {
    pageTimeout(ms)
    return pageSetTimeout(callback, ms)
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const after = (ms: number) =>
  new Promise((resolve) => pageSetTimeout(resolve, ms))

it("calls back from a worker, as browsers hold back a hidden page's timers", async () => {
  const schedule = createBackgroundTimer()
  const called: number[] = []
  schedule(() => called.push(30), 30)
  schedule(() => called.push(5), 5)
  schedule(() => called.push(10), 10)()
  await after(60)
  expect(called).toEqual([5, 30])
  expect(FakeWorker.all).toHaveLength(1)
  expect(pageTimeout).not.toHaveBeenCalled()
})

describe("goes by the page's own timers", () => {
  it("where there are no workers", async () => {
    vi.stubGlobal("Worker", undefined)
    const schedule = createBackgroundTimer()
    const callback = vi.fn()
    schedule(callback, 5)
    schedule(callback, 5)()
    await after(20)
    expect(callback).toHaveBeenCalledOnce()
  })

  it("if the page may not start one", async () => {
    vi.stubGlobal(
      "Worker",
      vi.fn(function () {
        throw new Error("The page's rules forbid it")
      }),
    )
    const callback = vi.fn()
    createBackgroundTimer()(callback, 5)
    await after(20)
    expect(callback).toHaveBeenCalledOnce()
  })

  it("once the worker has failed, with nothing lost", async () => {
    const schedule = createBackgroundTimer()
    const callback = vi.fn()
    schedule(callback, 60_000)
    schedule(callback, 60_000)()
    FakeWorker.all[0].onerror!()
    await after(5)
    expect(callback).toHaveBeenCalledOnce()
    schedule(callback, 5)
    await after(20)
    expect(callback).toHaveBeenCalledTimes(2)
    expect(FakeWorker.all[0].terminate).toHaveBeenCalledOnce()
  })
})
