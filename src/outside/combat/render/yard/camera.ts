import { OrthographicCamera } from "three"
import type { ScreenPoint, WindowSize } from "@/src/shared/render/camera"
import type { SpacePoint } from "@/src/shared/render/space"

/*
 * The camera of the yard. It looks from the south-east as that of src/shared/render/camera.ts does, but down
 * more steeply: so distances up and across the screen are nearly the same, for aiming.
 */

const PITCH = (50 / 180) * Math.PI
const [SIN, COS] = [Math.sin(PITCH), Math.cos(PITCH)]
const DISTANCE = 60

/** What it shows, in CSS pixels, with a place on the ground in its middle. */
export type YardView = WindowSize &
  Readonly<{
    pixelsPerTile: number
    middle: Readonly<{ x: number; z: number }>
  }>

/** Across and down the screen, in tiles. */
const flatten = ({ x, y, z }: SpacePoint): ScreenPoint => ({
  x: (x - z) * Math.SQRT1_2,
  y: (x + z) * Math.SQRT1_2 * SIN - y * COS,
})

/** Where a point is in the window, from its top left corner. */
export const yardToScreen = (
  { width, height, pixelsPerTile, middle }: YardView,
  point: SpacePoint,
): ScreenPoint => {
  const [at, centre] = [point, { ...middle, y: 0 }].map(flatten)
  return {
    x: width / 2 + (at.x - centre.x) * pixelsPerTile,
    y: height / 2 + (at.y - centre.y) * pixelsPerTile,
  }
}

/** The place so high over the ground that is seen at a spot of the window. */
export const spotIn = (
  { width, height, pixelsPerTile, middle }: YardView,
  { x, y }: ScreenPoint,
  tall = 0,
): SpacePoint => {
  const centre = flatten({ ...middle, y: 0 })
  const across = (x - width / 2) / pixelsPerTile + centre.x
  const down = (y - height / 2) / pixelsPerTile + centre.y
  const both = (down + tall * COS) / (Math.SQRT1_2 * SIN)
  const apart = across / Math.SQRT1_2
  return { x: (both + apart) / 2, y: tall, z: (both - apart) / 2 }
}

export const createYardCamera = () => {
  const camera = new OrthographicCamera()
  camera.near = 1
  camera.far = 2 * DISTANCE
  camera.position.set(COS * Math.SQRT1_2, SIN, COS * Math.SQRT1_2)
  camera.lookAt(0, 0, 0)
  return camera
}

export const aimYardCamera = (
  camera: OrthographicCamera,
  { width, height, pixelsPerTile, middle }: YardView,
) => {
  const [halfWidth, halfHeight] = [width, height].map(
    (each) => each / 2 / pixelsPerTile,
  )
  Object.assign(camera, {
    ...{ left: -halfWidth, right: halfWidth },
    ...{ top: halfHeight, bottom: -halfHeight },
  })
  camera.position.set(
    middle.x + COS * Math.SQRT1_2 * DISTANCE,
    SIN * DISTANCE,
    middle.z + COS * Math.SQRT1_2 * DISTANCE,
  )
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
}
