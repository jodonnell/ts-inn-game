import { goOut } from "@/src/game/sim/leaving"
import { afternoonInTown } from "@/src/game/sim/begin"
import { STEMS } from "@/src/outside/town/ui/stakes"
import { innWorld } from "@/src/sim/rooms"
import { expect } from "@playwright/test"
import { unhunted } from "../../test/outside/town/sim/field"
import { test } from "../helpers/drawing"

type Loop = Readonly<{
  when: number
  from: number
  /** How far its end is off its start, as a share of how loud that is. */
  seam: number
}>
declare global {
  interface Window {
    /** The loops of the music that were started. */
    loops?: Loop[]
  }
}

test("the music outside begins with all of its stems in step, and none has a seam", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const loops: Loop[] = (window.loops = [])
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (when = 0, from = 0) {
      const { buffer, loop, loopStart, loopEnd } = this
      // The sounds that go round have no places for it.
      if (buffer && loop && loopStart > 0) {
        const all = buffer.getChannelData(0)
        const [first, last] = [loopStart, loopEnd].map((each) =>
          Math.round(each * buffer.sampleRate),
        )
        // Some are silent there, which is no seam.
        let [off, loud] = [0, 0]
        for (let i = 0; i < 2000; i += 1) {
          off += (all[first + i] - all[last + i]) ** 2
          loud += all[first + i] ** 2
        }
        loops.push({ when, from, seam: Math.sqrt(off / (loud + 0.01)) })
      }
      return start.call(this, when, from)
    }
  })
  const inn = afternoonInTown(innWorld, { seed: 5, players: ["p1"] })
  const out = goOut(inn, inn.town!)
  const before = unhunted(out.town!.night!)
  // Which piece is the first goes by it: the live key has no stems.
  const night = { ...before, seed: 0 }
  await page.addInitScript(
    (state) => {
      window.__newGameTestTown = () => state
    },
    { ...out, yard: { ...out.yard!, foes: {} }, town: { ...out.town!, night } },
  )
  await page.goto("/?new&e2e=1&event=town")
  await page.getByRole("button", { name: "Play alone" }).click()
  const loops = () => page.evaluate(() => window.loops!)
  await expect
    .poll(async () => (await loops()).length, { timeout: 60_000 })
    .toBeGreaterThanOrEqual(STEMS.length)
  const all = (await loops()).slice(0, STEMS.length)
  expect(new Set(all.map(({ when }) => when)).size).toBe(1)
  expect(new Set(all.map(({ from }) => from)).size).toBe(1)
  for (const { seam } of all) expect(seam).toBeLessThan(0.15)
})
