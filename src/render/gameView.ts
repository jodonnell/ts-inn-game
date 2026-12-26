import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three"
import { CONFIG } from "@/src/sim/config"
import { watchedAt } from "@/src/sim/lookingOut"
import { isCutToBlack } from "@/src/sim/ending"
import { roomsInView } from "@/src/sim/doors"
import type { GameState } from "@/src/sim/state"
import { withFriends } from "@/src/sim/surpriseParty"
import { asSeen, type WithOthers } from "@/src/sim/uproar"
import { roomAt, type Point, type World } from "@/src/sim/world"
import { comingInn, inOneWorld, worldOf } from "@/src/sim/wings"
import { aimCamera, createCamera, type View, type WindowSize } from "./camera"
import { createCloseUp, talkIn } from "./closeUp"
import type { IsRung } from "./deskBell"
import { createFinish, EXPOSURE } from "./finish"
import type { Frame } from "./frame"
import {
  createInnScene,
  type DoorCards,
  type InnScene,
  type RoomNames,
} from "./innScene"
import type { MoreView, Stage } from "./stage"
import { asSeenOnStairs, groundAt, shiftOnStairs } from "./stairs"
import { openingAt } from "./opening"
import {
  createQualityWatch,
  isDrawnBySoftware,
  PLAINEST,
  QUALITY_STEPS,
} from "./quality"
import {
  bangedAt,
  createGlide,
  createZoomEase,
  shakeAt,
  viewFrom,
} from "./view"

/** More pixels than this to a CSS pixel can't be told apart. */
const SHARPEST = 2

/** As many as a 4K screen has. */
const MOST_PIXELS = 3840 * 2160

/**
 * How many pixels to draw for each CSS pixel, on a screen that has so many. More
 * than two can't be told apart, and a lower quality asks for fewer.
 */
export const pixelRatioFor = (
  { width, height }: WindowSize,
  screen: number,
  most = SHARPEST,
) => Math.min(screen, most, Math.sqrt(MOST_PIXELS / (width * height)))

/** A picture of the game that was drawn. */
export type Picture = Readonly<{
  frame: Frame
  /** How it was seen: see `toScreen`. */
  view: View
  /** How many tiles over the floor one stands in a place: more or less than none on stairs. */
  groundAt?: (place: Point) => number
}>

type Options = Readonly<{
  world: World
  /** Whose room is shown. */
  playerId: string
  getFrame: () => Frame
  /** How many times as large as usual to draw everything. Without it, once. */
  getZoom?: () => number
  /** The canvas goes in here. */
  container: HTMLElement
  /**
   * Called right after each drawing, for anything over it to move along at
   * once. It is null while the player isn't in the game, as nothing is seen then.
   */
  onDraw?: (picture: Picture | null) => void
  /**
   * Which of `QUALITY_STEPS` to stay at. Without it, it starts with everything
   * and goes by how long frames take.
   */
  quality?: number
  /** For the signs of rooms. */
  roomNames?: RoomNames
  /** What the cards on the doors of guest rooms say. */
  doorCards?: DoorCards
  /** Whether the bell of the desk has rung, for it to shake. */
  isBellRung?: IsRung
  /** Called over and over while the inn is built, which holds up the window for long. */
  stillHere?: () => void
  /** Whether it can be seen now. It isn't drawn while something else is shown instead. */
  isShown?: () => boolean
  /** Who and what else is in the inn, if there is more to the game than that. */
  withOthers?: WithOthers
  more?: readonly ((stage: Stage) => MoreView)[]
  /** What to draw, if it isn't the game: see `poseLineUp.ts`. */
  createScene?: (world: World) => InnScene
}>

const startRenderer = (canvas: HTMLCanvasElement) => {
  try {
    // The finish smooths the edges, so the canvas needn't.
    return new WebGLRenderer({ canvas, antialias: false })
  } catch {
    // three.js has put the reason on the console.
    return null
  }
}

/** Whether there is no graphics card, as in browser tests. */
const isWithoutCard = (renderer: WebGLRenderer) => {
  const gl = renderer.getContext()
  const names = gl.getExtension("WEBGL_debug_renderer_info")
  const name: unknown = gl.getParameter(
    names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
  )
  return isDrawnBySoftware(String(name))
}

