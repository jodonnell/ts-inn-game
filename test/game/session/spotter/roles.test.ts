import { expect, it, vi } from "vitest"
import type { Pilot } from "@/src/game/session/spotter/pilot"
import { createRoles } from "@/src/game/session/spotter/roles"
import { NO_INPUT } from "@/src/shared/sim/input"

const source = (moveX: 1 | -1) => ({
  update: vi.fn(),
  takeInput: vi.fn(() => ({ ...NO_INPUT, moveX })),
  release: vi.fn(),
})

it("goes by who one is now, and forgets what was held as that changes", () => {
  const [walks, flies] = [source(1), source(-1)]
  const pilot: Pilot = {
    ...flies,
    ring: () => {},
    say: () => {},
    dispose: () => {},
  }
  let isFlying = false
  const roles = createRoles(walks, pilot, () => isFlying)
  expect(roles.takeInput(null).moveX).toBe(1)
  expect(flies.release).not.toHaveBeenCalled()
  isFlying = true
  expect(roles.takeInput(null).moveX).toBe(-1)
  roles.takeInput(null)
  expect(flies.release).toHaveBeenCalledTimes(1)
})

it("keeps what is held already as somebody begins as the pilot", () => {
  const [walks, flies] = [source(1), source(-1)]
  const pilot: Pilot = {
    ...flies,
    ring: () => {},
    say: () => {},
    dispose: () => {},
  }
  createRoles(walks, pilot, () => true).takeInput(null)
  expect(flies.release).not.toHaveBeenCalled()
})
