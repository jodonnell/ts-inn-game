import { PCFShadowMap, WebGLRenderer } from "three"
import type { World } from "@/src/sim/world"
import { aimCamera, createCamera, type View, type WindowSize } from "./camera"
import type { Frame } from "./frame"
import { createInnScene } from "./innScene"
import { viewFrom } from "./view"

/** More pixels than this to a CSS pixel can't be told apart. */
const SHARPEST = 2
/** As many as a 4K screen has. */
const MOST_PIXELS = 3840 * 2160

/** How many pixels to draw for each CSS pixel, on a screen that has so many. */
export const pixelRatioFor = ({ width, height }: WindowSize, screen: number) =>
  Math.min(screen, SHARPEST, Math.sqrt(MOST_PIXELS / (width * height)))

/** A picture of the game that was drawn. */
export type Picture = Readonly<{
  frame: Frame
  /** How it was seen: see `toScreen`. */
  view: View
}>

type Options = Readonly<{
  world: World
  /** Whose room is shown. */
  playerId: string
  getFrame: () => Frame
  /** The canvas goes in here. */
  container: HTMLElement
  /**
   * Called right after each drawing, for anything over it to move along at
   * once. It is null while the player isn't in the game, as nothing is seen then.
   */
  onDraw?: (picture: Picture | null) => void
}>

const startRenderer = (canvas: HTMLCanvasElement) => {
  try {
    return new WebGLRenderer({ canvas, antialias: true })
  } catch {
    // three.js has put the reason on the console.
    return null
  }
}

/**
 * Draws the game over the whole window, under the rest of the page, until it is
 * disposed of. It is null if the browser can't draw in 3D.
 */
export const createGameView = ({
  world,
  playerId,
  getFrame,
  container,
  onDraw,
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

  const inn = createInnScene(world)
  const camera = createCamera()
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  /** The size of the picture. */
  let size = { width: 0, height: 0, ratio: 0 }

  const fitWindow = () => {
    // A minimised window can have no size.
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const ratio = pixelRatioFor({ width, height }, window.devicePixelRatio)
    if (
      width !== size.width ||
      height !== size.height ||
      ratio !== size.ratio
    ) {
      size = { width, height, ratio }
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
    }
  }
  const draw = () => {
    fitWindow()
    const frame = getFrame()
    const place = inn.show(frame, playerId, motion.matches)
    const view = place && viewFrom(world, place, size)
    if (view) aimCamera(camera, view)
    renderer.render(inn.scene, camera)
    onDraw?.(view ? { frame, view } : null)
  }
  /**
   * Has the graphics card take in every shape and shader now, and not in the
   * middle of the game, where it would be felt.
   */
  const takeIn = () => {
    inn.showEverything()
    renderer.render(inn.scene, camera)
    // Over that at once, so it is never seen.
    draw()
  }
  takeIn()
  // After the card was lost, as when a laptop changes to its other one. It comes
  // after three.js's own listener, which starts the renderer again.
  canvas.addEventListener("webglcontextrestored", takeIn)

  let nextFrame = 0
  const onFrame = () => {
    nextFrame = requestAnimationFrame(onFrame)
    draw()
  }
  nextFrame = requestAnimationFrame(onFrame)

  return {
    dispose() {
      cancelAnimationFrame(nextFrame)
      canvas.removeEventListener("webglcontextrestored", takeIn)
      inn.dispose()
      renderer.dispose()
      // Browsers allow only a few at once, and are slow to give them back.
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
