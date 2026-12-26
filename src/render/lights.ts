import {
  type Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  PointLight,
  ShaderChunk,
  Vector4,
  type Material,
} from "three"
import type { Floor, RoomMap } from "@/src/sim/world"
import { CONFIG } from "@/src/sim/config"
import { areaOf, around, floorBefore, inset, middleOf } from "./areas"
import type { Daylight } from "./daylight"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"
import { EVERYWHERE, isWithin, LAMPLIGHT, type Circle } from "./shine"
import type { SpacePoint } from "@/src/shared/render/space"
import { depthOf } from "./stairs"
import { lampSpots, openingOf } from "./windowsAndLamps"
import { createWindowLight } from "./windowLight"

/*
 * The lights of the rooms that are shown. There is one set of them for the
 * whole inn, which moves to the rooms in view: three.js makes every shader for
 * a number of lights, so one more or less in the middle of the game would be
 * felt. Each lamp and window lights only its own room, as walls cast no
 * shadow of a lamp.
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
  kitchen: { color: LAMPLIGHT, strength: 3 },
  passage: { color: LAMPLIGHT, strength: 3.5 },
  bar: { color: 0xffb877, strength: 4.6 },
  cellar: { color: LAMPLIGHT, strength: 12 },
  // A gas lamp in the open, with nothing near it to light
  street: { color: 0xffc98a, strength: 6 },
}

/** What falls through the open door of a room that lies lower, right behind that. */
const FALLS_IN = { color: LAMPLIGHT, strength: 9, up: 1.25, before: 0.45 }
/** How much of the light is gone at the bottom of it, for who looks down from above. */
const GLOOM = 0.88

const sum = (counts: readonly number[]) =>
  counts.reduce((total, count) => total + count, 0)

/** How far the light over the low walls goes for each tile it falls. */
const KEY_SHIFT = { x: 0.6, z: -0.55 }

/**
 * Some of the key light comes from where the camera is, with no shadows, so
 * that the side of people and things that one sees is never dark.
 */
const FILL = { share: 0.6, from: [1, 0.5, 0.8] } as const

/** A light that isn't one of the lamps, in a room in view. */
export type Glow = Readonly<{
  at: SpacePoint
  room: RoomMap
  color: number
  strength: number
  /** How far it goes, in tiles. */
  reach: number
}>

