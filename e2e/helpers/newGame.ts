import type {} from "@/src/newGame"
import { playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { strikesOf } from "@/src/sim/storm"
import { findRoom, middleOf, type Place } from "@/src/sim/world"
import { createWords } from "@/src/ui/words"
import { expect, type Page } from "@playwright/test"

export const getPlace = (page: Page, playerId = "p1") =>
  page.evaluate(
    (playerId) =>
      window.__newGameTestApi
        ?.getState()
        .players.find(({ id }) => id === playerId)?.place,
    playerId,
  )

/** The room a place is in, if there is one. */
export const roomOf = (place: Place | undefined) =>
  place && findRoom(innWorld, place)

/** The room a player is in, if they are in the game. */
export const getRoom = async (page: Page, playerId = "p1") =>
  roomOf(await getPlace(page, playerId))

/** A spot in a room, from its top left corner, in tiles. */
export const spotIn = (room: string, x: number, y: number): Place => ({
  x: innWorld.rooms[room].x + x * CONFIG.unitsPerTile,
  y: innWorld.rooms[room].y + y * CONFIG.unitsPerTile,
})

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

/**
 * How far down each room people walk along it, where nothing else is said: in
 * tiles from its top.
 */
const MIDDLES: Record<string, number> = {
  ...{ hallway: 8.5, "room-1": 10, "room-2": 10, "manager-room": 6.6 },
}
/**
 * Those rooms, and that middle of each, in the inn. Each is as far as its floors
 * go, as rooms side by side share the walls between them.
 */
const AISLES = Object.entries(MIDDLES).map(([room, middle]) => {
  const { floors, y: top } = innWorld.rooms[room]
  const x = Math.min(...floors.map((floor) => floor.x))
  const y = Math.min(...floors.map((floor) => floor.y))
  const right = Math.max(...floors.map((floor) => floor.x + floor.width))
  const bottom = Math.max(...floors.map((floor) => floor.y + floor.height))
  const height = bottom - y
  return {
    x,
    y,
    width: right - x,
    height,
    middle: top + middle * CONFIG.unitsPerTile,
  }
})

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
    async ({ spot, hint, tile, playerId, aisles }) => {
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
        const aisle = aisles.find(
          ({ x, y, width, height }) =>
            place.x >= x &&
            place.x <= x + width &&
            place.y >= y &&
            place.y <= y + height,
        )
        const middle = aisle?.middle ?? spot.y
        const y = isFar ? middle : spot.y
        const way = `${towards(place.x, spot.x)},${towards(place.y, y)}`
        if (hint === null && way === "0,0") return hold([])
        if (hint !== null && isSaid()) {
          hold([])
          // A key counts for one more step if it went down since the last one,
          // so where they stop may be a little further on.
          const { step } = window.__newGameTestApi!.getState()
          while (window.__newGameTestApi!.getState().step < step + 2)
            await nextFrame()
          // And then the hint has to be drawn.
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
      aisles: AISLES,
    },
  )
}

/**
 * Walks right up to a spot where the hint says this. `walkTo` stops as soon as it
 * does, at the very edge of reach. There window 1 can still have player 2 just
 * out of it, and then their press does nothing.
 */
export const walkUpTo = async (
  page: Page,
  spot: Place,
  hint: string,
  playerId = "p1",
) => {
  await walkTo(page, spot, null, playerId)
  await walkTo(page, spot, hint, playerId)
}

/*
 * Spots to walk to. Each is well in reach of what is there, not just in reach,
 * as `walkTo` is content a quarter of a tile away.
 */
export const hookOf = (room: string): Place => {
  const { x, y, width, height } = innWorld.guestRooms[room].keySlot
  return {
    x: x + width / 2,
    y: y + height + 0.6 * CONFIG.unitsPerTile,
  }
}
export const doorOf = (room: string): Place => {
  const { hallwayEntrance } = innWorld.guestRooms[room]
  const y = hallwayEntrance.y - 0.5 * CONFIG.unitsPerTile
  return { ...hallwayEntrance, y }
}

const { fixtures: ROOM_2, litter: LITTER } = innWorld.rooms["room-2"]
export const BED = ROOM_2.find(({ type }) => type === "bed")!
/** On the floor at the foot of the bed. */
export const BY_BED = {
  x: BED.x + BED.width / 2,
  y: BED.y + BED.height + 0.5 * CONFIG.unitsPerTile,
}

/** Picks up a thing from the floor of room 2, where they are. */
export const pickUp = async (
  page: Page,
  kind: (typeof LITTER)[number]["kind"],
  playerId = "p1",
) => {
  const thing = LITTER.find((each) => each.kind === kind)!
  const y = thing.y + thing.height / 2
  // Clear of the bed, which the pillow lies beside
  const isByBed = thing.x + thing.width >= BED.x - CONFIG.unitsPerTile
  const spot = {
    x: thing.x + thing.width / 2,
    y: isByBed ? Math.max(y, BY_BED.y + CONFIG.unitsPerTile / 4) : y,
  }
  await walkUpTo(page, spot, `Pick up the ${kind}`, playerId)
  await page.keyboard.press("e")
  await expect
    .poll(async () => (await getState(page)).litter[thing.id])
    .toBe(false)
}

