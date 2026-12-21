import { CONFIG } from "@/src/sim/config"
import { test as base, type BrowserContext } from "@playwright/test"

/** More, and who walks in a test could go past a spot between two looks. */
const STEPS_PER_FRAME = 2

/**
 * Has games in these pages run by the frames they draw, and not by the time: six
 * times as fast as for players. On a busy computer frames come later, and the
 * game with them, so whoever steers in a test never misses more of it.
 *
 * Only what the game reads as the time goes faster, and no timers do.
 */
export const runFast = (context: BrowserContext) =>
  context.addInitScript(
    (ms) => {
      const nextFrame = window.requestAnimationFrame.bind(window)
      let now = performance.now()
      const onFrame = () => {
        now += ms
        nextFrame(onFrame)
      }
      nextFrame(onFrame)
      performance.now = () => now
    },
    (STEPS_PER_FRAME * 1000) / CONFIG.stepsPerSecond,
  )

/** For tests that play the game, but none that stops the clock itself. */
export const test = base.extend<{ isFast: boolean; clockOfGame: void }>({
  isFast: [true, { option: true }],
  clockOfGame: [
    async ({ context, isFast }, use) => {
      if (isFast) await runFast(context)
      await use()
    },
    { auto: true },
  ],
})
