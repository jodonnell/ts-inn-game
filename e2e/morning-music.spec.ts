import LENGTHS from "@/assets/music/morning.json" with { type: "json" }
import { CONFIG } from "@/src/sim/config"
import { leavingOf } from "@/src/sim/morningAfter"
import { innWorld } from "@/src/sim/rooms"
import { expect, type Page } from "@playwright/test"
import { SERVED } from "../test/ending"
import { at, DAY, fridayNight } from "../test/sim/saturday"
import { test } from "./helpers/fastGame"
import { BEHIND_DESK, startAt } from "./helpers/newGame"

declare global {
  interface Window {
    /** Every sound that was started: when its file begins, by the clock of all sound, */
    begun?: { from: number; seconds: number }[]
  }
}

/** How long assets/sfx/slam.wav is, */
const SLAM_SECONDS = 0.95
/** and how many seconds of the music are left as the game starts. */
const LEFT = 6

/** Has the page write down each sound that starts. */
const writeDown = (page: Page) =>
  page.addInitScript(() => {
    const begun: NonNullable<Window["begun"]> = (window.begun = [])
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0) {
      const from = Math.max(when, this.context.currentTime) - offset
      begun.push({ from, seconds: this.buffer?.duration ?? 0 })
      return start.call(this, when, offset)
    }
  })

test.describe("the music of the morning after", () => {
  // Its music goes by the time.
  test.use({ isFast: false })

  test("ends as the front door slams behind the children", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await writeDown(page)
    const morning = at(
      {
        ...fridayNight(innWorld, { players: ["p1"] }),
        visit: { served: SERVED.visit.served },
      },
      DAY + CONFIG.bedtime.wakeAt,
    )
    const { left } = leavingOf(innWorld, { ...morning, players: [] }, CONFIG)!
    const { players: _, ...inn } = morning
    void _
    await startAt(page, BEHIND_DESK, {
      ...inn,
      step: morning.step + Math.round((left - LEFT) * CONFIG.stepsPerSecond),
    })
    const soundsOf = async (isIt: (seconds: number) => boolean) =>
      (await page.evaluate(() => window.begun!)).filter(({ seconds }) =>
        isIt(seconds),
      )
    // The door is the only thing that is heard for just as long.
    const slams = () =>
      soundsOf((seconds) => Math.abs(seconds - SLAM_SECONDS) < 0.01)
    await expect.poll(async () => (await slams()).length).toBe(1)
    const [slam] = await slams()
    const [last] = (
      await soundsOf((seconds) => Math.abs(seconds - LENGTHS.awake) < 0.1)
    ).slice(-1)
    expect(Math.abs(last.from + LENGTHS.awake - slam.from)).toBeLessThan(0.25)
  })
})
