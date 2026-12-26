import type { Page } from "@playwright/test"
import { mustBeDrawn } from "./drawing"

/**
 * Counts the shader programs that a page makes from now on, which each hold the picture up.
 * It has to be asked before the page is opened, and returns what tells how many there are.
 */
export const countPrograms = async (page: Page) => {
  await page.addInitScript(() => {
    const counted = window as unknown as { programs: number }
    counted.programs = 0
    const context = WebGL2RenderingContext.prototype
    const create = context.createProgram
    context.createProgram = function () {
      counted.programs += 1
      return create.call(this)
    }
  })
  return async () => {
    await mustBeDrawn(page)
    return page.evaluate(
      () => (window as unknown as { programs: number }).programs,
    )
  }
}
