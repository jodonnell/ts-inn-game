// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { createDampTrial } from "@/src/outside/town/ui/dampTrial"

const press = (init: KeyboardEventInit = {}) =>
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG", ...init }))

let trial: ReturnType<typeof createDampTrial> | undefined
afterEach(() => {
  trial?.dispose()
  document.body.replaceChildren()
})

it("goes on to the next look with a key, and says which it is", () => {
  trial = createDampTrial("low", document.body)!
  expect(trial.now()).toBe("low")
  expect(document.body.textContent).toContain("low")
  press()
  const next = trial.now()
  expect(next).not.toBe("low")
  expect(document.body.textContent).toContain(next)
  press({ repeat: true })
  expect(trial.now()).toBe(next)
})

it("is gone when it was not asked for, or is over", () => {
  const listens = vi.spyOn(window, "addEventListener")
  expect(createDampTrial(null, document.body)).toBeNull()
  expect(listens).not.toHaveBeenCalled()
  trial = createDampTrial("low", document.body)!
  trial.dispose()
  press()
  expect(trial.now()).toBe("low")
  expect(document.body.textContent).toBe("")
})
