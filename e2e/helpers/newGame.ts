import type {} from "@/src/newGame"
import { playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { strikesOf } from "@/src/sim/storm"
import type { Place } from "@/src/sim/world"
import { expect, type Page } from "@playwright/test"

export const getPlace = (page: Page, playerId = "p1") =>
  page.evaluate(
    (playerId) =>
      window.__newGameTestApi
        ?.getState()
        .players.find(({ id }) => id === playerId)?.place,
    playerId,
  )

/** What is drawn on the page, as the colour of each pixel of it. */
export const getPicture = async (page: Page) => {
  const png = (await page.screenshot()).toString("base64")
  return page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`)
    const image = await createImageBitmap(await response.blob())
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data: bytes } = context.getImageData(
      ...([0, 0, image.width, image.height] as const),
    )
    return [...new Uint32Array(bytes.buffer)]
  }, png)
}

/**
 * How much of the picture differs, from 0 to 1. Only a change of `least` in red,
 * green or blue (of 255) counts: the light changes a little with every minute.
 */
export const differenceOf = (one: number[], other: number[], least = 24) =>
  one.filter((color, index) =>
    [0, 8, 16].some(
      (bits) =>
        Math.abs(((color >> bits) & 0xff) - ((other[index] >> bits) & 0xff)) >=
        least,
    ),
  ).length / one.length

export const getState = (page: Page) =>
  page.evaluate(() => window.__newGameTestApi!.getState())

/** Opens the page and presses Play alone. */
export const startNewGame = async (page: Page, search = "") => {
  await page.goto(`/?new&e2e=1${search}`)
  // Any key that presses a button, as a click would leave the mouse there.
  await page
    .getByRole("button", { name: /Play alone|Jugar a solas/ })
    .press("Enter")
  await hasStarted(page)
}

/** Waits until there is a game in the page. */
export const hasStarted = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => Boolean(window.__newGameTestApi)))
    .toBe(true)

/** How long the picture goes on changing after the scene, with room to spare. */
const SETTLED_STEPS = 0.5 * CONFIG.stepsPerSecond

/**
 * Waits for a new game and skips its opening scene, as players do: each of them
 * presses E, in a page of their own. Then it waits for the room to have come up.
 */
export const skipScene = async (...pages: Page[]) => {
  for (const page of pages) {
    await hasStarted(page)
    await page.keyboard.press("e")
  }
  for (const page of pages) {
    await expect
      .poll(async () => playStepAt(await getState(page)))
      .toBeGreaterThan(SETTLED_STEPS)
  }
}

/**
 * Waits until no lightning of play is seen, or about to be. It changes the whole
 * picture, for tests that compare two of them.
 */
export const betweenFlashes = (page: Page) =>
  expect
    .poll(
      async () => {
        const step = playStepAt(await getState(page))
        const { stepsPerSecond } = CONFIG
        return strikesOf().some(
          (strike) =>
            step > strike.step - 1.5 * stepsPerSecond &&
            step < strike.step + 3 * stepsPerSecond,
        )
      },
      { timeout: 10_000 },
    )
    .toBe(false)

/** How far down each room people walk along it, where nothing else is said. */
const MIDDLES: Record<string, number> = {
  ...{ hallway: 8.5, "room-1": 10, "room-2": 10, "manager-room": 6.6 },
}

/**
 * Walks along the room towards a spot in it until the hint says this, and stops.
 * Only screen readers get that hint: nothing of it shows. Without a hint they
 * stop once they are there.
 *
 * It looks and steers in the page, in every frame. Playwright's own key presses
 * can come half a second late on a busy machine, and then two keys pressed
 * together first walk somewhere else, or a key is let go of too far along.
 */
export const walkTo = async (
  page: Page,
  spot: Place,
  hint: string | null,
  playerId = "p1",
) => {
  await page.evaluate(
    async ({ spot, hint, tile, playerId, middles }) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      const isSaid = () =>
        [...document.querySelectorAll(".hint > p")].some((each) =>
          each.textContent?.endsWith(` ${hint}`),
        )
      let held: string[] = []
      const hold = (codes: string[]) => {
        const send = (type: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { code }))
        held
          .filter((code) => !codes.includes(code))
          .forEach((code) => send("keyup", code))
        codes
          .filter((code) => !held.includes(code))
          .forEach((code) => send("keydown", code))
        held = codes
      }
      /** Which way to go along an axis, or neither when it is near enough. */
      const towards = (from: number, to: number) =>
        Math.abs(to - from) < tile / 4 ? 0 : Math.sign(to - from)
      /** The keys that walk each way on the map, by its x and then its y. */
      const KEYS: Record<string, string[]> = {
        "0,0": [],
        "1,0": ["ArrowRight", "ArrowDown"],
        "-1,0": ["ArrowLeft", "ArrowUp"],
        "0,1": ["ArrowLeft", "ArrowDown"],
        "0,-1": ["ArrowRight", "ArrowUp"],
        "1,1": ["ArrowDown"],
        "-1,-1": ["ArrowUp"],
        "1,-1": ["ArrowRight"],
        "-1,1": ["ArrowLeft"],
      }
      for (;;) {
        const { players } = window.__newGameTestApi!.getState()
        const { place } = players.find(({ id }) => id === playerId)!
        // Along the middle of the room, clear of what stands by its wall.
        const isFar = Math.abs(spot.x - place.x) > 1.5 * tile
        const middle = (middles[place.map] ?? spot.y / tile) * tile
        const y = isFar ? middle : spot.y
        const way = `${towards(place.x, spot.x)},${towards(place.y, y)}`
        if (hint === null && way === "0,0") return hold([])
        if (hint !== null && isSaid()) {
          hold([])
          // Where they have stopped may be a little further on.
          await nextFrame()
          await nextFrame()
          if (isSaid()) return
        }
        hold(KEYS[way])
        await nextFrame()
      }
    },
    {
      ...{ spot, hint, tile: CONFIG.unitsPerTile, playerId },
      middles: MIDDLES,
    },
  )
}

/*
 * Spots to walk to. Each is well in reach of what is there, not just in reach,
 * as `walkTo` is content a quarter of a tile away.
 */
export const hookOf = (room: string): Place => {
  const { map, x, y, width, height } = innWorld.guestRooms[room].keySlot
  return {
    map,
    x: x + width / 2,
    y: y + height + 0.6 * CONFIG.unitsPerTile,
  }
}
export const doorOf = (room: string): Place => {
  const { hallwayEntrance } = innWorld.guestRooms[room]
  const y = hallwayEntrance.y - 0.5 * CONFIG.unitsPerTile
  return { ...hallwayEntrance, y }
}

const inLobby = (x: number, y: number): Place => ({
  map: "lobby",
  x: x * CONFIG.unitsPerTile,
  y: y * CONFIG.unitsPerTile,
})

/** Out from behind the front desk, around its end and along its front. */
export const goAroundDesk = async (page: Page, playerId = "p1") => {
  for (const spot of [inLobby(8.9, 6.2), inLobby(8.9, 9)]) {
    await walkTo(page, spot, null, playerId)
  }
}

const isIn = (page: Page, map: string, playerId: string) =>
  expect.poll(() => getPlace(page, playerId)).toMatchObject({ map })

/** From where a new game starts, by the manager's bed, out behind the desk. */
export const goToLobby = async (page: Page, playerId = "p1") => {
  await isIn(page, "manager-room", playerId)
  const { entrance } = innWorld.maps["manager-room"].markers
  const byDoor = { map: "manager-room", ...entrance }
  await walkTo(page, byDoor, "Go to the lobby", playerId)
  await page.keyboard.press("e")
  await isIn(page, "lobby", playerId)
}

/** From where a new game starts, through the lobby, out to the hallway. */
export const goToHallway = async (page: Page, playerId = "p1") => {
  await goToLobby(page, playerId)
  await goAroundDesk(page, playerId)
  const { y } = innWorld.maps.lobby.markers["hallway-door"]
  const byDoor = { ...inLobby(2.5, 0), y }
  await walkTo(page, byDoor, "Go out to the hallway", playerId)
  await page.keyboard.press("e")
  await isIn(page, "hallway", playerId)
}
