import { atInn } from "@/src/game/sim/people"
import { cellsIn, packOf } from "@/src/outside/town/sim/packing"
import { expect, type BrowserContext, type Page } from "@playwright/test"
import { stepsIn, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { afternoonInTown } from "@/src/game/sim/begin"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { DAY } from "@/src/outside/town/sim/hours"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { goOut } from "@/src/game/sim/leaving"
import { townOn } from "@/src/outside/town/sim/map/town"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { TILE } from "@/src/outside/town/sim/place"
import { unhunted } from "../../test/outside/town/sim/field"
import { test } from "../helpers/drawing"
import { letRun, runFast } from "../helpers/fastGame"
import { getPicture, startNewGame } from "../helpers/newGame"
import { countPrograms } from "../helpers/programs"

const ROUNDS = { cartridges: 0, shells: 6, nails: 0 }
/** Out in the town with a shotgun and a bandage, hurt but standing, and with nobody about. */
const outside = (players: readonly string[]): WholeState => {
  const state = afternoonInTown(innWorld, { seed: 5, players })
  const now = minutesIntoDay(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const step = state.step + Math.round(stepsIn(DAY.evening - now, TOWN_CONFIG))
  const people = Object.fromEntries(
    players.map((id) => [id, atInn(["shotgun"], ROUNDS)]),
  )
  const out = goOut({ ...state, step }, { ...state.town!, people })
  const night = unhunted(out.town!.night!)
  const packs = Object.fromEntries(
    players.map((id) => [id, packOf(["shotgun", "bandage"])]),
  )
  const fighters = Object.fromEntries(
    Object.entries(out.yard!.fighters).map(([id, each]) => [
      id,
      { ...each, hearts: 2, gear: { ...each.gear!, hearts: 6 } },
    ]),
  )
  return {
    ...out,
    yard: { ...out.yard!, foes: {}, fighters },
    town: { ...out.town!, night: { ...night, packs } },
  }
}

const open = async (page: Page, state: WholeState, more = "") => {
  await page.addInitScript((state) => {
    window.__newGameTestTown = () => state
  }, state)
  await page.goto(`/?new&e2e=1&event=town${more}`)
  if (!more) await page.getByRole("button", { name: "Play alone" }).click()
  await page.waitForFunction(() => window.__newGameTestApi)
}
/** The town takes long to build where several pages do it at once, and that isn't asked here. */
const isOutside = (page: Page) =>
  expect(page.getByRole("img", { name: /hearts/ }).first()).toBeVisible({
    timeout: 60_000,
  })
const own = (page: Page, i = 0) =>
  page.evaluate(
    (i) => Object.values(window.__newGameTestApi!.getState().yard!.fighters)[i],
    i,
  )
const loaded = async (page: Page, i = 0) =>
  (await own(page, i)).found!.kit.arms[0].loaded
const hands = (page: Page) => page.locator(".raid-hotbar")

test("one changes weapons, shoots and uses a bandage by the keys, and none of it is saved", async ({
  page,
}) => {
  const kept = () => page.evaluate(() => JSON.stringify(localStorage))
  await open(page, outside(["p1"]))
  await isOutside(page)
  const before = await kept()
  await page.keyboard.press("f")
  await expect.poll(async () => (await own(page)).hearts).toBeGreaterThan(2)
  await page.keyboard.press("3")
  await expect(
    hands(page).locator("[aria-current]").getByAltText("Shotgun"),
  ).toBeVisible()
  const full = await loaded(page)
  await page.mouse.move(700, 200)
  await page.mouse.down()
  await expect.poll(() => loaded(page)).toBeLessThan(full)
  await page.mouse.up()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeVisible()
  expect(await kept()).toBe(before)
})

test("one drags what is found into the backpack, turned, and shoots nobody by that", async ({
  page,
}) => {
  const state = outside(["p1"])
  const { spots } = mapOf(state.yard!.map)
  const [spot] = spots
  const night = state.town!.night!
  await open(page, {
    ...state,
    town: {
      ...state.town!,
      night: {
        ...night,
        lies: { ...night.lies, [spot.id]: ["wood", "tins"] },
        uncovered: { [spot.id]: { shown: 2, took: 0 } },
        searches: { p1: { spot: spot.id, since: state.step } },
      },
    },
  })
  const { fired } = await own(page)
  const cells = (side: string) => page.locator(`[data-side=${side}]`)
  const wood = (side: string) =>
    cells(side).getByRole("button", { name: /^Wood/ })
  const packed = () =>
    page.evaluate(() =>
      window
        .__newGameTestApi!.getState()
        .town!.night!.packs.p1.find(({ what }) => what === "wood"),
    )
  /** The middle of a cell of the backpack. */
  const cell = async (x: number, y: number) => {
    const box = (await cells("pack").boundingBox())!
    const { columns, rows } = cellsIn(night.places)
    return [
      box.x + ((x + 0.5) * box.width) / columns,
      box.y + ((y + 0.5) * box.height) / rows,
    ] as const
  }
  await wood("there").hover()
  await page.mouse.down()
  await page.mouse.move(...(await cell(3, 0)), { steps: 4 })
  await page.keyboard.press("r")
  await page.mouse.up()
  await expect.poll(packed).toMatchObject({ x: 3, y: 0, isTurned: true })
  await expect(wood("there")).toHaveCount(0)
  await wood("pack").click()
  await expect(wood("there")).toBeVisible()
  await page.keyboard.press("q")
  await expect(cells("pack")).toHaveCount(0)
  await page.keyboard.press("Tab")
  await expect(cells("pack")).toBeVisible()
  await expect(cells("there")).toHaveCount(0)
  await page.keyboard.press("Tab")
  await expect(cells("pack")).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
    "BODY",
  )
  expect((await own(page)).fired).toBe(fired)
})

test("a gamepad does all of it too", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      axes: [0, 0, 1, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      ...{ connected: true, mapping: "standard", id: "pad", index: 0 },
    }
    Object.assign(window, { pad })
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null]
  })
  const press = (button: number, isDown: boolean) =>
    page.evaluate(
      ([button, isDown]) => {
        const { pad } = window as unknown as {
          pad: { buttons: { pressed: boolean; value: number }[] }
        }
        pad.buttons[button as number] = {
          ...{ pressed: Boolean(isDown), value: isDown ? 1 : 0 },
        }
        // The game looks at it once a frame, and has to see it let go before the next press.
        return new Promise<void>((seen) =>
          requestAnimationFrame(() => requestAnimationFrame(() => seen())),
        )
      },
      [button, isDown] as const,
    )
  const [RB, RT] = [5, 7]
  await open(page, outside(["p1"]))
  await isOutside(page)
  await expect(hands(page).getByText("←", { exact: true })).toBeVisible()
  // Past the knife
  for (const what of ["knife", "shotgun"]) {
    await press(RB, true)
    await expect.poll(async () => (await own(page)).found!.hand).toBe(what)
    await press(RB, false)
  }
  const full = await loaded(page)
  await press(RT, true)
  await expect.poll(() => loaded(page)).toBeLessThan(full)
})

