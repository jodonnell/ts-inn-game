// @vitest-environment jsdom
import { expect, it } from "vitest"
import { createCurtain } from "@/src/outside/town/render/curtain"

it("says that it rains until the town is there, and nothing of an inn", () => {
  const container = document.createElement("div")
  createCurtain(container, "en").drop()
  expect(container.textContent).toBe("It's still raining.")
})
