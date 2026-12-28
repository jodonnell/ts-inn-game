import { packOf } from "@/src/outside/town/sim/packing"
import { expect, type Page } from "@playwright/test"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isAtFrontDesk } from "@/src/sim/standing"
import { middleOf } from "@/src/shared/sim/places"
import type { WholeState } from "@/src/game/sim/state"
import { afternoonInTown } from "@/src/game/sim/begin"
import { FOUND, LOOT } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { goOut } from "@/src/game/sim/leaving"
import { chestIn } from "@/src/game/sim/storeroom"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { CHEST, NIGHT, SHELVES } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { unhunted } from "../../test/outside/town/sim/field"
import { withoutAskers } from "../../test/game/sim/days"
import type { Night } from "@/src/outside/town/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { moneyOf } from "@/src/sim/money"
import type { Point } from "@/src/sim/world"
import { test } from "../helpers/drawing"
import { frontOf } from "../helpers/newGame"
import { countPrograms } from "../helpers/programs"

const PLAYERS = ["p1", "p2"] as const
const evening = (
  players: readonly string[],
  minute: number = DAY.evening,
): WholeState => {
  const state = afternoonInTown(innWorld, { seed: 5, players })
  const now = minutesIntoDay(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const step = state.step + Math.round(stepsIn(minute - now, TOWN_CONFIG))
  return { ...state, step }
}
/** Outside, there, with nobody about. */
const outAt = (
  at: Point,
  more: Partial<Night> = {},
  minute?: number,
): WholeState => {
  const state = evening(PLAYERS.slice(0, 1), minute)
  const out = goOut(state, state.town!)
  const yard = out.yard!
  const own = { ...yard.fighters.p1, ...at }
  const night = { ...unhunted(out.town!.night!), ...more }
  return {
    ...out,
    yard: { ...yard, foes: {}, fighters: { p1: own } },
    town: { ...out.town!, night },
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
const stateOf = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi!.getState())
/** The sheet over the town, until it is built and its shaders are made. */
const isOpen = (page: Page) =>
  expect(page.getByText("The door of the inn shuts behind you.")).toHaveCount(0)
const hearts = (page: Page) => page.getByRole("img", { name: /hearts/ }).first()

const shelf = TOWN.spots.find(({ whenNeeded }) => whenNeeded === "medicine")!
const beforeShelf = {
  x: shelf.x + shelf.width / 2,
  y: shelf.y + shelf.height + 0.5 * TILE,
}

test("one searches an ambulance, and takes what is in it by the keys", async ({
  page,
}) => {
  const lies = { [shelf.id]: ["tins", "medicine"] as const }
  await open(page, outAt(beforeShelf, { lies }))
  await page.keyboard.press("e")
  const search = page.getByRole("dialog")
  await expect(search.getByRole("button", { name: /Medicine/ })).toBeVisible()
  await page.keyboard.press("f")
  await expect
    .poll(async () =>
      (await stateOf(page))
        .town!.night!.packs.p1.map(({ what }) => what)
        .toSorted(),
    )
    .toEqual(["medicine", "tins"])
  await page.keyboard.press("q")
  await expect(search).toBeHidden()
})

/** In the afternoon, before the chest in the supply closet, with these in it and in a backpack. */
const byChest = (): WholeState => {
  const state = afternoonInTown(innWorld, { seed: 5, players: ["p1"] })
  const { x, y, width } = chestIn(innWorld)!
  const place = { x: x + width / 2, y: y - CONFIG.playerHalfSize - 1 }
  const lies = {
    chest: packOf(["blanket", "soap"], CHEST),
    packs: { p1: packOf(["wine", "book"]) },
  }
  return {
    ...{ ...state, town: { ...state.town!, ...lies } },
    players: state.players.map((each) => ({ ...each, place })),
  }
}

test("one puts all into the chest at home, and drags a thing to where one wants it", async ({
  page,
}) => {
  await open(page, byChest())
  await expect(page.getByText("Open the chest")).toBeVisible()
  await page.keyboard.press("e")
  const chest = page.getByRole("dialog", { name: "Chest" })
  await expect(chest.getByRole("button", { name: /Soap/ })).toBeVisible()
  await page.keyboard.press("f")
  const lies = async () => (await stateOf(page)).town!
  await expect.poll(async () => (await lies()).packs.p1).toEqual([])
  const cells = (await chest.locator('[data-side="there"]').boundingBox())!
  const size = cells.width / CHEST.columns
  const wine = chest.getByRole("button", { name: /wine/ })
  await wine.hover()
  await page.mouse.down()
  // The last cell of all
  const [x, y] = [cells.x + cells.width, cells.y + cells.height]
  await page.mouse.move(x - size / 2, y - size / 2, { steps: 4 })
  await page.mouse.up()
  const last = { what: "wine", x: CHEST.columns - 1, y: CHEST.rows - 1 }
  await expect.poll(async () => (await lies()).chest).toContainEqual(last)
  await page.keyboard.press("q")
  await expect(chest).toBeHidden()
})

/** How high the window is, with the mark on each thing in it in turn. */
const heightsOf = async (page: Page, name: string) => {
  const search = page.getByRole("dialog", { name })
  await expect(search).toBeVisible()
  const things = await search.getByRole("button").all()
  const heights: number[] = []
  for (const thing of things) {
    await thing.hover()
    await expect(thing).toHaveAttribute("data-is-marked", "true")
    heights.push(await search.evaluate((it: HTMLElement) => it.offsetHeight))
  }
  expect(heights.length).toBeGreaterThan(3)
  return new Set(heights)
}
const SAID_OF = packOf(["soap", "metal", "bandage", "medicine"])

test("the chest stays as high as it is, however much is said of a thing", async ({
  page,
}) => {
  const state = byChest()
  const lies = { chest: packOf(LOOT, CHEST), packs: { p1: SAID_OF } }
  await open(page, { ...state, town: { ...state.town!, ...lies } })
  await page.keyboard.press("e")
  expect((await heightsOf(page, "Chest")).size).toBe(1)
})

/** Screens that somebody may well have it on, the last of them a small one. */
const SCREENS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]

test("the chest with all of its shelves fits on a small screen, and takes what is dragged to the last cell", async ({
  page,
}) => {
  const state = byChest()
  const shelves = SHELVES.most
  const town = { ...state.town!, packs: { p1: packOf(["wine"]) }, shelves }
  await open(page, { ...state, town })
  await page.keyboard.press("e")
  const chest = page.getByRole("dialog", { name: "Chest" })
  const { columns, rows } = roomOfChest(shelves)
  for (const screen of SCREENS) {
    await page.setViewportSize(screen)
    const all = [chest, chest.locator(".town-how"), chest.locator("h3").first()]
    for (const each of all) {
      const box = (await each.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(screen.width)
      expect(box.y + box.height).toBeLessThanOrEqual(screen.height)
    }
  }
  const cells = (await chest.locator('[data-side="there"]').boundingBox())!
  const size = cells.width / columns
  await chest.getByRole("button", { name: /wine/ }).hover()
  await page.mouse.down()
  const [x, y] = [cells.x + cells.width, cells.y + cells.height]
  await page.mouse.move(x - size / 2, y - size / 2, { steps: 4 })
  await page.mouse.up()
  const last = { what: "wine", x: columns - 1, y: rows - 1 }
  await expect
    .poll(async () => (await stateOf(page)).town!.chest)
    .toContainEqual(last)
})

test("so does the backpack alone", async ({ page }) => {
  await open(page, outAt(beforeShelf, { packs: { p1: SAID_OF } }))
  await page.keyboard.press("Tab")
  expect((await heightsOf(page, "Backpack")).size).toBe(1)
  // Nor does what is said stick out of it.
  const about = page.locator(".town-about")
  const sticksOut = await about.evaluate(
    (it) => it.scrollWidth > it.clientWidth,
  )
  expect(sticksOut).toBe(false)
})

test("one throws a thing away by holding X, and not by pressing it", async ({
  page,
}) => {
  await open(page, byChest())
  await page.keyboard.press("e")
  const chest = page.getByRole("dialog", { name: "Chest" })
  await chest.getByRole("button", { name: /Soap/ }).hover()
  const kept = async () =>
    (await stateOf(page)).town!.chest.map(({ what }) => what)
  await hasSettled(page)
  await page.keyboard.press("x")
  // It takes turns with other keys, so what was only pressed is over by then.
  await page.keyboard.press("r")
  expect(await kept()).toContain("soap")
  await page.keyboard.down("x")
  await expect.poll(kept).toEqual(["blanket"])
  await page.keyboard.up("x")
  expect((await stateOf(page)).town!.packs.p1).toHaveLength(2)
})

/** Nothing is sold or thrown away just as it opens, as one may press twice for that. */
const hasSettled = (page: Page) =>
  expect
    .poll(async () => {
      const { step, town } = await stateOf(page)
      return step - (town!.looks?.p1?.since ?? step)
    })
    .toBeGreaterThan(NIGHT.settles)

/** Beside a guest who sits in the lobby, with something to sell. */
const byGuest = (): WholeState => {
  const state = withoutAskers(byChest())
  const spot = innWorld.seats.find(({ down }) => down !== undefined)!
  const sits = { plan: "sit" as const, doing: "sitting" as const }
  const there = { seat: spot.id, place: spot.down!, busyUntil: 100_000 }
  return {
    ...state,
    players: state.players.map((each) => ({ ...each, place: spot.beside })),
    guests: state.guests.map((each) =>
      each.room === "room-3" ? { ...each, ...sits, ...there } : each,
    ),
  }
}

test("one sells to a guest, out of the backpack and the chest, by the price on each thing", async ({
  page,
}) => {
  await open(page, byGuest())
  await expect(page.getByText("Sell them something")).toBeVisible()
  await page.keyboard.press("e")
  const sale = page.getByRole("dialog", { name: "To be sold" })
  const { worth } = FOUND.blanket
  const blanket = sale.getByRole("button", { name: `blanket, $${worth}` })
  await hasSettled(page)
  const before = moneyOf(await stateOf(page))
  await blanket.hover()
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await stateOf(page)).town!.chest.length)
    .toBe(1)
  const after = await stateOf(page)
  expect(moneyOf(after)).toBe(before + worth)
  expect(after.town!.packs.p1).toHaveLength(2)
  await page.keyboard.press("q")
  await expect(sale).toBeHidden()
})