const inLobby = (x: number, y: number): Place => spotIn("lobby", x, y)

/** Behind the front desk, across from where the guest stands. */
export const BEHIND_DESK = inLobby(5, 6)

/** From behind the front desk, around its end, to its front. */
const AROUND_DESK = [inLobby(8.9, 6.2), inLobby(8.9, 9)]

/** Out from behind the front desk, around its end and along its front. */
export const goAroundDesk = async (page: Page, playerId = "p1") => {
  for (const spot of AROUND_DESK) await walkTo(page, spot, null, playerId)
}

/** The same way back. */
export const goBehindDesk = async (page: Page, playerId = "p1") => {
  for (const spot of AROUND_DESK.toReversed()) {
    await walkTo(page, spot, null, playerId)
  }
}

const isIn = (page: Page, room: string, playerId: string) =>
  expect.poll(() => getRoom(page, playerId)).toBe(room)

/** From where a new game starts, by the manager's bed, out behind the desk. */
export const goToLobby = async (page: Page, playerId = "p1") => {
  await isIn(page, "manager-room", playerId)
  const { entrance } = innWorld.rooms["manager-room"].markers
  // Half a tile on towards the door, in the front wall, to be well in reach
  const byDoor = { ...entrance, y: entrance.y + 0.5 * CONFIG.unitsPerTile }
  await walkUpTo(page, byDoor, "Go to the lobby", playerId)
  await page.keyboard.press("e")
  await isIn(page, "lobby", playerId)
}

/** From where a new game starts, through the lobby, out to the hallway. */
export const goToHallway = async (page: Page, playerId = "p1") => {
  await goToLobby(page, playerId)
  await goAroundDesk(page, playerId)
  await goOutToHallway(page, playerId)
}

/** From the front of the desk, out to the hallway. */
export const goOutToHallway = async (page: Page, playerId = "p1") => {
  const { y } = innWorld.rooms.lobby.markers["hallway-door"]
  const byDoor = { ...inLobby(2.5, 0), y }
  await walkUpTo(page, byDoor, "Go out to the hallway", playerId)
  await page.keyboard.press("e")
  await isIn(page, "hallway", playerId)
}

const words = createWords("en")
/** What the hint says of a guest room or its key, by how it names the room. */
const hintOf = (kind: "takeKey" | "returnKey" | "goIn", room: string) =>
  words.tap({
    kind,
    room: innWorld.guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })

/** From behind the front desk, to a key on the wall, and takes it. */
export const takeKey = async (page: Page, room: string, playerId = "p1") => {
  await walkUpTo(page, hookOf(room), hintOf("takeKey", room), playerId)
  await page.keyboard.press("e")
  await expect(page.getByText(hintOf("returnKey", room))).toBeVisible()
}

/** From the hallway, into a guest room. */
export const goIntoRoom = async (page: Page, room: string, playerId = "p1") => {
  await walkUpTo(page, doorOf(room), hintOf("goIn", room), playerId)
  await page.keyboard.press("e")
  await isIn(page, room, playerId)
}

/** From a guest room, out to the hallway. */
export const leaveRoom = async (page: Page, room: string, playerId = "p1") => {
  const { entrance } = innWorld.rooms[room].markers
  // Half a tile on towards the door, in the front wall
  const byDoor = { ...entrance, y: entrance.y + 0.5 * CONFIG.unitsPerTile }
  await walkUpTo(page, byDoor, "Go out to the hallway", playerId)
  await page.keyboard.press("e")
  await isIn(page, "hallway", playerId)
}

/** From the hallway, back to the front of the desk. */
export const goBackToLobby = async (page: Page, playerId = "p1") => {
  const { x, y } = innWorld.rooms.hallway.markers["lobby-door"]
  const byDoor = { x: x + 0.5 * CONFIG.unitsPerTile, y }
  await walkUpTo(page, byDoor, "Go to the lobby", playerId)
  await page.keyboard.press("e")
  await isIn(page, "lobby", playerId)
}

/**
 * Cleans up all the mud in the room they are in, where there must be some. Nobody else may clean there
 * meanwhile, or the patch they walk to can be gone before they get there.
 */
export const cleanMud = async (page: Page, room: string, playerId = "p1") => {
  const mudThere = async () =>
    (await getState(page)).mud.filter(
      (mud) => findRoom(innWorld, middleOf(mud)) === room,
    )
  await expect
    .poll(async () => (await mudThere()).length, `mud in the ${room}`)
    .toBeGreaterThan(0)
  for (;;) {
    const patches = await mudThere()
    if (patches.length === 0) return
    await walkUpTo(page, patches[0], "Clean up the mud", playerId)
    await page.keyboard.down("e")
    // They may have come by another one on the way.
    await page.waitForFunction(
      (ids) => {
        const left = window.__newGameTestApi!.getState().mud
        return ids.some((id) => left.every((each) => each.id !== id))
      },
      patches.map(({ id }) => id),
    )
    await page.keyboard.up("e")
  }
}
