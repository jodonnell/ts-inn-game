import { recordAt, RECORDS } from "@/src/session/records"
import { innWorld } from "@/src/sim/rooms"
import { expect } from "@playwright/test"
import { at, DAY, fridayNight, HOUR } from "../test/sim/saturday"
import { test } from "./helpers/fastGame"
import { BEHIND_DESK, startAt } from "./helpers/newGame"

declare global {
  interface Window {
    /** The sounds that were started: how long each is, and from where in it. */
    played?: { seconds: number; from: number }[]
  }
}

test.describe("the music of later days", () => {
  // Its music goes by the time.
  test.use({ isFast: false })

  test("goes on in the middle of a piece in a game that is loaded then", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 })
    await page.addInitScript(() => {
      const played: NonNullable<Window["played"]> = (window.played = [])
      const { start } = AudioBufferSourceNode.prototype
      AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0) {
        played.push({ seconds: this.buffer?.duration ?? 0, from: offset })
        return start.call(this, when, offset)
      }
    })
    const afternoon = at(
      fridayNight(innWorld, { players: ["p1"] }),
      2 * DAY + 14 * HOUR,
    )
    const { name, since } = recordAt({ ...afternoon, players: [] })!
    const { players: _, ...inn } = afternoon
    void _
    await startAt(page, BEHIND_DESK, inn)
    const pieces = async () =>
      (await page.evaluate(() => window.played!)).filter(
        ({ seconds }) => Math.abs(seconds - RECORDS[name]) < 0.2,
      )
    // On a slow computer it is put right again as the game is held up.
    await expect.poll(async () => (await pieces()).length).toBeGreaterThan(0)
    const [{ from }] = await pieces()
    expect(from).toBeGreaterThanOrEqual(since)
    expect(from).toBeLessThan(RECORDS[name])
  })
})
