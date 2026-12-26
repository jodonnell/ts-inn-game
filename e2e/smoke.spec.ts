import { CONFIG } from "@/src/sim/config"
import { stoveIn } from "@/src/sim/fire"
import { innWorld } from "@/src/sim/rooms"
import { roomAt, type Place } from "@/src/sim/world"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  lookAt,
  momentAt,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { getState, startAt } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"
import { toSpace } from "@/src/shared/render/space"

const LOBBY = roomAt(innWorld, innWorld.desk)
const stove = stoveIn(innWorld.rooms[LOBBY])!
const BY_STOVE: Place = {
  x: stove.x + stove.width / 2,
  y: stove.y + stove.height + CONFIG.playerHalfSize + 1,
}
const { most } = CONFIG.smoke

test("smoke is seen in the lobby, but doesn't hide it, and makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const clear = momentAt(8, innWorld.desk)
  const spot = [toSpace(innWorld.desk, 0.5)]
  await showInn(page, clear, ALL_LIGHT)
  const [before] = await lookAt(page, innWorld.desk, spot)
  const made = await programs()
  const smoke = { since: clear.step, thick: most, work: 0 }
  await showInn(page, { ...clear, smoke }, ALL_LIGHT)
  const [after] = await lookAt(page, innWorld.desk, spot)
  const changed = (["r", "g", "b"] as const).map((each) =>
    Math.abs(after[each] - before[each]),
  )
  expect(Math.max(...changed)).toBeGreaterThan(5)
  expect(await programs()).toBe(made)
})

test("holding E at the stove puts the fire out, and then clears the chimney", async ({
  page,
}) => {
  await startAt(page, BY_STOVE, { smoke: { since: 0, thick: 100, work: 0 } })
  await expect(page.getByText("Put out the fire")).toBeVisible()
  await page.keyboard.down("e")
  await expect(
    page.getByRole("progressbar", { name: "Clearing the chimney" }),
  ).toBeVisible()
  await expect
    .poll(async () => (await getState(page)).smoke?.work ?? null)
    .toBeNull()
  await page.keyboard.up("e")
})
