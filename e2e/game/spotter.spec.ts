import { lineOf } from "@/src/game/ui/refuge/words"
import { expect, type Page } from "@playwright/test"
import { inTown } from "@/src/game/sim/refuge/places"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { boardAt, codeOf } from "@/src/game/sim/spotter/lock"
import { GADGETS, gadgetAt } from "@/src/game/sim/spotter/places"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { goOutThere } from "@/src/game/sim/spotter/trip"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { test } from "../helpers/drawing"

/* The game in which one walks and the other watches, in two windows. */

const begin = () => beginSpotter({ seed: 7, players: ["p1", "p2"] })
/** One of them right there in the diner, of which this is in tiles of the plan. */
const beside = (
  state: SpotterState,
  spot: Point,
  who: "p1" | "p2" = "p1",
): SpotterState => {
  const { yard } = state
  const own = { ...yard.fighters[who], ...inTown(yard.map, spot) }
  const fighters = { ...yard.fighters, [who]: own }
  return { ...state, yard: { ...yard, fighters } }
}
const HOME = GADGETS.findIndex(({ id }) => id === "diner")
const open = async (page: Page, seat: 1 | 2) =>
  page.goto(`/?event=spotter&e2e=1&seat=${seat}`)
const state = (page: Page) =>
  page.evaluate(() => window.__spotterTestApi!.getState())

const openBoth = async (page: Page, first = goOutThere(begin(), "p1")) => {
  await page.addInitScript((state) => {
    window.__spotterTestBegin = () => state
  }, first)
  const watcher = await page.context().newPage()
  await open(page, 1)
  await expect(page.getByText("Your friend isn't here yet")).toBeVisible()
  await open(watcher, 2)
  for (const each of [page, watcher])
    await each.waitForFunction(() => window.__spotterTestApi)
  return watcher
}

/** Flies the drone to there, by its keys, in each picture: the game runs too fast to do it from outside. */
const flyTo = (page: Page, to: Readonly<{ x: number; y: number }>) =>
  page.evaluate(
    ({ x, y }) =>
      new Promise<void>((resolve) => {
        const NEAR = 3200
        const hold = (code: string, isHeld: boolean) =>
          window.dispatchEvent(
            new KeyboardEvent(isHeld ? "keydown" : "keyup", { code }),
          )
        const step = () => {
          const { drone } = window.__spotterTestApi!.getState().hunt
          const [dx, dy] = [x - drone.x, y - drone.y]
          const isThere = Math.hypot(dx, dy) < 2 * NEAR
          // The picture is turned by an eighth: to its right is east and north.
          const [right, down] = isThere ? [0, 0] : [dx - dy, dx + dy]
          hold("KeyD", right > NEAR)
          hold("KeyA", right < -NEAR)
          hold("KeyS", down > NEAR)
          hold("KeyW", down < -NEAR)
          const isStill = drone.goes.x === 0 && drone.goes.y === 0
          if (isThere && isStill) resolve()
          else requestAnimationFrame(step)
        }
        step()
      }),
    to,
  )

test("one flies a drone up and about, also in the other's game", async ({
  page,
}) => {
  const watcher = await openBoth(page)
  await watcher.bringToFront()
  await expect(watcher.getByRole("heading", { name: "DRONE" })).toBeVisible()
  const droneIn = async (each: Page) => (await state(each)).hunt.drone
  const before = await droneIn(page)
  await watcher.keyboard.down("Space")
  await expect
    .poll(async () => (await droneIn(page)).up)
    .toBeGreaterThan(before.up)
  await watcher.keyboard.up("Space")
  await watcher.keyboard.down("a")
  await expect.poll(async () => (await droneIn(page)).x).toBeLessThan(before.x)
  await watcher.keyboard.up("a")
})

test("both hear what somebody says, and only who talks to them answers", async ({
  page,
}) => {
  const watcher = await openBoth(page, beside(begin(), REFUGE.sickbed))
  await page.bringToFront()
  await page.keyboard.press("e")
  await expect(page.getByRole("button", { name: "Later" })).toBeVisible()
  const { wants } = begin().refuge.wishes!.son
  const said = lineOf(`son.wants.${wants}`)
  await expect(watcher.getByText(said)).toBeVisible()
  await expect(watcher.getByRole("button", { name: "Later" })).toHaveCount(0)
})

