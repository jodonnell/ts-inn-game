import { worldOf } from "@/src/sim/wings"
import { toScreen } from "@/src/shared/render/camera"
import { PLAINEST } from "@/src/shared/render/quality"
import type { SpacePoint } from "@/src/shared/render/space"
import { GLIDE_SECONDS, viewFrom } from "@/src/render/view"
import type { openingOf } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../../test/quietInn"
import { type GameState } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import type { Page } from "@playwright/test"
import { mustBeDrawn } from "./drawing"
import { pixelsOf, spotIn } from "./newGame"
import { busyMorning } from "../../test/sim/busyMorning"

/*
 * Draws the inn at any moment without a game, for tests of what it looks like.
 */

const SIZE = { width: 800, height: 500 }

/** What `showInn` leaves in the page. */
type Shown = {
  quality: number
  isGood: boolean
  state: GameState
  room: string
  /** How far its clock is ahead of the page's. */
  ahead: number
  drawNext: () => Promise<void>
  /** Draws it once more, and gives the bytes of its pixels in base 64. */
  read: () => Promise<string>
  dispose: () => void
}

/** Every kind of light and the glow, but no shade in the corners. */
export const ALL_LIGHT = PLAINEST - 1

/** As the game starts, in a storm. */
export const DAWN = 5 + 32 / 60
/** The night after, when it still goes on. */
export const STORMY_NIGHT = 23.5
/** The day after, when there is none. */
export const CALM_DAWN = 24 + DAWN
export const MIDDAY = 24 + 12.5
export const NIGHT = 24 + STORMY_NIGHT

/** The step of the game it is so many hours after its first midnight. */
export const stepAt = (hour: number) => {
  const { startMinute, stepsPerDay } = CONFIG
  const day = 24 * 60
  const minutes = hour * 60 - startMinute
  return Math.round((minutes * stepsPerDay) / day)
}

/** A point in a room, from its top left corner in tiles, in the inn's space. */
export const inRoomSpace = (room: string, point: SpacePoint): SpacePoint => {
  const { x, y } = innWorld.rooms[room]
  const { unitsPerTile } = CONFIG
  return {
    ...point,
    x: x / unitsPerTile + point.x,
    z: y / unitsPerTile + point.z,
  }
}

/**
 * Past the door of Room 3, clear of what tests look at there: the hallway is too
 * long to be seen whole, and the view follows the player along it.
 */
export const IN_HALLWAY: Place = {
  ...innWorld.rooms.hallway.markers["room-3-door"],
  x: innWorld.rooms.hallway.markers["room-3-door"].x + 6 * CONFIG.unitsPerTile,
}

/**
 * Near the window at the west end of the hallway, clear of it: the view shows
 * that end of the hallway, from the window to past the door of Room 5.
 */
export const BY_HALLWAY_WINDOW: Place = spotIn("hallway", 6, 9.3)

/** Where the manager comes out, behind the front desk. */
export const BEHIND_DESK: Place =
  innWorld.rooms.lobby.markers["manager-room-door"]

type Opening = ReturnType<typeof openingOf>

/**
 * A spot in the glass of a window, so far along it from one end and so far up
 * it, from 0 to 1, or past it.
 */
export const inGlassOf = (
  { facing, wall, from, to, bottom, top }: Opening,
  along: number,
  up: number,
): SpacePoint => {
  const across = from + (to - from) * along
  const y = bottom + (top - bottom) * up
  return facing === "south"
    ? { x: across, y, z: wall }
    : { x: wall, y, z: across }
}

/** So far out into the room from the wall of a window, along the floor. */
export const awayFrom = (
  { facing }: Opening,
  { x, y, z }: SpacePoint,
  by: number,
): SpacePoint =>
  facing === "south" ? { x, y, z: z + by } : { x: x + by, y, z }

/** A still moment of the inn, with one player, nobody else and clean floors. */
export const momentAt = (
  hour: number,
  place: Place,
  changes: Partial<GameState> = {},
): GameState => ({
  ...busyMorning(innWorld, { seed: 1, players: ["ann"] }),
  players: [{ id: "ann", place }],
  guests: [],
  mud: [],
  step: stepAt(hour),
  ...changes,
})

/** Opens an empty page, with nothing of the game but what is asked for. */
export const openEmptyPage = async (page: Page, size = SIZE) => {
  await page.setViewportSize(size)
  await page.route("**/empty-page", (route) =>
    route.fulfill({ contentType: "text/html", body: "<body></body>" }),
  )
  await page.goto("/empty-page")
}