export type InnLights = Readonly<{
  group: Group
  /**
   * Has the light of windows fall on everything of this material: of a room
   * if it is only in that one, and otherwise of the room each place of it is in.
   */
  light: (material: Material, room?: RoomMap) => void
  /**
   * Moves the lights to these rooms. Shadows are only worked out in the first:
   * past it, nothing is shaded.
   */
  moveTo: (rooms: readonly RoomMap[]) => void
  /**
   * Lamps are only on within the circle, if there is one. `above` is how far one looks down
   * into a room that lies lower than its door, from 0 for who is in it to 1.
   */
  follow: (daylight: Daylight, within?: Circle, above?: number) => void
  /** Has light fall into such a room as far as its door is open. To be told after `follow`. */
  openTo: (openOf: (door: string) => number) => void
  /** Has light of this colour come in by the window whose middle is here: see windowLight.ts. */
  shineIn: (middle: SpacePoint, color: Color) => void
  /**
   * Has the lamps shine as these for as long as they are off, until this is called with
   * none. The first count most, if there are more than lamps.
   */
  carry: (glows: readonly Glow[]) => void
  /** Has it dark in these rooms, for those who sleep there, and nowhere else. */
  darken: (rooms: readonly RoomMap[]) => void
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

/**
 * How much of its light is left in a room that people sleep in, besides its lamps,
 * which are off: enough to see them by, and bluer than by day.
 */
const DARK = [0.35, 0.42, 0.62] as const
/** Up to the middle of its walls: the other side of them is another room's. */
const DARK_WALL = 0.5

/** What the floors of a room cover, from one corner to the other. */
const coveredBy = ({ floors }: RoomMap) =>
  around(floors.map((floor) => areaOf(floor, CONFIG)))

/**
 * A room with so much of the walls around it, in space: west, north, east, south.
 * They are a tile thick, which the room beyond shares.
 */
const boundsOf = (room: RoomMap, wall = 1) => {
  const { x, z, width, depth } = inset(coveredBy(room), -wall)
  return new Vector4(x, z, x + width, z + depth)
}

/** Where nothing is. */
const NOWHERE = new Vector4(1, 1, -1, -1)

/**
 * `sets` are the rooms that can be shown at once. There are as many lights as
 * the most that they have.
 */
export const createLights = (
  sets: readonly (readonly RoomMap[])[],
): InnLights => {
  const most = (count: (room: RoomMap) => number) =>
    Math.max(1, ...sets.map((rooms) => sum(rooms.map(count))))
  const key = withShadow(SHADOW_PIXELS.key, 4)
  const sun = withShadow(SHADOW_PIXELS.sun, 1.5)
  sun.shadow.camera.layers.set(IN_WINDOW_LIGHT)
  const fill = new DirectionalLight()
  fill.position.set(...FILL.from)
  const sky = new HemisphereLight()
  const lamps = Array.from(
    { length: most((room) => room.lamps.length + (room.descent ? 1 : 0)) },
    () => new PointLight(LAMPLIGHT, 0, LAMP.reach, LAMP.decay),
  )
  /** The room that each lamp lights. */
  const lampRooms = lamps.map(() => NOWHERE.clone())
  // The order matters: see `SUN_INDEX`.
  const group = new Group().add(
    ...[key, sun, fill, sky, key.target, sun.target, ...lamps],
  )
  const windows = createWindowLight(
    Math.max(1, ...sets.flat().map((room) => room.windows.length)),
    ShaderChunk.lights_fragment_begin,
    most((room) => room.windows.length),
  )
  /** The rooms in view that are dark. */
  const darkRooms = Array.from(
    { length: Math.max(1, ...sets.map((rooms) => rooms.length)) },
    () => NOWHERE.clone(),
  )
  /** How much of the light is gone so far down, in tiles: see `follow`. */
  const [gloom, deepest] = [{ value: 0 }, { value: 1 }]
  const lampUniforms = {
    ...{ uGloom: gloom, uDeepest: deepest },
    uLampRooms: { value: lampRooms },
    uDarkRooms: { value: darkRooms },
  }
  /** Lamps too far from a pixel to light it, or in another room, are skipped. */
  const keepLampsIn = (material: Material) =>
    changeShader(
      material,
      (before) => `${before} lamps`,
      (shader) => {
        Object.assign(shader.uniforms, lampUniforms)
        shader.vertexShader = replaceIn(
          `varying vec3 vLampAt;\n${shader.vertexShader}`,
          "#include <project_vertex>",
          "$&\nvLampAt = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        )
        const fragment = replaceIn(
          shader.fragmentShader.replace(
            "#include <lights_fragment_begin>",
            ShaderChunk.lights_fragment_begin,
          ),
          "#include <common>",
          `$&
        uniform vec4 uLampRooms[${lamps.length}];
        uniform vec4 uDarkRooms[${darkRooms.length}];
        uniform float uGloom;
        uniform float uDeepest;
        varying vec3 vLampAt;
        bool isInLampRoom(vec4 room) {
          return vLampAt.x >= room.x && vLampAt.x <= room.z &&
                 vLampAt.z >= room.y && vLampAt.z <= room.w;
        }
        bool isInDarkRoom() {
          for ( int i = 0; i < ${darkRooms.length}; i ++ ) {
            if ( isInLampRoom( uDarkRooms[ i ] ) ) return true;
          }
          return false;
        }`,
        )
        const dimmed = replaceIn(
          fragment,
          "#include <opaque_fragment>",
          `if ( isInDarkRoom() ) outgoingLight *= vec3( ${DARK.join(", ")} );
          outgoingLight *= 1.0 - uGloom * smoothstep( 0.0, uDeepest, - vLampAt.y );\n$&`,
        )
        // Not even worked out for a lamp of another room. Lamps cast no shadow,
        // so the loop needs no unrolling, and a short shader is made quicker.
        const loop =
          /#pragma unroll_loop_start\s*for \( int i = 0; i < NUM_POINT_LIGHTS; i \+\+ \) \{\s*pointLight = pointLights\[ i \];[\s\S]*?(RE_Direct\( directLight[^;]*;)\s*\}/
        if (!loop.test(dimmed)) throw new Error("The shader has no lamps")
        shader.fragmentShader = dimmed
          // In what is glossy, too
          .replaceAll(
            "shine += pointLights[ i ].color",
            "if ( isInLampRoom( uLampRooms[ i ] ) ) shine += pointLights[ i ].color",
          )
          .replace(
            loop,
            `for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
          if ( !isInLampRoom( uLampRooms[ i ] ) ) continue;
          pointLight = pointLights[ i ];
          getPointLightInfo( pointLight, geometryPosition, directLight );
          $1
        }`,
          )
      },
    )

  /** Of the floor of the first room, which may lie lower than others. */
  let middle = { x: 0, y: 0, z: 0 }
  let reach = 1
  /** How strong each lamp of this room is. */
  let strengths: number[] = []
  /** The room that each is in, and those that are dark. */
  let owners: RoomMap[] = []
  /** Where each of them hangs. */
  let spots: SpacePoint[] = []
  let dark: readonly RoomMap[] = []
  /** Puts the lamps back where they hang, after they have shone as something else. */
  let hang = () => {}
  let isCarried = false
  /** The light that falls into a room, which of the lamps it is, and by which door. */
  let fallsIn: Readonly<{ index: number; door: string }> | null = null
  let lampsNow = 0
  const aim = (
    light: DirectionalLight,
    { x, z }: Readonly<{ x: number; z: number }>,
  ) => {
    light.target.position.copy(middle)
    light.position
      .set(-x, 1, -z)
      .setLength(reach * 2)
      .add(light.target.position)
  }

  return {
    group,
    light(material, room) {
      windows.light(material, room)
      keepLampsIn(material)
    },
    moveTo(rooms) {
      const [room] = rooms
      const area = coveredBy(room)
      middle = { ...middleOf(area), y: -depthOf(room) }
      reach = Math.hypot(area.width, area.depth) / 2 + 1
      for (const { shadow } of [key, sun]) {
        const { camera } = shadow
        camera.left = camera.bottom = -reach
        camera.right = camera.top = reach
        camera.near = reach * 0.5
        camera.far = reach * 3.5
        camera.updateProjectionMatrix()
      }
      const all = rooms.flatMap((each) => {
        const spots = lampSpots(each)
        const bounds = boundsOf(each)
        return each.lamps.map((lamp, index) => ({
          ...{ lamp, spot: spots[index], bounds, room: each },
          look: LAMPS_IN[floorBefore(each, lamp)],
        }))
      })
      const lower = rooms.find(({ descent }) => descent !== undefined)
      deepest.value = lower ? depthOf(lower) : 1
      fallsIn = lower ? { index: all.length, door: lower.doors[0].id } : null
      strengths = all.map(({ look }) => look.strength)
      owners = all.map(({ room }) => room)
      spots = all.map(({ spot }) => spot)
      hang = () =>
        lamps.forEach((light, index) => {
          if (lower && index === all.length) {
            const { x, z, width } = areaOf(lower.doors[0], CONFIG)
            lampRooms[index].copy(boundsOf(lower))
            light.distance = LAMP.reach
            light.color.set(FALLS_IN.color)
            light.position.set(x + width / 2, FALLS_IN.up, z + FALLS_IN.before)
            return
          }
          const shining = all[index]
          lampRooms[index].copy(shining?.bounds ?? NOWHERE)
          light.distance = LAMP.reach
          if (!shining) return
          const { x, y, z } = shining.spot
          light.color.set(shining.look.color)
          const isEast = shining.lamp.facing === "east"
          light.position
            .set(x, y, z)
            .add({ x: isEast ? LAMP.off : 0, y: 0, z: isEast ? 0 : LAMP.off })
        })
      hang()
      windows.setOpenings(
        rooms.map((each) => ({
          room: each,
          openings: each.windows.map(openingOf),
          bounds: boundsOf(each),
        })),
      )
    },
    shineIn: windows.shineIn,
    openTo(openOf) {
      if (!fallsIn) return
      const { index, door } = fallsIn
      lamps[index].intensity = FALLS_IN.strength * openOf(door) * lampsNow
    },
    follow(daylight, within = EVERYWHERE, above = 0) {
      gloom.value = fallsIn ? GLOOM * above : 0
      lampsNow = daylight.lamps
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
        const isOff =
          dark.includes(owners[index]) ||
          (spots[index] && !isWithin(within, spots[index]))
        lamp.intensity = isOff ? 0 : (strengths[index] ?? 0) * daylight.lamps
      })
      windows.follow(daylight)
    },
    carry(glows) {
      if (glows.length === 0) {
        if (isCarried) hang()
        isCarried = false
        return
      }
      isCarried = true
      lamps.forEach((light, index) => {
        const glow = glows[index]
        light.intensity = glow?.strength ?? 0
        lampRooms[index].copy(glow ? boundsOf(glow.room) : NOWHERE)
        if (!glow) return
        const { x, y, z } = glow.at
        light.position.set(x, y, z)
        light.color.set(glow.color)
        light.distance = glow.reach
      })
    },
    darken(rooms) {
      dark = rooms
      darkRooms.forEach((value, index) => {
        const room = rooms[index]
        value.copy(room ? boundsOf(room, DARK_WALL) : NOWHERE)
      })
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
