import { expect, it, vi } from "vitest"
import { createThrowing } from "@/src/game/session/spotter/throwing"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"

const begin = (input: PlayerInput = NO_INPUT) => {
  const page = new EventTarget()
  const walks = {
    ...{ update: vi.fn(), release: vi.fn(), takeInput: () => input },
  }
  const press = (code: string, repeat = false) =>
    page.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat }))
  return { throwing: createThrowing(walks, page), press }
}

it("throws once for each press of G", () => {
  const { throwing, press } = begin()
  expect(throwing.takeInput(null).choice).toBeNull()
  press("KeyG")
  press("KeyG", true)
  expect(throwing.takeInput(null).choice).toBe("smoke")
  expect(throwing.takeInput(null).choice).toBeNull()
})

it("waits for what is answered in the same step, and forgets it on release", () => {
  const { throwing, press } = begin({ ...NO_INPUT, choice: "take 0" })
  press("KeyG")
  expect(throwing.takeInput(null).choice).toBe("take 0")
  const other = begin()
  other.press("KeyG")
  other.throwing.release()
  expect(other.throwing.takeInput(null).choice).toBeNull()
})