/**
 * Draws this moment, in place of the one before, in the inn as it is, or with all of
 * it mended if that `isGood`. It takes time only for the
 * first at a quality, as nothing goes on by itself in between.
 */
export const showInn = (
  page: Page,
  state: GameState,
  quality = PLAINEST,
  { isGood = false } = {},
) =>
  page.evaluate(
    async ({ state, quality, isGood, plain, room, glide }) => {
      const inPage = window as unknown as {
        shown?: Shown
        onScreen?: typeof requestAnimationFrame
      }
      if (inPage.shown?.quality === quality && inPage.shown.isGood === isGood) {
        inPage.shown.state = state
        await inPage.shown.drawNext()
        // The view glides into another room: it is drawn once it is there,
        // as if that time had gone by.
        if (inPage.shown.room !== room) {
          inPage.shown.room = room
          inPage.shown.ahead += glide
          await inPage.shown.drawNext()
        }
        // Shadows and the glow take turns: the plainest has neither.
        if (!plain) await inPage.shown.drawNext()
        return
      }
      inPage.shown?.dispose()
      // Vite serves these as they are in the game.
      const load = (path: string) => import(/* @vite-ignore */ path)
      const { createGameView } = await load("/src/render/gameView.ts")
      const { innWorld } = await load("/src/sim/rooms.ts")
      const { createInnScene } = await load("/src/render/innScene.ts")
      const { CONFIG } = await load("/src/sim/config.ts")
      const { GOOD } = await load("/src/render/condition.ts")
      // The browser's own, which the first view has replaced below.
      const onScreen = (inPage.onScreen ??=
        window.requestAnimationFrame.bind(window))
      let next: FrameRequestCallback = () => {}
      window.requestAnimationFrame = (callback) => {
        next = callback
        return 1
      }
      const shown: Shown = {
        ...{ quality, isGood, state, room, ahead: 0 },
        drawNext: () =>
          new Promise((resolve) =>
            onScreen((now) => {
              next(now + shown.ahead)
              resolve()
            }),
          ),
        read: () =>
          new Promise((resolve) =>
            onScreen((now) => {
              next(now + shown.ahead)
              // At once, as the canvas is empty again after this frame.
              const canvas = document.querySelector("canvas")!
              const { width, height } = canvas
              const copy = new OffscreenCanvas(width, height)
              const context = copy.getContext("2d")!
              context.filter = canvas.style.filter || "none"
              context.drawImage(canvas, 0, 0)
              const { data } = context.getImageData(0, 0, width, height)
              const reader = new FileReader()
              reader.onload = () => resolve(String(reader.result).split(",")[1])
              reader.readAsDataURL(new Blob([data]))
            }),
          ),
        dispose: () => view.dispose(),
      }
      const view = createGameView({
        world: innWorld,
        playerId: "ann",
        getFrame: () => ({
          ...{ previous: shown.state, current: shown.state, alpha: 0 },
        }),
        container: document.body,
        quality,
        ...(isGood && {
          createScene: (inn: unknown) =>
            createInnScene(inn, CONFIG, undefined, undefined, () => GOOD),
        }),
      })
      inPage.shown = shown
    },
    {
      ...{ state, quality, isGood, plain: quality === PLAINEST },
      room: roomOfViewer(state),
      glide: GLIDE_SECONDS * 1000 + 100,
    },
  )

/**
 * What `showInn` draws, as the colour of each pixel. It comes straight from the
 * canvas: a screenshot of the page can take very long on a busy computer.
 */
export const getDrawing = async (page: Page) => {
  await mustBeDrawn(page)
  return pixelsOf(
    await page.evaluate(() =>
      (window as unknown as { shown: Shown }).shown.read(),
    ),
  )
}

/** The room of the one it is drawn for, if they are in the game. */
const roomOfViewer = (state: GameState) => {
  const viewer = state.players.find(({ id }) => id === "ann")
  return viewer ? roomAt(worldOf(innWorld, state), viewer.place) : ""
}

export type Seen = Readonly<{ r: number; g: number; b: number; light: number }>

/** Looks at what is drawn now, once for everything that is asked of it. */
export const lookAround = async (page: Page, place: Place, size = SIZE) =>
  lookIn(await getDrawing(page), place, size)

