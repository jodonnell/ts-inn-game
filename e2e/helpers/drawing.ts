import {
  test as base,
  type BrowserContext,
  type Page,
  type TestInfo,
} from "@playwright/test"

declare global {
  interface Window {
    /** Whether nothing in 3D is drawn in this page. */
    isUndrawn?: boolean
  }
}

const TAG = "@draws"

/**
 * For a test that looks at the picture: its pixels, light or shaders, or what is drawn in
 * it. `test("...", DRAWS, async ...)`. All others go without: without a graphics card,
 * drawing takes most of the time. With E2E_DRAW=1 all are drawn, to look on.
 */
export const DRAWS = { tag: TAG }

/**
 * Has nothing drawn in 3D in these pages, unless the test says that it looks. All else of
 * the game goes on as ever: only the calls that would draw do nothing.
 */
export const drawOnlyFor = async (
  { tags }: TestInfo,
  context: BrowserContext,
) => {
  if (tags.includes(TAG) || process.env.E2E_DRAW) return
  await context.addInitScript(() => {
    window.isUndrawn = true
    const { prototype } = WebGL2RenderingContext
    prototype.drawArrays = () => {}
    prototype.drawArraysInstanced = () => {}
    prototype.drawElements = () => {}
    prototype.drawElementsInstanced = () => {}
  })
}

/** Fails in a test that looks at a picture which isn't drawn, as it would prove nothing. */
export const mustBeDrawn = async (page: Page) => {
  if (await page.evaluate(() => window.isUndrawn))
    throw new Error(`Nothing is drawn: a test that looks has to be ${TAG}`)
}

/** Every test starts from this one. */
export const test = base.extend<{ drawing: void }>({
  drawing: [
    async ({ context }, use, testInfo) => {
      await drawOnlyFor(testInfo, context)
      await use()
    },
    { auto: true },
  ],
})
