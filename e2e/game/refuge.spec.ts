import { expect, type Page } from "@playwright/test"
import { beginRefuge } from "@/src/game/sim/refuge/begin"
import { SHOT } from "@/src/game/sim/refuge/numbers"
import type { RefugeState } from "@/src/game/sim/refuge/state"
import { goOutside, homeFrom } from "@/src/game/sim/refuge/trip"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { TILE } from "@/src/outside/town/sim/place"
import { test } from "../helpers/drawing"

/* The small game of those who hold out in the diner. */

const begin = () => beginRefuge({ seed: 7, players: ["p1"] })

/** The player is right there. */
const beside = (
  state: RefugeState,
  { x, y }: Readonly<{ x: number; y: number }>,
): RefugeState => {
  const own = { ...state.yard.fighters.p1, x: Math.round(x), y: Math.round(y) }
  return { ...state, yard: { ...state.yard, fighters: { p1: own } } }
}
const inTiles = ({ x, y }: Readonly<{ x: number; y: number }>) => ({
  ...{ x: x * TILE, y: y * TILE },
})

const open = async (page: Page, first: RefugeState) => {
  await page.addInitScript((state) => {
    window.__refugeTestBegin = () => state
  }, first)
  await page.goto("/?event=diner&e2e=1")
  await page.waitForFunction(() => window.__refugeTestApi)
}
const phase = (page: Page) =>
  page.evaluate(() => window.__refugeTestApi!.getState().refuge.phase)

test("one talks to somebody, and promises them something", async ({ page }) => {
  const first = begin()
  await open(page, beside(first, first.refuge.people.mother))
  await expect(page.getByText("Talk to Nora")).toBeVisible()
  await page.keyboard.press("e")
  await expect(page.getByText(/without medicine/)).toBeVisible()
  await page.getByRole("button", { name: "I'll find it. I promise." }).click()
  await expect(page.getByText(/I'll tell him/)).toBeVisible()
  await page.getByRole("button", { name: "Later" }).click()
  await expect(page.getByText("Talk to Nora")).toBeVisible()
})

test("one goes out by the door", async ({ page }) => {
  await open(page, beside(begin(), inTiles(REFUGE.door)))
  await page.keyboard.press("e")
  await page.getByRole("button", { name: "Go out" }).click()
  await expect.poll(() => phase(page)).toBe("out")
})

test("they run to who comes home, and ask what they got", async ({ page }) => {
  const out = goOutside(begin())
  const { night } = out.town!
  // They have been away from the door.
  const town = { ...out.town!, night: { ...night!, leaves: { p1: 0 } } }
  await open(page, { ...out, town })
  // North, which is up and to the right
  await page.keyboard.down("w")
  await page.keyboard.down("d")
  // They ask for a few seconds only, which a fast game is over with too soon to look.
  await page.waitForFunction(() => {
    const { phase } = window.__refugeTestApi!.getState().refuge
    window.isClockHeld = phase === "evening"
    return window.isClockHeld
  })
  await expect(page.getByText("Did you find it? Did you?")).toBeVisible()
})

test("the medicine goes into him by hand", async ({ page }) => {
  const home = homeFrom(goOutside(begin()), "home")
  const { bag, people } = home.refuge
  const first = {
    ...home,
    refuge: { ...home.refuge, bag: { ...bag, medicine: 1 } },
  }
  await open(page, beside(first, people.son))
  await page.keyboard.press("e")
  await page
    .getByRole("button", { name: "Medicine" })
    .dragTo(page.getByRole("list", { name: "Toby" }))
  await expect(page.getByText(/Let go in the light part/)).toBeVisible()
  // It is held only once E has been seen to be up.
  await page.waitForFunction(() => {
    const { shot } = window.__refugeTestApi!.getState().refuge
    return shot && !shot.waits
  })
  // Held and let go in the page itself, as word from here may come too late.
  await page.evaluate(
    (from) =>
      new Promise<void>((done) => {
        const press = (type: "keydown" | "keyup") => {
          const key = { code: "KeyE", key: "e", bubbles: true }
          document.body.dispatchEvent(new KeyboardEvent(type, key))
        }
        const look = () => {
          const { shot } = window.__refugeTestApi!.getState().refuge
          if (shot && shot.held < from) return void requestAnimationFrame(look)
          press("keyup")
          done()
        }
        press("keydown")
        look()
      }),
    SHOT.from + 1,
  )
  await expect(page.getByText(/That was nothing/)).toBeVisible()
  await expect(page.getByText("Toby: he's had his medicine")).toBeVisible()
})

test("one looks at what one has, and gives of it by hand", async ({ page }) => {
  const home = homeFrom(goOutside(begin()), "home")
  const { bag, people } = home.refuge
  const refuge = { ...home.refuge, bag: { ...bag, food: 2, wood: 1 } }
  const evening = { ...home, refuge }
  await open(page, beside(evening, people.cook))
  await page.keyboard.press("Tab")
  const own = page.getByRole("dialog", { name: "What you have" })
  await expect(own).toContainText("Food×2")
  await page.keyboard.press("Tab")
  await expect(own).toBeHidden()
  await page.keyboard.press("e")
  const theirs = page.getByRole("list", { name: "Opal" })
  await page.getByRole("button", { name: "Wood", exact: true }).dragTo(theirs)
  await expect(page.getByText(/no use for that/)).toBeVisible()
  await page.getByRole("button", { name: /^Food/ }).dragTo(theirs)
  await expect(theirs).toContainText("Food")
  const left = () =>
    page.evaluate(() => window.__refugeTestApi!.getState().refuge.bag)
  expect(await left()).toMatchObject({ food: 1, wood: 1 })
})

test("one lies down, and hears in the morning who didn't live", async ({
  page,
}) => {
  const home = homeFrom(goOutside(begin()), "home")
  await open(page, beside(home, inTiles(REFUGE.bed)))
  await page.keyboard.press("e")
  await page.getByRole("button", { name: /Lie down/ }).click()
  await expect(page.getByText("Toby died before it got light.")).toBeVisible()
  await page.getByRole("button", { name: /Get up/ }).click()
  await expect(page.getByText("The second night")).toBeVisible()
  await expect.poll(() => phase(page)).toBe("leaving")
})
