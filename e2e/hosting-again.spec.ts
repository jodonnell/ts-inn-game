import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { clockAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { holdClock } from "./helpers/fastGame"
import { areTogether, host, press, status, test } from "./helpers/friends"
import {
  getPlace,
  getRoom,
  getState,
  goToLobby,
  playedOnTo,
  takeKey,
  withoutPatience,
} from "./helpers/newGame"
import { busyMorning } from "../test/sim/busyMorning"

// Two pages draw at once.
test.describe.configure({ timeout: 120_000 })

const stateKept = async (page: Page): Promise<GameState> => {
  const read = readSave(
    await page.evaluate(() => localStorage.getItem("inn-game/save/together")),
  )
  if (!read.ok) throw new Error(`The game kept can't be read: ${read.problem}`)
  return read.state
}

test("the friend hosts the game again, and each is who they were", async ({
  openPage,
  openElsewhere,
}) => {
  const ana = await openPage()
  const link = await host(ana)
  const bo = await openElsewhere(link)
  await bo.getByLabel("Your name").fill("Bo")
  await press(bo, "Join")
  await expect(status(bo)).toHaveText(/^Ana is here/)
  await holdClock([ana, bo], true)
  for (const page of [bo, ana]) await press(page, "Ready")
  await areTogether(ana, bo)
  await holdClock([ana, bo], false)
  await goToLobby(bo, "p2")
  await takeKey(bo, "room-5", "p2")
  await ana.keyboard.press("Escape")
  await press(ana, "Leave the game")
  await press(ana, "Leave the game")
  await expect(status(bo)).toContainText("either of you can host it again")
  // The host may have run a few more steps that Bo never heard of, and in which a
  // guest may have walked on: after a stall she runs several at once, and sends no
  // state while the last one still waits. After a second Bo would have lost her.
  const [anas, bos] = [await stateKept(ana), await stateKept(bo)]
  expect(anas.step - bos.step).toBeGreaterThanOrEqual(0)
  expect(anas.step - bos.step).toBeLessThan(CONFIG.stepsPerSecond)
  expect(withoutPatience(playedOnTo(anas.step, bos))).toEqual(
    withoutPatience(swapPlayers(anas)),
  )

  await press(bo, "Back to the menu")
  const again = await host(bo, "Bo")
  expect(again).not.toBe(link)
  // Ana has this one, as of the same game, so nobody asks her about it, unless
  // hers is those few steps further on.
  await ana.goto(again)
  await ana.reload()
  await press(ana, "Join")
  if (anas.step > bos.step) await press(ana, "Join")
  await expect(status(ana)).toHaveText(/^Bo is here/)
  // The game stands still from the start, however long it takes to look at it.
  await holdClock([ana, bo], true)
  for (const page of [ana, bo]) await press(page, "Ready")
  await areTogether(bo, ana, "Ana")
  await expect(bo.getByText("Put back the Room 5 key")).toBeVisible()
  const now = await getState(bo)
  expect(now.step - bos.step).toBeLessThan(200)
  expect(withoutPatience(now)).toEqual(
    withoutPatience(playedOnTo(now.step, bos)),
  )
  await holdClock([ana, bo], false)

  // Ana is the one by the bed still, and can walk away from it.
  expect(await getPlace(ana, "p2")).toEqual(bos.players[1].place)
  await goToLobby(ana, "p2")
  await expect.poll(() => getRoom(bo, "p2")).toBe("lobby")
})

test.describe("a friend whose copy of the game is further on", () => {
  const players = ["p1", "p2"]
  const begun = { ...busyMorning(innWorld, { seed: 1, players }), playFrom: 0 }
  // Played up to there, as guests aren't the same at another time of day.
  const older = playedOnTo(8500, begun)
  const later = playedOnTo(12_000, older)
  const timeOf = ({ step }: GameState) => {
    const { hour, minute } = clockAt(step)
    return [hour, minute].map((n) => String(n).padStart(2, "0")).join(":")
  }
  const save = (page: Page, state: GameState) =>
    page.evaluate(
      (text) => localStorage.setItem("inn-game/save/together", text),
      writeSave(state, { game: "A".repeat(24) }),
    )

  test.beforeEach(() => expect(timeOf(older)).not.toBe(timeOf(later)))

  test("is asked, and can go back and host their own", async ({
    openPage,
    openElsewhere,
  }) => {
    const ana = await openPage()
    await save(ana, older)
    const bo = await openElsewhere(await host(ana))
    await save(bo, later)
    await press(bo, "Join")
    await expect(bo.getByRole("heading")).toHaveText(/^Join your friend/)
    await expect(bo.locator("time")).toHaveText([later, older].map(timeOf))
    await expect(bo.getByText(/is further on/)).toBeVisible()
    await press(bo, "Back")
    await press(bo, "Back")
    const goOn = bo.getByRole("button", { name: /^Continue/ })
    await expect(goOn).toContainText(timeOf(later))
    expect(await stateKept(bo)).toEqual(later)
    await goOn.click()
    await expect(status(bo)).toHaveText(/^Waiting for your friend/)
    expect(await stateKept(bo)).toEqual(later)
  })

  test("is asked, and can let the older one take its place", async ({
    openPage,
    openElsewhere,
  }) => {
    const ana = await openPage()
    await save(ana, older)
    const bo = await openElsewhere(await host(ana))
    await save(bo, later)
    await press(bo, "Join")
    await expect(bo.locator("time")).toHaveText([later, older].map(timeOf))
    // Until there is something in its place, it stays.
    await press(bo, "Join")
    await expect(status(bo)).toHaveText(/^Ana is here/)
    expect(await stateKept(bo)).toEqual(later)
    await holdClock([ana, bo], true)
    for (const page of [bo, ana]) await press(page, "Ready")
    await areTogether(ana, bo)
    await holdClock([ana, bo], false)
    await ana.keyboard.press("Escape")
    await press(ana, "Leave the game")
    await press(ana, "Leave the game")
    await expect(status(bo)).toContainText("either of you can host it again")
    const { step } = await stateKept(bo)
    expect(step).toBeGreaterThanOrEqual(older.step)
    expect(step).toBeLessThan(later.step)
  })
})
