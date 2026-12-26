import type {} from "@/src/newGame"
import { writeSave } from "@/src/save/format"
import { playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { FIRST_GUEST } from "@/src/sim/firstGuest"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { strikesOf } from "@/src/sim/storm"
import { tick } from "@/src/sim/tick"
import { findRoom, middleOf, type Place } from "@/src/sim/world"
import { createWords } from "@/src/ui/words"
import { expect, type Page } from "@playwright/test"
import { mustBeDrawn } from "./drawing"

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

/** The colour of each pixel, from their bytes in base 64. */
export const pixelsOf = (base64: string): number[] => {
  const bytes = new Uint8Array(Buffer.from(base64, "base64"))
  return [...new Uint32Array(bytes.buffer)]
}

/** What is drawn on the page, as the colour of each pixel of it. */
export const getPicture = async (page: Page) => {
  await mustBeDrawn(page)
  const png = (await page.screenshot()).toString("base64")
  const pixels = await page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`)
    const image = await createImageBitmap(await response.blob())
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data: bytes } = context.getImageData(
      ...([0, 0, image.width, image.height] as const),
    )
    // As bytes, since a list of so many numbers takes long to hand over.
    const reader = new FileReader()
    const isRead = new Promise((resolve) => (reader.onload = resolve))
    reader.readAsDataURL(new Blob([bytes]))
    await isRead
    return String(reader.result).split(",")[1]
  }, png)
  return pixelsOf(pixels)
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

/**
 * A state played on to a later step, with nobody pressing anything: for tests that
 * compare two states a few steps apart, as guests go on meanwhile.
 */
export const playedOnTo = (step: number, state: GameState): GameState => {
  let goneOn = state
  while (goneOn.step < step) goneOn = tick(innWorld, goneOn, {})
  return goneOn
}

/**
 * A state without how impatient its guests are, and what they call out: that goes
 * on in every step, for tests that compare two states a few steps apart.
 */
export const withoutPatience = (state: GameState) => ({
  ...state,
  guests: state.guests.map(({ unanswered: _, says: __, ...guest }) => {
    void _
    void __
    return guest
  }),
})

/** Opens the page and presses Play alone. */
export const startNewGame = async (page: Page, search = "") => {
  await page.goto(`/?new&e2e=1${search}`)
  // Any key that presses a button, as a click would leave the mouse there.
  await page
    .getByRole("button", { name: /Play alone|Jugar a solas/ })
    .press("Enter")
  await hasStarted(page)
}

/**
 * Goes on with a saved game in which the player is at this spot, with nothing
 * else done yet but these changes: so a test needn't walk to what it is about.
 */
export const startAt = async (
  page: Page,
  place: Place,
  changes: Partial<GameState> = {},
) => {
  const game = createGame(innWorld, { seed: 1, players: ["p1"] })
  const players = game.players.map((player) => ({ ...player, place }))
  await page.goto("/?new&e2e=1")
  await page.evaluate(
    (text) => localStorage.setItem("inn-game/save/alone", text),
    writeSave({ ...game, players, ...changes }),
  )
  await page.reload()
  await page.getByRole("button", { name: /^Continue/ }).press("Enter")
  await hasStarted(page)
}

/**
 * Waits until there is a game in the page. Building the inn without a graphics
 * card takes a few seconds on a busy computer: more than the 5 s of a poll.
 */
export const hasStarted = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => Boolean(window.__newGameTestApi)), {
      timeout: 15_000,
    })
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
        return isFlashBetween(step, step)
      },
      { timeout: 10_000 },
    )
    .toBe(false)

/** Whether lightning of play is seen at any step from one to the other, or nearly. */
export const isFlashBetween = (from: number, to: number) => {
  const { stepsPerSecond } = CONFIG
  return strikesOf().some(
    (strike) =>
      to > strike.step - 1.5 * stepsPerSecond &&
      from < strike.step + 3 * stepsPerSecond,
  )
}

/**
 * Two pictures, one right after the other, with no lightning seen while they
 * are taken. A distant strike lights only the sky in a window, and taking them
 * can last seconds on a busy computer: if it came, they are taken again.
 */
export const twoPictures = async (page: Page) => {
  for (;;) {
    await betweenFlashes(page)
    const from = playStepAt(await getState(page))
    const pictures = [await getPicture(page), await getPicture(page)] as const
    if (!isFlashBetween(from, playStepAt(await getState(page)))) return pictures
  }
}

/**
 * How far down each room people walk along it, where nothing else is said: in
 * tiles from its top.
 */
const MIDDLES: Record<string, number> = {
  ...{ hallway: 8.5, "room-3": 10, "room-5": 10, "manager-room": 6.6 },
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
 * stop once they are there. Going straight, they don't keep to the middle of
 * the room on the way, as through a doorway, and they give up if they come to
 * a stop on the way, as at a door that was shut. It says whether they got there.
 * Otherwise it fails once they stand still, or walk for long, without getting
 * there.
 *
 * It looks and steers in the page, in every frame. Playwright's own key presses
 * can come half a second late on a busy machine, and then two keys pressed
 * together first walk somewhere else, or a key is let go of too far along.
 */
export const walkTo = async (
  page: Page,
  spot: Place,
  hint: string | readonly string[] | null,
  playerId = "p1",
  isStraight = false,
) =>
  page.evaluate(
    async ({
      spot,
      hint,
      tile,
      playerId,
      aisles,
      isStraight,
      stuckSteps,
      longest,
    }) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      const hints = typeof hint === "string" ? [hint] : (hint ?? [])
      const isSaid = () =>
        [...document.querySelectorAll(".hint > p")].some((each) =>
          hints.some((one) => each.textContent?.endsWith(` ${one}`)),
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
      /**
       * The keys that walk each way on the map, by its x and then its y: those
       * that walk while answers show too.
       */
      const KEYS: Record<string, string[]> = {
        "0,0": [],
        "1,0": ["KeyD", "KeyS"],
        "-1,0": ["KeyA", "KeyW"],
        "0,1": ["KeyA", "KeyS"],
        "0,-1": ["KeyD", "KeyW"],
        "1,1": ["KeyS"],
        "-1,-1": ["KeyW"],
        "1,-1": ["KeyD"],
        "-1,1": ["KeyA"],
      }
      /** Where they were last, and the step from which they have been there. */
      let still = { x: NaN, y: NaN, since: 0 }
      const started = window.__newGameTestApi!.getState().step
      for (;;) {
        const { players, step } = window.__newGameTestApi!.getState()
        const { place } = players.find(({ id }) => id === playerId)!
        if (place.x !== still.x || place.y !== still.y) {
          still = { ...place, since: step }
        } else if (isStraight && held.length > 0 && step > still.since + 10) {
          hold([])
          return false
        } else if (
          step > still.since + stuckSteps ||
          step > started + longest
        ) {
          // Stuck, or going to and fro, and so they would walk until the test
          // times out
          hold([])
          const at = `${place.x}, ${place.y}`
          const to = `${spot.x}, ${spot.y}${hints.length > 0 ? `, to "${hints.join('" or "')}"` : ""}`
          throw new Error(`${playerId} is stuck at ${at} on the way to ${to}`)
        }
        // Along the middle of the room, clear of what stands by its wall.
        const isFar = !isStraight && Math.abs(spot.x - place.x) > 1.5 * tile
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
        if (hint === null && way === "0,0") {
          hold([])
          return true
        }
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
          if (isSaid()) return true
        }
        hold(KEYS[way])
        await nextFrame()
      }
    },
    {
      ...{ spot, hint, tile: CONFIG.unitsPerTile, playerId },
      ...{ aisles: AISLES, isStraight },
      // In seconds of the game, however slow the computer. The longest way
      // across the inn takes less than ten.
      stuckSteps: 10 * CONFIG.stepsPerSecond,
      longest: 60 * CONFIG.stepsPerSecond,
    },
  )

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
/** The door in a room that leads to another. */
const doorBetween = (room: string, to: string) =>
  innWorld.rooms[room].doors.find((door) => door.to.room === to)!

/**
 * In front of the door from one room to another, a tile from its middle, away
 * from its doorway. From there one walks straight through it, to in front of it
 * on the other side.
 */
export const frontOf = (room: string, to: string): Place => {
  const door = doorBetween(room, to)
  const { x, y } = middleOf(door)
  const away = {
    south: { x: 0, y: 1 },
    north: { x: 0, y: -1 },
    east: { x: 1, y: 0 },
    west: { x: -1, y: 0 },
  }[door.facing ?? "south"]
  const { unitsPerTile: tile } = CONFIG
  return { x: x + away.x * tile, y: y + away.y * tile }
}

/** In the hallway, in front of the door of a guest room. */
export const doorOf = (room: string): Place => frontOf("hallway", room)

/** The one that is to be cleaned as a game starts. */
const { fixtures: ROOM_5, litter: LITTER } = innWorld.rooms["room-5"]
export const BED = ROOM_5.find(({ type }) => type === "bed")!
/** On the floor at the foot of the bed. */
export const BY_BED = {
  x: BED.x + BED.width / 2,
  y: BED.y + BED.height + 0.5 * CONFIG.unitsPerTile,
}

/** Picks up a thing from the floor of room 5, where they are, into their hands. */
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
    .poll(async () => (await getState(page)).litter[thing.id].kind)
    .not.toBe("floor")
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

const isIn = (page: Page, room: string, playerId: string) =>
  expect.poll(() => getRoom(page, playerId)).toBe(room)

/**
 * From one room into the next: up to the door, opening it if it is closed, and
 * straight through to in front of it on the other side. It is left open.
 *
 * Window 2 shows a door as window 1 last said it was. So a press there on one
 * that looks closed may close it, if someone has just opened it, or someone may
 * close it on them as they go. Then they go back to it and try again.
 */
export const goThrough = async (
  page: Page,
  room: string,
  to: string,
  playerId = "p1",
) => {
  await isIn(page, room, playerId)
  const { id } = doorBetween(room, to)
  const isOpen = async () => (await getState(page)).doors[id]
  for (let tries = 0; ; tries += 1) {
    expect(tries, `tries to go through the door to the ${to}`).toBeLessThan(4)
    await walkTo(page, frontOf(room, to), null, playerId)
    if (!(await isOpen())) {
      // Someone else may open it meanwhile, going the same way.
      const either = ["Open the door", "Close the door"]
      await walkTo(page, frontOf(room, to), either, playerId)
      if (!(await isOpen())) await page.keyboard.press("e")
      const opened = await expect
        .poll(isOpen, { timeout: 3000 })
        .toBe(true)
        .then(() => true)
        .catch(() => false)
      if (!opened) continue
    }
    if (await walkTo(page, frontOf(to, room), null, playerId, true)) break
  }
  await isIn(page, to, playerId)
}

/** From where a new game starts, by the manager's bed, out behind the desk. */
export const goToLobby = (page: Page, playerId = "p1") =>
  goThrough(page, "manager-room", "lobby", playerId)

/**
 * A guest at the desk asks whoever comes by first, for a room or to check out, and
 * a door can't be opened while they do. So if they ask this player, they say
 * they'll be right with them, as soon as the guest speaks, and the guest waits to
 * be talked to. The first guest is only told that their room is to be cleaned, once
 * they have asked, and one who checks out is thanked by itself. Then the next one at the desk may ask.
 */
const answerIfAsked = async (page: Page, playerId: string) => {
  const talkOf = async () =>
    (await getState(page)).players.find(({ id }) => id === playerId)?.talk
  const isAsked = await expect
    .poll(async () => (await talkOf())?.line ?? null, { timeout: 1000 })
    .toMatch(/^(needsRoom|checksOut)/)
    .then(() => true)
    .catch(() => false)
  if (!isAsked) return
  // A second window may not know of the talk yet, and does nothing with Q then.
  const sayLater = async () => {
    const isFirst = (await talkOf())?.guest === FIRST_GUEST
    await page.keyboard.press(isFirst ? "1" : "q")
    return talkOf()
  }
  await expect.poll(sayLater, { timeout: 15_000 }).toBeUndefined()
  await answerIfAsked(page, playerId)
}

/** From where a new game starts, through the lobby, out to the hallway. */
export const goToHallway = async (page: Page, playerId = "p1") => {
  await goToLobby(page, playerId)
  await goAroundDesk(page, playerId)
  await goPastGuest(page, playerId)
}

/** In the middle of the way between the desk and the seats, above the hallway's door. */
const aboveSeats = (): Place => {
  const { furniture } = innWorld.rooms.lobby
  const desk = furniture.find(({ kind }) => kind === "desk")!
  const seats = furniture.filter(
    ({ kind }) => kind === "settee" || kind === "armchair",
  )
  const top = Math.min(...seats.map(({ y }) => y))
  return {
    x: frontOf("lobby", "hallway").x,
    y: Math.round((desk.y + desk.height + top) / 2),
  }
}

/** From the front of the desk out to the hallway, whatever the guest asks. */
export const goPastGuest = async (page: Page, playerId = "p1") => {
  // Clear of the armchairs, as `walkTo` keeps only roughly to its way.
  await walkTo(page, aboveSeats(), null, playerId)
  // In front of the door, the guest at the desk can hear them.
  await walkTo(page, frontOf("lobby", "hallway"), null, playerId)
  await answerIfAsked(page, playerId)
  await goOutToHallway(page, playerId)
}

/** From the front of the desk, out to the hallway. */
export const goOutToHallway = (page: Page, playerId = "p1") =>
  goThrough(page, "lobby", "hallway", playerId)

const words = createWords("en")
/** What the hint says of a guest room's key, by how it names the room. */
const hintOf = (kind: "takeKey" | "returnKey", room: string) =>
  words.tap({
    kind,
    room: innWorld.guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })

/**
 * From behind the front desk, to a key on the wall, and takes it. Window 1 may still have
 * a player of window 2 out of reach as they press, and then they try again.
 */
export const takeKey = async (page: Page, room: string, playerId = "p1") => {
  const isTaken = page.getByText(hintOf("returnKey", room))
  await expect(async () => {
    if (!(await isTaken.isVisible())) {
      await walkUpTo(page, hookOf(room), hintOf("takeKey", room), playerId)
      await page.keyboard.press("e")
    }
    await expect(isTaken).toBeVisible({ timeout: 3000 })
  }).toPass({ timeout: 30_000 })
}

/** From the hallway, into a guest room. */
export const goIntoRoom = (page: Page, room: string, playerId = "p1") =>
  goThrough(page, "hallway", room, playerId)
