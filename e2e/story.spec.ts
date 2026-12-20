import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { expect, type Page } from "@playwright/test"
import { isDeepStrictEqual } from "node:util"
import { host, press, status, test } from "./helpers/friends"
import { LOOPBACK } from "./helpers/localNetwork"
import {
  BED,
  BEHIND_DESK,
  BY_BED,
  cleanMud,
  getPlace,
  getState,
  goAroundDesk,
  goBackToLobby,
  goBehindDesk,
  goIntoRoom,
  goOutToHallway,
  goToHallway,
  goToLobby,
  hasStarted,
  leaveRoom,
  pickUp,
  takeKey,
  walkUpTo,
} from "./helpers/newGame"

test.use({ launchOptions: { args: LOOPBACK } })
// A whole story, and two pages draw at once, without a graphics card.
test.describe.configure({ timeout: 300_000 })

/**
 * Keeps every state that a page shows, for `statesSeen`. Asking for them drives
 * the game's loop too, so trouble that only comes from slow frames stays hidden.
 */
const keepStates = () => {
  const kept = new Map<number, GameState>()
  Object.assign(window, { __statesKept: kept })
  // More often than there are states
  setInterval(() => {
    const state = window.__newGameTestApi?.getState()
    if (state) kept.set(state.step, state)
  }, 10)
}

/** Every state that a page has shown so far, by its step. */
const statesSeen = async (page: Page) => {
  const states = await page.evaluate(() =>
    JSON.stringify([
      ...(
        window as unknown as { __statesKept: Map<number, GameState> }
      ).__statesKept.values(),
    ]),
  )
  return new Map(
    (JSON.parse(states) as GameState[]).map((state) => [state.step, state]),
  )
}
type Seen = Awaited<ReturnType<typeof statesSeen>>

/** Window 2 shows its own player where they will be, ahead of window 1. */
const withoutPlaceOf2 = ({ players, ...state }: GameState) => {
  const [one, { place: _, ...two }] = players
  void _
  return { ...state, players: [one, two] }
}

/** Whatever both windows have shown of the same step was the same. */
const expectSame = (one: Seen, two: Seen) => {
  const shared = [...two.keys()].filter((step) => one.has(step))
  // Either skips some while it is busy drawing, and on a slow computer many.
  expect(shared.length).toBeGreaterThan(250)
  const step = shared.find(
    (step) =>
      !isDeepStrictEqual(
        withoutPlaceOf2(one.get(step)!),
        withoutPlaceOf2(two.get(step)!),
      ),
  )
  if (step === undefined) return
  expect(withoutPlaceOf2(two.get(step)!), `step ${step}`).toEqual(
    withoutPlaceOf2(one.get(step)!),
  )
}

/**
 * Each value that something in the game has had, in order. One that only lasts a
 * step or two may be missing.
 */
const changesOf = <T>(seen: Seen, what: (state: GameState) => T) =>
  [...seen.values()]
    .map(what)
    .filter((now, i, all) => i === 0 || !isDeepStrictEqual(now, all[i - 1]))

const line = (page: Page, words: string) =>
  expect(page.getByText(words)).toBeVisible()

/** Waits for the game, and makes it small: they are drawn more often then. */
const startSmall = async (page: Page) => {
  await hasStarted(page)
  await page.setViewportSize({ width: 320, height: 240 })
}

/** Presses E on the last words of a conversation, and it is over. */
const hearOut = async (page: Page, words: string) => {
  await line(page, words)
  await page.keyboard.press("e")
  await expect(page.getByRole("heading")).toBeHidden()
}

const GUEST = { kind: "guest", id: "soaked-guest" }
const PAID = [{ guest: GUEST.id, room: "room-2", amount: 90 }]