/** For how long an inn to come is built with each picture, in ms, but for a bit that takes longer. */
const PREPARING_MS = 4

const NO_SHAKE = { x: 0, y: 0 }
const shakeIn = ({ current, alpha }: Frame) => {
  const banged = bangedAt(current)
  if (banged === null) return NO_SHAKE
  return shakeAt((current.step - banged + alpha) / CONFIG.stepsPerSecond)
}

/**
 * Draws the game over the whole window, under the rest of the page, until it is
 * disposed of. It is null if the browser can't draw in 3D.
 */
export const createGameView = ({
  world: base,
  playerId,
  getFrame,
  getZoom = () => 1,
  container,
  onDraw,
  quality,
  roomNames,
  doorCards,
  isBellRung,
  stillHere = () => {},
  isShown = () => true,
  withOthers,
  more,
  createScene = (inn) =>
    createInnScene(
      ...([inn, CONFIG, roomNames, doorCards, undefined, isBellRung] as const),
      stillHere,
      more,
    ),
}: Options): Readonly<{ dispose: () => void }> | null => {
  const canvas = document.createElement("canvas")
  const renderer = startRenderer(canvas)
  if (!renderer) return null
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "-1",
  })
  container.append(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  // See `drawScene`.
  renderer.shadowMap.autoUpdate = false

  /** The inn as it is now: see wings.ts in src/sim. */
  let world = worldOf(base, getFrame().current)
  const inn = createScene(world)
  const camera = createCamera()
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const watch = createQualityWatch()
  /** The only step it is ever drawn at, if there is one. */
  const onlyStep = quality ?? (isWithoutCard(renderer) ? PLAINEST : undefined)
  /** What is done to every picture but the plainest. */
  const finish =
    onlyStep === PLAINEST
      ? undefined
      : createFinish(renderer, inn.scene, camera)
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = EXPOSURE
  /** Nothing of the picture before can be used again. */
  let anew = true
  let shadowsNext = true
  let step = -1
  const goTo = (next: number) => {
    if (next === step) return
    step = next
    anew = true
    finish?.setQuality(QUALITY_STEPS[step])
    inn.setQuality(QUALITY_STEPS[step])
  }
  goTo(onlyStep ?? 0)
  /** The size of the picture. */
  let size = { width: 0, height: 0, ratio: 0 }

  const resize = (next: typeof size) => {
    const { width, height, ratio } = (size = next)
    anew = true
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    finish?.setSize(Math.floor(width * ratio), Math.floor(height * ratio))
  }
  const fitWindow = () => {
    // A minimised window can have no size.
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const ratio = pixelRatioFor(
      { width, height },
      window.devicePixelRatio,
      QUALITY_STEPS[step].ratio,
    )
    if (
      width !== size.width ||
      height !== size.height ||
      ratio !== size.ratio
    ) {
      resize({ width, height, ratio })
    }
  }
  /**
   * Shadows and the glow take turns, and each frame then has less to do. That
   * can't be seen while all stands still or only others walk. While the player
   * walks, or the camera moves, both are new: they would tremble behind it.
   */
  const drawScene = () => {
    const shadows = anew || shadowsNext
    renderer.shadowMap.needsUpdate = shadows
    if (finish && !QUALITY_STEPS[step].plain) finish.render(anew || !shadows)
    else renderer.render(inn.scene, camera)
    shadowsNext = !shadows
    anew = false
  }
  let room: string | undefined
  /** Where the player and the middle of the last picture were, and its zoom. */
  let before: readonly number[] = []
  const glide = createGlide((from, to) => shiftOnStairs(world, from, to))
  const easeZoom = createZoomEase()
  const closeUp = createCloseUp()
  /** The rooms that the player sees from where they are. */
  const roomsShownTo = ({ players, doors }: GameState) => {
    const own = players.find(({ id }) => id === playerId)
    return own ? roomsInView(world, doors, roomAt(world, own.place)) : []
  }
  /** `at` is when it is drawn, in ms. */
  const drawNow = (at = performance.now()) => {
    fitWindow()
    const { frame: given } = inOneWorld(base, getFrame())
    const shown = roomsShownTo(given.current)
    const [previous, current] = [given.previous, given.current].map((state) =>
      asSeenOnStairs(
        world,
        withFriends(asSeen(world, state, CONFIG, withOthers)),
        shown,
      ),
    )
    const frame: Frame =
      current === given.current ? given : { ...given, previous, current }
    const { players } = frame.current
    const isCalm = motion.matches
    const own =
      watchedAt(world, frame.current, frame.alpha, isCalm, CONFIG) ??
      players.find(({ id }) => id === playerId)?.place
    const now = own && roomAt(world, own)
    if (now !== room) anew = true
    room = now
    const seen = isCutToBlack(frame.current)
      ? 0
      : openingAt(frame.current, frame.alpha).seen
    // Over the finished picture, so that nothing in it can shine through.
    canvas.style.filter = seen < 1 ? `brightness(${seen})` : ""
    const place = inn.show(frame, playerId, motion.matches)
    const zoom = easeZoom(getZoom(), at / 1000, motion.matches)
    const view =
      place &&
      closeUp(
        glide(
          viewFrom(world, place, size, zoom),
          ...([roomAt(world, place), at / 1000, motion.matches] as const),
        ),
        ...([talkIn(world, frame, playerId), at / 1000] as const),
        motion.matches,
      )
    const { x, y } = motion.matches ? NO_SHAKE : shakeIn(frame)
    if (view)
      aimCamera(camera, {
        ...view,
        centre: { x: view.centre.x + x, y: view.centre.y + y },
      })
    const spots = view
      ? [place.x, place.y, view.centre.x, view.centre.y, view.pixelsPerTile]
      : []
    if (spots.some((spot, index) => spot !== before[index])) anew = true
    before = spots
    drawScene()
    onDraw?.(
      view ? { frame, view, groundAt: (at) => groundAt(world, at) } : null,
    )
  }
  /**
   * Has the graphics card take in every shape and shader now, and not in the
   * middle of the game, where it would be felt.
   */
  const takeIn = () => {
    // Only a dot of it, as the shapes and shaders are what takes time.
    // As it may be drawn later too, whatever it is drawn at now. The steps in
    // between need nothing that the first doesn't have.
    const now = step
    const steps = onlyStep === undefined ? [PLAINEST, 0] : [onlyStep]
    for (const each of steps) {
      stillHere()
      goTo(each)
      resize({ width: 1, height: 1, ratio: 1 })
      inn.showEverything()
      drawScene()
    }
    stillHere()
    goTo(now)
    // Over that at once, so it is never seen.
    drawNow()
  }
  /**
   * Gets the inn ready that this one will be once a wing opens, a bit with each picture, so
   * that none waits for it then. That is known for days, and it takes some seconds.
   */
  const prepare = () => {
    const next = comingInn(base, getFrame().current)
    if (!next) return
    const since = performance.now()
    let isBuilding = true
    while (isBuilding && performance.now() - since < PREPARING_MS)
      isBuilding = inn.prepare(next) === "building"
  }
  /** Does all of it now, while the game is loading. */
  const prepareAll = () => {
    const next = comingInn(base, getFrame().current)
    let isReady = !next
    while (next && !isReady) isReady = inn.prepare(next) === "ready"
  }
  const draw = (at: number) => {
    const next = worldOf(base, getFrame().current)
    if (next === world) prepare()
    else {
      world = next
      inn.growTo(next)
      anew = true
    }
    drawNow(at)
  }
  prepareAll()
  takeIn()
  // After the card was lost, as when a laptop changes to its other one. It comes
  // after three.js's own listener, which starts the renderer again.
  canvas.addEventListener("webglcontextrestored", takeIn)

  let nextFrame = 0
  const onFrame = (now: number) => {
    nextFrame = requestAnimationFrame(onFrame)
    if (!isShown()) return
    if (onlyStep === undefined) {
      const { players } = getFrame().current
      const place = players.find(({ id }) => id === playerId)?.place
      const room = place ? roomAt(world, place) : ""
      goTo(watch.frame(now, room, window.devicePixelRatio))
    }
    draw(now)
  }
  nextFrame = requestAnimationFrame(onFrame)

  return {
    dispose() {
      cancelAnimationFrame(nextFrame)
      canvas.removeEventListener("webglcontextrestored", takeIn)
      finish?.dispose()
      inn.dispose()
      renderer.dispose()
      // Browsers allow only a few at once, and are slow to give them back.
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