const openSeat = async (context: BrowserContext, seat: number) => {
  const page = await context.newPage()
  await open(page, outside(["p1", "p2"]), `&seat=${seat}`)
  return page
}

test("what the one who joined has in hand and shoots is there for both", async ({
  context,
}) => {
  const [one, two] = await Promise.all([
    openSeat(context, 1),
    openSeat(context, 2),
  ])
  for (const page of [one, two]) await isOutside(page)
  const full = await loaded(two, 1)
  await two.keyboard.press("3")
  await two.mouse.move(700, 200)
  await two.mouse.down()
  for (const page of [two, one])
    await expect.poll(() => loaded(page, 1)).toBeLessThan(full)
  expect(await loaded(one, 0)).toBe(full)
})

test("what isn't in sight is darker by day too, but no longer blue as by the moon @draws", async ({
  page,
}) => {
  // Small, as pictures are looked at whole.
  const [width, height] = [640, 400]
  await page.setViewportSize({ width, height })
  await runFast(page.context())
  // From the start, or the trip can be over on a busy computer before the town is empty.
  await page.addInitScript(() => {
    window.isClockHeld = true
  })
  // In rain it is darker still.
  await startNewGame(page, "&event=night&hour=12&quiet&weather=dry")
  await isOutside(page)
  // On open ground before the pumps, with nobody about
  const {
    x,
    y,
    width: wide,
    depth,
  } = townOn(0).plan.houses.find(({ id }) => id === "canopy")!
  await page.evaluate(
    (at) => {
      const { yard, town } = window.__newGameTestApi!.getState()
      Object.assign(yard!, { foes: {} })
      // Nor does anybody come, who would end the trip while it is looked at.
      Object.assign(town!.night!, { hunters: undefined })
      Object.assign(Object.values(yard!.fighters)[0], at)
    },
    {
      x: Math.round((x + wide / 2) * TILE),
      y: Math.round((y + depth + 3) * TILE),
    },
  )
  /** How much red and blue there is beside the player, on their right. */
  const beside = async () => {
    const pixels = await getPicture(page)
    const colors = { red: 0, blue: 0 }
    for (let y = height * 0.4; y < height * 0.6; y += 1)
      for (let x = width * 0.7; x < width * 0.85; x += 1) {
        const pixel = pixels[y * width + x]
        colors.red += pixel & 255
        colors.blue += (pixel >> 16) & 255
      }
    return colors
  }
  /**
   * The same as they look there or away, so many frames later: the picture has come up from
   * black by then. It stands still as it is looked at, which takes a busy computer seconds.
   */
  const besideAt = async (x: number) => {
    await page.mouse.move(x, height / 2)
    await letRun([page], 90)
    return beside()
  }
  const seen = await besideAt(width * 0.9)
  const unseen = await besideAt(width * 0.1)
  expect(unseen.red).toBeLessThan(0.8 * seen.red)
  expect(unseen.blue / unseen.red).toBeLessThan(1.3 * (seen.blue / seen.red))
  expect((await own(page)).hearts).toBeGreaterThan(0)
})

test("walking about with a cone of sight makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  // With both kinds of those who are about, as they are drawn too.
  const { step, ...state } = outside(["p1"])
  const evening = afternoonInTown(innWorld, { seed: 5, players: ["p1"] })
  const { yard } = goOut(evening, evening.town!)
  const [one, two] = Object.values(yard!.foes)
  const foes = {
    one: hunterOf("clay", one, one.way, step),
    two: hunterOf("glazed", two, two.way, step),
  }
  await open(page, { ...state, step, yard: { ...state.yard!, foes } })
  await isOutside(page)
  const first = await programs()
  expect(first).toBeGreaterThan(0)
  await page.keyboard.press("2")
  for (const { at } of townOn(0).plan.places.slice(0, 5)) {
    await page.evaluate(
      ([x, y]) => {
        const { yard } = window.__newGameTestApi!.getState()
        Object.assign(Object.values(yard!.fighters)[0], { x, y })
      },
      [Math.round(at.x * TILE), Math.round(at.y * TILE)],
    )
    await page.waitForTimeout(400)
  }
  await page.mouse.click(700, 200)
  await page.waitForTimeout(400)
  expect(await programs()).toBe(first)
})