test("one comes home with who was shut in, and sees what was brought", async ({
  page,
}) => {
  const [start] = TOWN.home.starts
  // They have been away from the door before.
  const state = outAt(start, { leaves: { p1: 0 } })
  const captive = { ...state.town!.night!.captive!, ...start, does: "follows" }
  const night = {
    ...state.town!.night!,
    captive,
    packs: { p1: packOf(["silver"]) },
  }
  await open(page, {
    ...state,
    town: { ...state.town!, night: night as Night },
  })
  await expect(hearts(page)).toBeVisible()
  // The door is right to the south, or the north, and the camera looks from the south-east.
  const isSouth = TOWN.home.door.y > start.y
  for (const key of isSouth
    ? ["ArrowDown", "ArrowLeft"]
    : ["ArrowUp", "ArrowRight"])
    await page.keyboard.down(key)
  const news = page.getByRole("status").filter({ hasText: "Silver" })
  await expect(news).toContainText(`$${FOUND.silver.worth}`)
  await expect(news.locator(".meanwhile")).not.toBeEmpty()
  const { yard, town, players } = await stateOf(page)
  expect(yard).toBeUndefined()
  expect(town!.residents[captive.who]).toBeDefined()
  // It isn't midnight yet, so they are up, and the clock is seen.
  expect(players[0].inBed).toBeUndefined()
  await expect(page.locator(".clock")).toBeVisible()
})