test("two friends play the whole story, and one drops out of it and comes back", async ({
  context,
  openPage,
}) => {
  await context.addInitScript(keepStates)
  const ana = await openPage()
  await host(ana)
  const shown = ana.getByRole("img", { name: /^Room code/ })
  const code = (await shown.textContent())!
  /** Comes in through the menu, with nothing but the code. */
  const join = async () => {
    const page = await openPage()
    await press(page, "Play with a friend")
    await page.getByLabel("Your name").fill("Bo")
    await press(page, "Join with a code")
    await page.getByLabel("Room code").fill(code)
    await page.keyboard.press("Enter")
    return page
  }
  let bo = await join()
  /** Waits until both windows show this. */
  const bothShow = async (what: (state: GameState) => unknown, is: unknown) => {
    for (const page of [ana, bo])
      await expect
        .poll(async () => what(await getState(page)), { timeout: 20_000 })
        .toEqual(is)
  }
  const guestPlan = ({ guests }: GameState) => guests.map(({ plan }) => plan)

  // They sleep until the bell, and get up by themselves.
  await expect(status(ana)).toHaveText(/^Bo is here/)
  for (const page of [bo, ana]) await press(page, "Ready")
  for (const page of [ana, bo]) await startSmall(page)
  await Promise.all(
    [ana, bo].map((page) =>
      expect(page.getByText("I quit.")).toBeVisible({ timeout: 30_000 }),
    ),
  )
  const wokeUp = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
  await bothShow(({ playFrom }) => playFrom, wokeUp)

  // Ana greets the guest across the desk, while Bo starts on Room 2.
  await Promise.all([
    (async () => {
      await goToLobby(ana)
      await walkUpTo(ana, BEHIND_DESK, "Talk")
      await ana.keyboard.press("e")
      await line(ana, "Do you have a room?")
      // She lets them choose, and they want the one that pays more.
      await ana.keyboard.press("ArrowDown")
      await ana.keyboard.press("ArrowDown")
      await ana.keyboard.press("e")
      await hearOut(ana, "Then I'd love the master bedroom.")
    })(),
    (async () => {
      await goToHallway(bo, "p2")
      await goIntoRoom(bo, "room-2", "p2")
      await pickUp(bo, "towels", "p2")
      await walkUpTo(bo, BY_BED, "Make the bed", "p2")
    })(),
  ])
  const bed = ({ fixtures }: GameState) => fixtures[BED.id]
  await bo.keyboard.down("e")
  for (const page of [ana, bo])
    await expect
      .poll(async () => bed(await getState(page)).work)
      .toBeGreaterThan(CONFIG.stepsPerSecond)

  // He drops out in the middle of it, and the work he did is lost.
  const seenBefore = await statesSeen(bo)
  await bo.close()
  await expect(ana.getByText("Bo lost the connection")).toBeVisible()
  await expect
    .poll(async () => bed(await getState(ana)), { timeout: 20_000 })
    .toEqual({ done: false, work: 0 })
  // But what he picked up stays picked up.
  const ON_FLOOR = {
    ...{ "towels-1": false, "pillow-1": true },
    ...{ "bottle-1": true, "tray-1": true },
  }
  const litter = (state: GameState) => state.litter
  expect(litter(await getState(ana))).toEqual(ON_FLOOR)

  // Ana goes on alone: the guest gets the room as it is, and comes back.
  await takeKey(ana, "room-2")
  await walkUpTo(
    ana,
    BEHIND_DESK,
    "Give the Room 2 key, for the master bedroom",
  )
  await ana.keyboard.press("e")
  await hearOut(ana, "Here is 90 for the room.")
  await goAroundDesk(ana)
  await cleanMud(ana, "lobby")
  await goBehindDesk(ana)
  await walkUpTo(ana, BEHIND_DESK, "Talk")

  // Bo is back where he was, in the story as it is by now.
  bo = await join()
  // It only shows for a few seconds.
  await expect(ana.getByText("Bo is back.")).toBeVisible({ timeout: 10_000 })
  await startSmall(bo)
  expect(await getPlace(bo, "p2")).toMatchObject({ map: "room-2" })
  await bothShow(guestPlan, ["complain"])
  await bothShow(({ payments }) => payments, PAID)
  await bothShow(({ keys }) => keys, { "room-1": "rack", "room-2": GUEST })
  await bothShow(litter, ON_FLOOR)

  // The guest says what was wrong, and Ana that she'll see to it. She makes the
  // bed, while Bo picks up the rest and goes to tell them.
  await Promise.all([
    (async () => {
      await ana.keyboard.press("e")
      await line(
        ana,
        "the bed wasn't made, and there was still stuff on the floor",
      )
      // She could also give them the other room, and the difference in money.
      await line(ana, "Room 1 is ready now. You get 40 back.")
      await expect(ana.getByText("Your room is ready now.")).toBeHidden()
      await ana.getByRole("button", { name: "I'll get it ready." }).click()
      await hearOut(ana, "I'll wait here")
      await goAroundDesk(ana)
      await goOutToHallway(ana)
      await goIntoRoom(ana, "room-2")
      await walkUpTo(ana, BY_BED, "Make the bed")
      await ana.keyboard.down("e")
    })(),
    (async () => {
      for (const kind of ["pillow", "tray", "bottle"] as const)
        await pickUp(bo, kind, "p2")
      await leaveRoom(bo, "room-2", "p2")
      await goBackToLobby(bo, "p2")
      await goBehindDesk(bo, "p2")
    })(),
  ])
  await bothShow(bed, { done: true, work: 0 })
  await ana.keyboard.up("e")
  await walkUpTo(bo, BEHIND_DESK, "Talk", "p2")
  await bo.keyboard.press("e")
  // They still say what they saw. The first answer is the one that is marked.
  await line(bo, "the bed wasn't made, and there was still stuff on the floor")
  await line(bo, "Your room is ready now.")
  await bo.keyboard.press("e")
  await hearOut(bo, "Then I'll go and have another look.")
  await bothShow(guestPlan, ["stay"])

  // The mud is everywhere by now, and each cleans a room.
  await Promise.all([
    (async () => {
      await leaveRoom(ana, "room-2")
      await cleanMud(ana, "hallway")
    })(),
    (async () => {
      // But first he asks how the guest likes the room now.
      await goAroundDesk(bo, "p2")
      await goOutToHallway(bo, "p2")
      await goIntoRoom(bo, "room-2", "p2")
      const { guestDestination } = innWorld.guestRooms["room-2"]
      await walkUpTo(bo, guestDestination, "Talk", "p2")
      await bo.keyboard.press("e")
      await hearOut(bo, "That's much better.")
      await leaveRoom(bo, "room-2", "p2")
      await goBackToLobby(bo, "p2")
      await cleanMud(bo, "lobby", "p2")
    })(),
  ])

  await bothShow(({ mud }) => mud, [])
  await bothShow(
    ({ players }) => players.map(({ id, place }) => [id, place.map]),
    [
      ["p1", "hallway"],
      ["p2", "lobby"],
    ],
  )

  // That was the morning, and both are told the same of it.
  const report = (page: Page) =>
    page.getByRole("dialog", { name: "How it went" })
  const [{ waited }] = (await getState(ana)).guests
  // On a slow computer they wait for long, too.
  const stars = waited === CONFIG.longWaitSteps ? 2 : 3
  for (const page of [ana, bo]) {
    await expect(report(page)).toBeVisible()
    await expect(report(page)).toContainText("90")
    await expect(
      report(page).getByRole("img", { name: `${stars} out of 5 stars` }),
    ).toBeVisible()
    await expect(report(page)).toContainText("They could choose their room.")
    await expect(report(page)).toContainText("The bed wasn't made")
    // Nothing is left undone.
    await expect(report(page)).not.toContainText("Left undone")
  }
  // Each closes it for themselves, once a press no longer counts as a slip.
  await bothShow(({ players }) => players.map(({ reads }) => reads), [0, 0])
  await ana.keyboard.press("e")
  await expect(report(ana)).toBeHidden()
  await goBackToLobby(ana)
  await expect(report(bo)).toBeVisible()
  await bo.keyboard.press("Escape")
  await expect(report(bo)).toBeHidden()
  await goOutToHallway(bo, "p2")

  // Both stand still by now, so window 2 no longer shows its player ahead, as
  // soon as window 1 has heard where they went.
  const placesIn = async (page: Page) =>
    (await getState(page)).players.map(({ place }) => place)
  await expect
    .poll(
      async () => isDeepStrictEqual(await placesIn(ana), await placesIn(bo)),
      { timeout: 20_000 },
    )
    .toBe(true)
  const clock = (page: Page) => page.locator(".clock").textContent()
  await expect
    .poll(async () => {
      const [one, two] = await Promise.all([clock(ana), clock(bo)])
      return one === two && one
    })
    .toContain("Friday, Spring 13")

  // All along, both have seen the same, and nothing came twice or got lost.
  const seen = await statesSeen(ana)
  expectSame(seen, seenBefore)
  expectSame(seen, await statesSeen(bo))
  expect(changesOf(seen, ({ payments }) => payments)).toEqual([[], PAID])
  // It is also remembered that they could choose.
  const asked = ({ guests }: GameState) => guests.map(({ asked }) => asked)
  expect(changesOf(seen, asked)).toEqual([[false], [true]])
  // And so is what they had to complain of.
  const wrong = ({ guests }: GameState) => guests.map(({ wrong }) => wrong)
  expect(changesOf(seen, wrong)).toEqual([[null], ["both"]])
  const left = changesOf(seen, (state) =>
    Object.values(litter(state)).filter(Boolean),
  )
  expect(left.map(({ length }) => length)).toEqual([4, 3, 2, 1, 0])
  const rack = { "room-1": "rack", "room-2": "rack" }
  const held = (id: string) => ({ kind: "player", id })
  expect(changesOf(seen, ({ keys }) => keys)).toEqual([
    rack,
    { ...rack, "room-2": held("p1") },
    { ...rack, "room-2": GUEST },
  ])
  // All but their look at the room once it is ready, which takes no more than a step.
  const plans = changesOf(seen, guestPlan).flat()
  expect(plans.filter((plan) => plan !== "inspect")).toEqual([
    ...["wait", "walk", "return", "complain", "walk", "stay"],
  ])
})
