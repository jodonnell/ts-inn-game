import { expect, it, vi } from "vitest"
import { createGate } from "@/src/shared/session/gate"
import { NO_INPUT } from "@/src/shared/sim/input"
import { told } from "./told"

const walk = { ...NO_INPUT, moveX: 1 } as const

it("lets nothing of the player into the game while it is shut", () => {
  const source = {
    ...{ update: vi.fn(), release: vi.fn(), takeInput: vi.fn(() => walk) },
  }
  const gate = createGate(source)
  gate.game.update()
  expect(gate.game.takeInput(told("needsRoom"))).toBe(walk)
  expect(source.takeInput).toHaveBeenLastCalledWith(told("needsRoom"))

  gate.shut(true)
  // What was down then counts for neither side.
  expect(source.release).toHaveBeenCalledTimes(1)
  gate.game.update()
  gate.game.release()
  expect(gate.game.takeInput(told("needsRoom"))).toEqual(NO_INPUT)
  // The menu reads the same keys, and none of them is taken from it.
  expect(source.update).toHaveBeenCalledOnce()
  expect(source.takeInput).toHaveBeenCalledOnce()
  expect(source.release).toHaveBeenCalledTimes(1)

  gate.shut(false)
  gate.shut(false)
  expect(source.release).toHaveBeenCalledTimes(2)
  expect(gate.game.takeInput(null)).toBe(walk)
  gate.game.release()
  expect(source.release).toHaveBeenCalledTimes(3)
})

it("fast-forwards only while it is open", () => {
  const gate = createGate({
    ...{ update: vi.fn(), release: vi.fn(), takeInput: () => NO_INPUT },
    isFastForward: () => true,
  })
  expect(gate.game.isFastForward?.()).toBe(true)
  gate.shut(true)
  expect(gate.game.isFastForward?.()).toBe(false)
})
