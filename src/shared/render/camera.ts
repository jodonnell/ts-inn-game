import { OrthographicCamera } from "three"
import type { SpacePoint } from "./space"

/*
 * The camera looks at the inn from the south-east, down at 30 degrees, with no
 * perspective: things are the same size near and far. So up the screen is
 * north-west on the map, and a square tile looks twice as wide as it is tall.
 */

const PITCH = Math.PI / 6

/**
 * How far something a tile tall hides the floor behind it, in tiles to the west
 * and as many to the north.
 */
export const HIDDEN_PER_HEIGHT = Math.SQRT1_2 / Math.tan(PITCH)

/** A point on the screen, x to the right and y down. */
export type ScreenPoint = Readonly<{ x: number; y: number }>

export type WindowSize = Readonly<{ width: number; height: number }>

/** What the camera shows in a window of this size, in CSS pixels. */
export type View = WindowSize &
  Readonly<{
    pixelsPerTile: number
    /** What is in the middle of the window, as `flatten` gives it. */
    centre: ScreenPoint
  }>

/** A point as the camera sees it, in tiles across the screen. */
export const flatten = ({ x, y, z }: SpacePoint): ScreenPoint => ({
  x: (x - z) * Math.SQRT1_2,
  y: (x + z) * Math.SQRT1_2 * Math.sin(PITCH) - y * Math.cos(PITCH),
})

/** Where a point is in the window, in CSS pixels from its top left corner. */
export const toScreen = (view: View, point: SpacePoint): ScreenPoint => {
  const { x, y } = flatten(point)
  return {
    x: view.width / 2 + (x - view.centre.x) * view.pixelsPerTile,
    y: view.height / 2 + (y - view.centre.y) * view.pixelsPerTile,
  }
}

/** In tiles from the map's corner: far enough for any room near that to be in front. */
const CAMERA_DISTANCE = 100
/** How many tiles it goes back at a time, for what is further down the map */
const STEP_BACK = 50

/** Which way it stands from what it looks at */
const TOWARDS = {
  x: Math.cos(PITCH) * Math.SQRT1_2,
  y: Math.sin(PITCH),
  z: Math.cos(PITCH) * Math.SQRT1_2,
}
const standBack = (camera: OrthographicCamera, distance: number) => {
  const { x, y, z } = TOWARDS
  camera.position.set(x, y, z).multiplyScalar(distance)
}

/** The camera to draw with. Aim it before every drawing. */
export const createCamera = (): OrthographicCamera => {
  const camera = new OrthographicCamera()
  camera.near = 1
  camera.far = CAMERA_DISTANCE * 2
  standBack(camera, CAMERA_DISTANCE)
  camera.lookAt(0, 0, 0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}

/**
 * Makes the camera show exactly this view. It never turns for it, and only moves straight
 * back, which can't be seen, for all of a floor that is far down the map to be before it.
 */
export const aimCamera = (camera: OrthographicCamera, view: View) => {
  const { centre, pixelsPerTile } = view
  const halfWidth = view.width / 2 / pixelsPerTile
  const halfHeight = view.height / 2 / pixelsPerTile
  camera.left = centre.x - halfWidth
  camera.right = centre.x + halfWidth
  camera.top = halfHeight - centre.y
  camera.bottom = -halfHeight - centre.y
  // How far the middle of the picture is from the map's corner, towards the camera
  const near = centre.y / Math.tan(PITCH)
  const steps = Math.max(0, Math.ceil(near / STEP_BACK) - 1)
  standBack(camera, CAMERA_DISTANCE + steps * STEP_BACK)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
}
