import {
  DirectionalLight,
  Group,
  HemisphereLight,
  PointLight,
  ShaderChunk,
  type Material,
} from "three"
import type { Floor, Lamp, RoomMap } from "@/src/sim/world"
import type { Daylight } from "./daylight"
import { LAMPLIGHT } from "./shine"
import { toSpace } from "./space"
import { lampSpots, openingOf } from "./wallThings"
import { createWindowLight } from "./windowLight"

/*
 * The lights of the room that is shown. There is one set of them for the whole
 * inn, which moves to each room: three.js makes every shader for a number of
 * lights, so one more or less in the middle of the game would be felt.
 */

/** On top of the first layer, for what casts a shadow in light from windows. */
const IN_WINDOW_LIGHT = 1

/** `off` is how far past the bulb it shines from, as the wall would burn out. */
const LAMP = { reach: 8, decay: 1.1, off: 0.3 }
/**
 * What suits the walls: on blue, light must be warmer to look warm at all, and
 * nearly white ones burn out, and hide the lamp, in as much light as others.
 */
const LAMPS_IN: Readonly<
  Record<Floor["kind"], Readonly<{ color: number; strength: number }>>
> = {
  hallway: { color: LAMPLIGHT, strength: 4 },
  bedroom: { color: 0xffba80, strength: 4 },
  bathroom: { color: LAMPLIGHT, strength: 1.5 },
  manager: { color: LAMPLIGHT, strength: 3.5 },
  lobby: { color: LAMPLIGHT, strength: 4 },
}

/** The floor that a lamp hangs over: the edge of it is its wall. */
const floorUnder = ({ floors }: RoomMap, { x, y }: Lamp) =>
  floors.find(
    (floor) =>
      x >= floor.x &&
      x <= floor.x + floor.width &&
      y >= floor.y &&
      y <= floor.y + floor.height,
  )?.kind ?? "hallway"

/** How far the light over the low walls goes for each tile it falls. */
const KEY_SHIFT = { x: 0.6, z: -0.55 }

/**
 * Some of the key light comes from where the camera is, with no shadows, so
 * that the side of people and things that one sees is never dark.
 */
const FILL = { share: 0.6, from: [1, 0.5, 0.8] } as const

export type InnLights = Readonly<{
  group: Group
  /** Has the light of windows fall on everything of this material. */
  light: (material: Material) => void
  /** Moves the lights to this room. */
  moveTo: (room: RoomMap) => void
  follow: (daylight: Daylight) => void
  /** Has only simple light, with no shadows, or all of it again. */
  setPlain: (plain: boolean) => void
  dispose: () => void
}>

/**
 * Has things cast a shadow in the light from windows too. Walls must not, as
 * they are solid where their windows are.
 */
export const shadeWindowLight = (object: {
  layers: { enable(layer: number): void }
}) => object.layers.enable(IN_WINDOW_LIGHT)

/** How many pixels across shadows are worked out with. */
const SHADOW_PIXELS = { key: 1536, sun: 1024 }

/** The sun's and the key light's shadows, sharp at one's feet and softer up. */
const withShadow = (pixels: number, softness: number) => {
  const light = new DirectionalLight()
  light.castShadow = true
  light.shadow.mapSize.set(pixels, pixels)
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 0.025
  light.shadow.radius = softness
  return light
}

export const createLights = (rooms: readonly RoomMap[]): InnLights => {
  const key = withShadow(SHADOW_PIXELS.key, 4)
  const sun = withShadow(SHADOW_PIXELS.sun, 1.5)
  sun.shadow.camera.layers.set(IN_WINDOW_LIGHT)
  const fill = new DirectionalLight()
  fill.position.set(...FILL.from)
  const sky = new HemisphereLight()
  const lamps = Array.from(
    { length: Math.max(...rooms.map((room) => room.lamps.length)) },
    () => new PointLight(LAMPLIGHT, 0, LAMP.reach, LAMP.decay),
  )
  // The order matters: see `SUN_INDEX`.
  const group = new Group().add(
    ...[key, sun, fill, sky, key.target, sun.target, ...lamps],
  )
  const windows = createWindowLight(
    Math.max(...rooms.map((room) => room.windows.length)),
    // Lamps too far from a pixel to light it are skipped.
    ShaderChunk.lights_fragment_begin.replace(
      /(getPointLightInfo\([\s\S]*?)(RE_Direct\( directLight)/,
      "$1if ( directLight.visible ) $2",
    ),
  )

  let middle = { x: 0, z: 0 }
  let reach = 1
  /** How strong each lamp of this room is. */
  let strengths: number[] = []
  const aim = (
    light: DirectionalLight,
    { x, z }: Readonly<{ x: number; z: number }>,
  ) => {
    light.target.position.set(middle.x, 0, middle.z)
    light.position
      .set(-x, 1, -z)
      .setLength(reach * 2)
      .add(light.target.position)
  }

  return {
    group,
    light: windows.light,
    moveTo(room) {
      const edges = room.floors.map((floor) => ({
        start: toSpace(floor),
        end: toSpace({ x: floor.x + floor.width, y: floor.y + floor.height }),
      }))
      const west = Math.min(...edges.map(({ start }) => start.x))
      const east = Math.max(...edges.map(({ end }) => end.x))
      const north = Math.min(...edges.map(({ start }) => start.z))
      const south = Math.max(...edges.map(({ end }) => end.z))
      middle = { x: (west + east) / 2, z: (north + south) / 2 }
      reach = Math.hypot(east - west, south - north) / 2 + 1
      for (const { shadow } of [key, sun]) {
        const { camera } = shadow
        camera.left = camera.bottom = -reach
        camera.right = camera.top = reach
        camera.near = reach * 0.5
        camera.far = reach * 3.5
        camera.updateProjectionMatrix()
      }
      const spots = lampSpots(room)
      const looks = room.lamps.map((lamp) => LAMPS_IN[floorUnder(room, lamp)])
      strengths = looks.map(({ strength }) => strength)
      lamps.forEach((lamp, index) => {
        const spot = spots[index]
        if (spot) {
          const { x, y, z } = spot
          lamp.color.set(looks[index].color)
          const isEast = room.lamps[index].facing === "east"
          lamp.position
            .set(x, y, z)
            .add({ x: isEast ? LAMP.off : 0, y: 0, z: isEast ? 0 : LAMP.off })
        }
      })
      windows.setOpenings(room.windows.map(openingOf))
    },
    follow(daylight) {
      const { shift, sun: shining, key: soft, sky: around } = daylight
      aim(key, KEY_SHIFT)
      aim(sun, shift)
      key.color.copy(soft.color)
      key.intensity = soft.strength
      fill.color.copy(soft.color)
      fill.intensity = soft.strength * FILL.share
      sun.color.copy(shining.color)
      sun.intensity = shining.strength
      sky.color.copy(around.color)
      sky.groundColor.copy(around.ground)
      sky.intensity = around.strength
      lamps.forEach((lamp, index) => {
        lamp.intensity = (strengths[index] ?? 0) * daylight.lamps
      })
      windows.follow(daylight)
    },
    setPlain(plain) {
      key.castShadow = sun.visible = fill.visible = !plain
      windows.setPlain(plain)
    },
    dispose() {
      for (const light of [key, sun, fill, sky, ...lamps]) light.dispose()
    },
  }
}