for (const who of ["p1", "p2"] as const)
  test(`${who} goes out by the door, and the other one flies`, async ({
    page,
  }) => {
    const guest = await openBoth(page, beside(begin(), REFUGE.door, who))
    const [goes, stays] = who === "p1" ? [page, guest] : [guest, page]
    await goes.bringToFront()
    await goes.keyboard.press("e")
    await goes.getByRole("button", { name: "Go out" }).click()
    await expect(stays.getByText("Nora: medicine for Toby")).toBeVisible()
    await expect(stays.getByRole("img", { name: "3 of 5 hearts" })).toHaveCount(
      4,
    )
    await expect(stays.getByText("THEIR AIR")).toBeVisible()
    await expect(goes.getByText("Nora: medicine for Toby")).toHaveCount(0)
    const before = (await state(stays)).yard.fighters[who]
    await goes.keyboard.down("s")
    await expect
      .poll(async () => (await state(stays)).yard.fighters[who].y)
      .toBeGreaterThan(before.y)
    await goes.keyboard.up("s")
  })

test("both walk about in the diner", async ({ page }) => {
  const guest = await openBoth(page, begin())
  await guest.bringToFront()
  await expect(guest.getByText("Your friend", { exact: true })).toBeVisible()
  const before = (await state(page)).yard.fighters.p2
  await guest.keyboard.down("d")
  await expect
    .poll(async () => (await state(page)).yard.fighters.p2.x)
    .toBeGreaterThan(before.x)
  await guest.keyboard.up("d")
})

test("a line that is dead for a moment takes nothing from the screen", async ({
  page,
}) => {
  await page.context().addInitScript(() => {
    // What comes from the other window waits for as long as the line is dead.
    const { set } = Object.getOwnPropertyDescriptor(
      BroadcastChannel.prototype,
      "onmessage",
    )!
    let isDead = false
    const late: (() => void)[] = []
    Object.defineProperty(BroadcastChannel.prototype, "onmessage", {
      set(this: BroadcastChannel, take: (event: MessageEvent) => void) {
        set!.call(this, (event: MessageEvent) => {
          if (isDead) late.push(() => take(event))
          else take(event)
        })
      },
    })
    window.addEventListener("line", () => {
      isDead = !isDead
      if (!isDead) late.splice(0).forEach((each) => each())
    })
  })
  const watcher = await openBoth(page)
  const turnLine = () =>
    watcher.evaluate(() => window.dispatchEvent(new Event("line")))
  const before = await watcher.locator("canvas").first().elementHandle()
  await turnLine()
  const { step } = await state(watcher)
  await watcher.waitForTimeout(2000)
  await turnLine()
  await expect
    .poll(async () => (await state(watcher)).step)
    .toBeGreaterThan(step)
  expect(await before!.evaluate((canvas) => canvas.isConnected)).toBe(true)
})

test("who watches sees the walker go", async ({ page }) => {
  const watcher = await openBoth(page)
  const before = (await state(watcher)).yard.fighters.p1
  await page.bringToFront()
  await page.keyboard.down("s")
  await expect
    .poll(async () => (await state(watcher)).yard.fighters.p1.y)
    .toBeGreaterThan(before.y)
  await page.keyboard.up("s")
})

test("who watches rings the phone at home from over it", async ({ page }) => {
  const watcher = await openBoth(page)
  await watcher.bringToFront()
  await flyTo(watcher, gadgetAt((await state(page)).yard.map, HOME))
  await watcher.getByRole("button", { name: "Ring the phone booth" }).click()
  await expect
    .poll(async () => (await state(page)).hunt.rang)
    .toHaveProperty("diner")
  await expect(watcher.getByRole("button", { name: /Again in/ })).toBeDisabled()
})

test("who watches searches something, and only they are told", async ({
  page,
}) => {
  const watcher = await openBoth(page)
  await watcher.bringToFront()
  const { spots } = mapOf((await state(page)).yard.map)
  const van = spots.find(({ id }) => id.startsWith("van"))!
  await flyTo(watcher, middleOf(van))
  await expect(watcher.getByRole("button", { name: "Search it" })).toBeVisible()
  await watcher.keyboard.press("e")
  await expect(watcher.locator(".thing[data-known]")).toHaveCount(1)
  expect((await state(page)).town!.night!.uncovered).toEqual({})
  await expect(page.locator(".thing")).toHaveCount(0)
})

