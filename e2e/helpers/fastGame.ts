import { CONFIG } from "@/src/sim/config"
import { test as base, type BrowserContext, type Page } from "@playwright/test"

declare global {
  interface Window {
    /** Whether the fast clock of games in this page stands still. */
    isClockHeld?: boolean
  }
}

/** More, and who walks in a test could go past a spot between two looks. */
const STEPS_PER_FRAME = 2
/** Far fewer steps than after which a window takes the other for out of touch. */
const QUIET_FRAMES = 5

/**
 * Has games in these pages run by the frames they draw, and not by the time: six
 * times as fast as for players. On a busy computer frames come later, and the
 * game with them, so whoever steers in a test never misses more of it.
 *
 * Only what the game reads as the time goes faster, and no timers do.
 *
 * Two windows let go of what a player holds after a second of the game without
 * word from the other. Here that is over in a few frames, and a busy computer
 * can hold a window up for longer. So each tells the other of its frames, and
 * its time stands still while the other draws none.
 */
export const runFast = (context: BrowserContext) =>
  context.addInitScript(
    ({ ms, quietFrames }) => {
      const nextFrame = window.requestAnimationFrame.bind(window)
      let now = performance.now()
      const beats = new BroadcastChannel("e2e/frames")
      /** How many frames ago the other window drew one, if there is another. */
      let quiet: number | null = null
      beats.onmessage = ({ data }) => {
        quiet = data === "frame" ? 0 : null
      }
      addEventListener("pagehide", () => beats.postMessage("gone"))
      const onFrame = () => {
        beats.postMessage("frame")
        if (quiet !== null) quiet += 1
        const isWaiting = quiet !== null && quiet > quietFrames
        if (!isWaiting && !window.isClockHeld) now += ms
        nextFrame(onFrame)
      }
      nextFrame(onFrame)
      performance.now = () => now
    },
    {
      ms: (STEPS_PER_FRAME * 1000) / CONFIG.stepsPerSecond,
      quietFrames: QUIET_FRAMES,
    },
  )

/**
 * Has fast games in these pages stand still, or go on. A picture can take
 * seconds on a busy computer, and a fast game goes a long way in that time.
 */
export const holdClock = async (pages: readonly Page[], isHeld: boolean) => {
  for (const page of pages) {
    await page.evaluate((isHeld) => {
      window.isClockHeld = isHeld
    }, isHeld)
  }
}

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