test("two go out by the front door together", async ({ context }) => {
  // Both see the inn for some seconds before it is time.
  const { step, ...rest } = evening(PLAYERS)
  const state = { ...rest, step: step - 5 * CONFIG.stepsPerSecond }
  const place = innWorld.wayOut!
  const players = state.players.map((each) => ({ ...each, place }))
  const pages = [await context.newPage(), await context.newPage()]
  // Neither has a game until the other is there.
  await Promise.all(
    pages.map((page, i) => open(page, { ...state, players }, `&seat=${i + 1}`)),
  )
  // In both at once, and without waiting for the town to be built: until then those who hunt
  // may have got them.
  await Promise.all(
    pages.map((page) =>
      page.waitForFunction(() => {
        const { yard } = window.__newGameTestApi!.getState()
        return yard && Object.keys(yard.fighters).length === 2
      }),
    ),
  )
})

/**
 * In the afternoon, with the first at the desk, the key in hand of a room that somebody there was
 * promised. The other is in the street, where nobody is about, and close to them lies their suitcase.
 */
const oneByEach = (): WholeState => {
  const state = afternoonInTown(innWorld, { seed: 5, players: PLAYERS })
  // The one who has that room and is out, but just come in
  const lodger = state.guests.find(
    ({ room, plan }) => room === ROOM && plan === "out",
  )!
  const { wasHere: _, ...guest } = lodger
  void _
  const [start] = TOWN.home.starts
  const isSouth = TOWN.home.door.y > start.y
  const y = start.y + (isSouth ? -1 : 1) * (NIGHT.away + TILE)
  const what = ["silver"] as const
  const bags = [{ x: start.x, y, owner: "p2", what, foes: [] }]
  const out = goOut(state, { ...state.town!, bags }, false, ["p2"])
  const { outdoors, ...rest } = unhunted(out.town!.night!)
  // Long enough also for a busy computer.
  const night = { ...rest, outdoors: { p2: 5 * outdoors.p2 } }
  return {
    ...out,
    players: out.players.map((each) =>
      each.id === "p1" ? { ...each, place: innWorld.desk } : each,
    ),
    guests: [
      ...state.guests.filter((each) => each !== lodger && !isAtFrontDesk(each)),
      {
        ...{ ...guest, id: "guest-1", place: innWorld.desk },
        ...{ room: null, plan: "wait", answer: "given" },
      },
    ],
    // The first who came since the game began
    arrivals: { ...state.arrivals, came: 1 },
    doors: { ...state.doors, "lobby/street": true },
    keys: { ...state.keys, [ROOM]: { kind: "player", id: "p1" } },
    yard: { ...out.yard!, foes: {} },
    town: { ...out.town!, night },
  }
}
/** The room that is given then. */
const ROOM = "room-3"