test("who walks finds the clues, and who watches opens the door", async ({
  page,
}) => {
  const first = goOutThere(begin(), "p1")
  const { p1 } = first.yard.fighters
  const lock = first.hunt.lock!
  const fighters = { p1: { ...p1, ...boardAt(first, 0) } }
  const watcher = await openBoth(page, {
    ...first,
    yard: { ...first.yard, fighters },
  })
  await expect
    .poll(async () => (await state(watcher)).hunt.lock!.boards[0].isRead)
    .toBe(true)
  await expect(page.getByRole("region", { name: /lock/ })).toHaveCount(0)
  await expect(watcher.getByRole("list", { name: /read/ })).toHaveCount(0)
  await watcher.keyboard.type(codeOf(lock))
  await expect(watcher.getByText("THE DOOR IS OPEN")).toBeVisible()
  await expect(page.getByText("The diner is open.")).toBeVisible()
})

test("one makes a tin of smoke at the workbench", async ({ page }) => {
  const watcher = await openBoth(page, beside(begin(), REFUGE.bench))
  await page.bringToFront()
  await page.keyboard.press("e")
  const smoke = page.getByRole("listitem", { name: "Smoke tin" })
  await smoke.getByRole("button", { name: "Make it" }).click()
  await expect(smoke).toContainText("You have: 1")
  await expect
    .poll(async () => (await state(watcher)).refuge.made.smokes)
    .toBe(1)
  await page.keyboard.press("Escape")
  await expect(smoke).toHaveCount(0)
})

test("one throws a tin of smoke out there", async ({ page }) => {
  const first = begin()
  const { refuge } = first
  const made = { ...refuge.made, smokes: 1 }
  const out = goOutThere({ ...first, refuge: { ...refuge, made } }, "p1")
  const watcher = await openBoth(page, out)
  await page.bringToFront()
  await expect(page.getByText("Smoke ×1")).toBeVisible()
  await expect(watcher.getByText("TOWN HOLDS STILL")).toBeVisible()
  await expect(page.getByText("TOWN HOLDS STILL")).toHaveCount(0)
  await page.keyboard.press("g")
  await expect(page.getByText("Smoke ×1")).toHaveCount(0)
  await expect
    .poll(async () => (await state(watcher)).refuge.made.smokes)
    .toBe(0)
})

test("a click on the notes leaves the keys to the drone", async ({ page }) => {
  const watcher = await openBoth(page)
  await watcher.bringToFront()
  const notes = watcher.getByRole("region", { name: "Your notes" })
  await notes
    .getByRole("button", { name: /^Note / })
    .first()
    .click()
  const noted = notes.getByRole("button", { name: /^Clear / })
  await expect(noted).toHaveCount(1)
  const before = (await state(watcher)).hunt.drone.up
  await watcher.keyboard.down("Space")
  await expect
    .poll(async () => (await state(watcher)).hunt.drone.up)
    .toBeGreaterThan(before)
  await watcher.keyboard.up("Space")
  await expect(noted).toHaveCount(1)
})

test("both are told how it went, and begin again together", async ({
  page,
}) => {
  const first = begin()
  const over = { ...first, refuge: { ...first.refuge, phase: "over" as const } }
  const context = page.context()
  await context.addInitScript((state) => {
    if (sessionStorage.getItem("was over")) return
    sessionStorage.setItem("was over", "yes")
    window.__spotterTestBegin = () => state
  }, over)
  const guest = await context.newPage()
  await open(page, 1)
  await open(guest, 2)
  for (const each of [page, guest])
    await expect(each.getByText("All four stayed")).toBeVisible()
  await expect(guest.getByText("Your friend can start another")).toBeVisible()
  await expect(guest.getByRole("button", { name: "Play again" })).toBeHidden()
  await page.getByRole("button", { name: "Play again" }).click()
  for (const each of [page, guest])
    await expect(each.getByText("The first night")).toBeVisible()
})

test("one leaves a talk with Escape, and a menu over it answers nothing", async ({
  page,
}) => {
  await openBoth(page, beside(begin(), REFUGE.sickbed))
  await page.bringToFront()
  const line = () => page.locator(".refuge-talk .says")
  await page.keyboard.press("e")
  await expect(line()).toBeVisible()
  const said = await line().textContent()
  await page.getByRole("button", { name: "Menu" }).click()
  await page.keyboard.press("e")
  await expect(page.getByRole("dialog")).toBeHidden()
  // Time enough for an answer to come
  const { step } = await state(page)
  await page.waitForFunction(
    (then) => window.__spotterTestApi!.getState().step > then + 10,
    step,
  )
  expect(await line().textContent()).toBe(said)
  await page.keyboard.press("Escape")
  await expect(line()).toBeHidden()
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(page.getByText("Talk to Toby")).toBeVisible()
})