/** The same for a picture there is already. */
export const lookIn = (pixels: number[], place: Place, size = SIZE) => {
  const view = viewFrom(innWorld, place, size)
  /** The mean colour of the pixels up to `reach` from here. */
  const around = (x: number, y: number, reach: number): Seen => {
    // Past an edge it would see the other side, or nothing.
    const isInside = (at: number, length: number) =>
      Math.round(at) >= reach && Math.round(at) < length - reach
    if (!isInside(x, size.width) || !isInside(y, size.height)) {
      throw new Error(`${x}, ${y} is outside the window`)
    }
    const sum = [0, 0, 0]
    for (let down = -reach; down <= reach; down += 1) {
      for (let right = -reach; right <= reach; right += 1) {
        const at = (Math.round(y) + down) * size.width + Math.round(x) + right
        partsOf(pixels[at]).forEach((part, i) => {
          sum[i] += part
        })
      }
    }
    const [r, g, b] = sum.map((each) => each / (2 * reach + 1) ** 2)
    return { r, g, b, light: 0.2126 * r + 0.7152 * g + 0.0722 * b }
  }
  const lightAt = (x: number, y: number) => around(x, y, 0).light
  return {
    /**
     * How dotted lines that run east are on the floor between two spots: how
     * much every other pixel differs from the rest, where it is worst. On the
     * screen such a line goes down one pixel for every two to the right.
     */
    dotsBetween(from: SpacePoint, to: SpacePoint) {
      const [start, end] = [toScreen(view, from), toScreen(view, to)]
      const [left, top] = [Math.round(start.x), Math.ceil(start.y)]
      const slope = (end.x - start.x) / (end.y - start.y)
      const rows = Array.from({ length: Math.floor(end.y - top) }, (_, i) => i)
      const length = 16
      return Math.max(
        ...rows.map((row) => {
          let dots = 0
          for (let i = 0; i < length; i += 1) {
            const [x, y] = [
              left + Math.round(row * slope) + 2 * i,
              top + row + i,
            ]
            const on = lightAt(x, y) + lightAt(x + 2, y + 1)
            // Here the line goes between two pixels.
            const between = lightAt(x + 1, y) + lightAt(x + 1, y + 1)
            dots += (between - on) / 2 / length
          }
          return Math.abs(dots)
        }),
      )
    },
    /** The colour seen at a point in the room, the mean of a few pixels. */
    at(point: SpacePoint) {
      const { x, y } = toScreen(view, point)
      return around(x, y, 2)
    },
    /** How bright each pixel is on the straight line between two points. */
    along(from: SpacePoint, to: SpacePoint) {
      const [start, end] = [toScreen(view, from), toScreen(view, to)]
      const [right, down] = [end.x - start.x, end.y - start.y]
      const steps = Math.ceil(Math.max(Math.abs(right), Math.abs(down)))
      return Array.from({ length: steps + 1 }, (_, i) => {
        const share = i / steps
        const { x, y } = start
        return around(x + right * share, y + down * share, 0).light
      })
    },
  }
}

/** The colours seen at these points in the room. */
export const lookAt = async (
  page: Page,
  place: Place,
  points: readonly SpacePoint[],
): Promise<Seen[]> => points.map((await lookAround(page, place)).at)

/** A colour as eyes see it (CIE L*a*b*). */
const toLab = (color: readonly number[]) => {
  const [r, g, b] = color.map((each) => {
    const part = each / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  const [x, y, z] = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089,
  ].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116))
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

const distanceBetween = (one: readonly number[], other: readonly number[]) => {
  const [a, b] = [toLab(one), toLab(other)]
  return Math.hypot(...a.map((each, i) => each - b[i]))
}
/** How far apart two colours are, as eyes see them. */
export const contrastOf = (one: Seen, other: Seen) =>
  distanceBetween([one.r, one.g, one.b], [other.r, other.g, other.b])

const partsOf = (color: number) =>
  [0, 8, 16].map((bits) => (color >> bits) & 0xff)

/**
 * How much two pictures differ around a point in the room: the mean distance
 * between their colours, of the pixels that aren't as good as the same. `reach`
 * is how many pixels away from it they are at most.
 */
export const contrastAround = (
  one: number[],
  other: number[],
  place: Place,
  point: SpacePoint,
  reach = 14,
) => {
  const { x, y } = toScreen(viewFrom(innWorld, place, SIZE), point)
  const distances: number[] = []
  for (let down = -reach; down <= reach; down += 1) {
    for (let right = -reach; right <= reach; right += 1) {
      const at = (Math.round(y) + down) * SIZE.width + Math.round(x) + right
      const distance = distanceBetween(partsOf(one[at]), partsOf(other[at]))
      if (distance > 2) distances.push(distance)
    }
  }
  if (distances.length < 20) return 0
  return distances.reduce((sum, each) => sum + each, 0) / distances.length
}