/** Walks up to a place, or through a door there, and looks where that is in every frame. */
const goTo = (page: Page, id: string, to: Point, near = 0.2 * TILE) =>
  page.evaluate(
    async ({ id, to, near }) => {
      const send = (type: string, code: string) =>
        window.dispatchEvent(new KeyboardEvent(type, { code }))
      const stateNow = () => window.__newGameTestApi!.getState()
      const isOut = () => stateNow().yard?.fighters[id] !== undefined
      const was = isOut()
      /** Since how many frames they are through: window 1 may still take back what 2 foresees. */
      let through = 0
      for (;;) {
        const { yard, players } = stateNow()
        const at =
          yard?.fighters[id] ?? players.find((each) => each.id === id)!.place
        const [x, y] = [to.x - at.x, to.y - at.y]
        const isThere = through > 10 || Math.hypot(x, y) <= near
        const isThrough = isOut() !== was
        through = isThrough ? through + 1 : 0
        const signs = [x, y].map((each) =>
          Math.abs(each) < 400 ? 0 : Math.sign(each),
        )
        // The camera looks from the south-east, so most ways on the map take two keys.
        const [right, down] = [signs[0] - signs[1], signs[0] + signs[1]]
        const isOn = { KeyD: right > 0, KeyA: right < 0, KeyS: down > 0 }
        const keys = Object.entries({ ...isOn, KeyW: down < 0 })
        // Once through, they go on as they went.
        if (!isThrough || isThere)
          keys.forEach(([code, isHeld]) =>
            send(!isThere && isHeld ? "keydown" : "keyup", code),
          )
        if (isThere) return
        await new Promise((drawn) => requestAnimationFrame(drawn))
      }
    },
    { id, to, near },
  )

