import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { claimSeat } from "@/src/shared/session/claimSeat"

/** Stands in for the browser's locks, which all its windows share. */
const createFakeLocks = () => {
  const held = new Map<string, Promise<unknown>>()
  const request = async (
    name: string,
    { signal }: { signal: AbortSignal },
    callback: () => Promise<unknown>,
  ) => {
    while (held.has(name)) {
      await Promise.race([
        held.get(name),
        new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason)),
        ),
      ])
    }
    const holding = callback()
    held.set(name, holding)
    await holding
    held.delete(name)
  }
  return { request } as unknown as LockManager
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it("gives a seat to one window at a time", async () => {
  const locks = createFakeLocks()
  const first = await claimSeat(1, locks)
  expect(first).not.toBeNull()
  expect(await claimSeat(2, locks)).not.toBeNull()

  const second = claimSeat(1, locks)
  await vi.advanceTimersByTimeAsync(5000)
  expect(await second).toBeNull()

  first!()
  await vi.advanceTimersByTimeAsync(0)
  expect(await claimSeat(1, locks)).not.toBeNull()
})

it("waits a moment, as a window that reloads can hold on to it", async () => {
  const locks = createFakeLocks()
  const before = await claimSeat(1, locks)
  const after = claimSeat(1, locks)
  await vi.advanceTimersByTimeAsync(500)
  before!()
  await vi.advanceTimersByTimeAsync(0)
  expect(await after).not.toBeNull()
})

it("gives it to anyone in a browser without locks", async () => {
  expect(await claimSeat(1, undefined)).not.toBeNull()
})