test("one checks somebody in, while the other is out, and comes home with something", async ({
  context,
}) => {
  const pages = [await context.newPage(), await context.newPage()] as const
  const [inn, street] = pages
  const state = oneByEach()
  const [bag] = state.town!.night!.bags
  await Promise.all(pages.map((page, i) => open(page, state, `&seat=${i + 1}`)))
  // Each window shows where its own player is, and tells of the other.
  const waits = street.getByText("Somebody waits at the desk")
  const isOut = inn.getByText(/^Your friend is out/)
  await expect(hearts(street)).toBeVisible()
  await expect(street.locator(".clock")).toBeHidden()
  await expect(waits).toBeVisible()
  await expect(inn.locator(".clock")).toBeVisible()
  await expect(hearts(inn)).toBeHidden()
  await expect(isOut).toBeVisible()

  await inn.keyboard.press("e")
  await expect
    .poll(async () => (await stateOf(inn)).keys[ROOM])
    .toMatchObject({ kind: "guest" })
  await expect(waits).toBeHidden()

  await goTo(street, "p2", bag, NIGHT.bag.reach / 2)
  await street.keyboard.press("e")
  await expect
    .poll(async () => (await stateOf(inn)).town!.night!.packs.p2)
    .toMatchObject([{ what: "silver" }])

  await goTo(street, "p2", middleOf(TOWN.home.door))
  const news = street.getByRole("status").filter({ hasText: "Silver" })
  await expect(news).toBeVisible()
  await expect(street.locator(".clock")).toBeVisible()
  await expect(isOut).toBeHidden()
  await expect.poll(async () => (await stateOf(inn)).yard).toBeUndefined()

  // And out again, by the door they came in by.
  await goTo(street, "p2", frontOf("lobby", "street"))
  await goTo(street, "p2", frontOf("street", "lobby"))
  await expect(hearts(street)).toBeVisible()
  await expect(isOut).toBeVisible()
  await expect(inn.locator(".clock")).toBeVisible()
})

test("no shader is made anew out there, once the sheet over the town is gone @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  const state = evening(PLAYERS.slice(0, 1))
  const [player] = state.players
  await open(page, {
    ...state,
    players: [{ ...player, place: innWorld.wayOut! }],
  })
  await expect(hearts(page)).toBeVisible()
  await isOpen(page)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  await page.keyboard.press("e")
  await page.waitForTimeout(1000)
  expect(await programs()).toBe(before)
})

test("nothing that one does outside makes a shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await open(page, outAt(beforeShelf))
  await expect(hearts(page)).toBeVisible()
  await isOpen(page)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await stateOf(page)).town!.night!.searches.p1)
    .toBeDefined()
  await page.keyboard.down("s")
  await expect
    .poll(async () => (await stateOf(page)).town!.night!.searches.p1)
    .toBeUndefined()
  expect(await programs()).toBe(before)
})

test("the power of the inn goes out while one is out there, and that makes no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  const state = outAt(beforeShelf, {}, DAY.evening - 60)
  // It is just enough to be out there first.
  const tank = Math.round(stepsIn(10, TOWN_CONFIG)) * 4
  await open(page, { ...state, town: { ...state.town!, tank } })
  await expect(hearts(page)).toBeVisible()
  await isOpen(page)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  await expect
    .poll(async () => (await stateOf(page)).power, { timeout: 20_000 })
    .toMatchObject({ noFuel: true })
  await page.waitForTimeout(2000)
  expect((await stateOf(page)).yard).toBeDefined()
  expect(await programs()).toBe(before)
})

test("the armorer makes what one picks by the keys, and by a click", async ({
  page,
}) => {
  const trial = RESIDENT_TRIALS["town-guns"]
  await open(page, trial(innWorld, { seed: 5, players: ["p1"] }))
  await page.keyboard.press("KeyE")
  const panel = page.getByRole("dialog", { name: /Ambrose/ })
  await expect(panel).toBeVisible()
  const owns = () =>
    page.evaluate(() => {
      const state = window.__newGameTestApi!.getState() as WholeState
      return state.town!.owns
    })
  // Whoever presses twice to open it has nothing made by that.
  await page.waitForFunction((settles) => {
    const state = window.__newGameTestApi!.getState() as WholeState
    return state.step - state.town!.looks!.p1.since > settles
  }, NIGHT.settles)
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("KeyE")
  await expect.poll(owns).toEqual(["magazine"])
  await panel.getByRole("button", { name: /Second plate/ }).click()
  await expect.poll(owns).toEqual(["magazine", "plate"])
  await page.keyboard.press("Escape")
  await expect(panel).toBeHidden()
})
