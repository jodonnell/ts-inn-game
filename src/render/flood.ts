import {
  Box2,
  BufferAttribute,
  BufferGeometry,
  Group,
  LatheGeometry,
  MathUtils,
  MeshLambertMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Material,
} from "three"
import type { Config } from "@/src/sim/config"
import { floodIn } from "@/src/sim/flood"
import { toiletOf } from "@/src/sim/jobs"
import { floorOf, reachedFrom, wayTo } from "@/src/sim/scurrying"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { isWithin } from "@/src/sim/reach"
import { secondsOf, type Frame } from "./frame"
import { readyMesh } from "./readyMesh"
import { RUG_HEIGHT } from "./rugs"
import { replaceIn } from "./shaders"
import { toSpace } from "./space"
import { DOOR } from "./walls"

/*
 * The water of a toilet that has run over: one sheet over the whole floor of its
 * bathroom, which goes down as the toilet is worked on, what still runs over the rim of
 * the bowl, and what runs out under its door, through the room, and under the next door
 * into the hallway. All of it is one material, which moves by the time alone.
 */

/** How deep it is at first, in tiles: an inch as a toy has it, up to people's ankles. */
const DEPTH = 0.17
/** On the last of it one can walk dry. It lies over any rug. */
const SHALLOW = RUG_HEIGHT + 0.008
/** From this level down, it breaks up into puddles. */
const BREAKS_UP = 0.24
/** How far it goes past the floor, under what walls are drawn with. */
const UNDER_WALLS = 0.02

/** What of a door's width the water that runs out under it spreads, and how far out. */
const SEEPS = { wide: 2.7, far: 1.35 }

/** Around so many feet there are rings, and around so many things that stand in it. */
const MOST = { feet: 5, things: 8, corners: 10 }

/** How far from its middle what runs through the room goes, and where it is held up by a door. */
const STREAM = { half: 0.42, pool: 1.05 }

/** Which part of it a corner is of. */
const KIND = { sheet: 0, seep: 1, spill: 2, stream: 3 } as const

/** Someone who stands in it, or walks. */
export type Feet = Readonly<{ x: number; z: number; isWalking: boolean }>

const VERTEX = /* glsl */ `
  attribute float kind;
  varying float vKind;
  varying vec3 vWater;
  varying vec2 vOwn;
`

const FRAGMENT = /* glsl */ `
  uniform float uSeconds;
  uniform float uLevel;
  // West, north, east and south of the floor under it
  uniform vec4 uFloor;
  // Where each is, and how much it stirs the water
  uniform vec3 uFeet[${MOST.feet}];
  // And how wide each is
  uniform vec3 uThings[${MOST.things}];
  // The way through the room, and how much of the water there still is on it
  uniform vec2 uWay[${MOST.corners}];
  uniform float uRuns;
  varying float vKind;
  varying vec3 vWater;
  varying vec2 vOwn;

  float hashOf(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float smoothNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = p - cell;
    f *= f * (3.0 - 2.0 * f);
    return mix(mix(hashOf(cell), hashOf(cell + vec2(1.0, 0.0)), f.x),
               mix(hashOf(cell + vec2(0.0, 1.0)), hashOf(cell + 1.0), f.x), f.y);
  }

  // Which way the water leans at a place.
  vec2 leanOf(vec2 p) {
    float t = uSeconds;
    vec2 lean = vec2(0.0);
    // Slow swell, from three sides
    lean += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 4.2 + t * 1.5) * 0.05;
    lean += vec2(-0.5, 0.87) * cos(dot(p, vec2(-0.5, 0.87)) * 6.1 + t * 1.9 + 1.0) * 0.045;
    lean += vec2(-0.9, -0.43) * cos(dot(p, vec2(-0.9, -0.43)) * 9.0 + t * 2.4 + 2.0) * 0.035;
    if (vKind < 0.5) {
      for (int i = 0; i < ${MOST.feet}; i ++) {
        vec2 off = p - uFeet[i].xy;
        float far = length(off) + 0.001;
        lean += off / far * cos(far * 26.0 - t * 9.0) * exp(-far * 2.6) * uFeet[i].z;
      }
    }
    return lean;
  }

  // How far inside the water on its way through the room a place is, in tiles
  float streamAt(vec2 p) {
    float far = 1000.0;
    for (int i = 1; i < ${MOST.corners}; i ++) {
      vec2 along = uWay[i] - uWay[i - 1];
      vec2 off = p - uWay[i - 1];
      float share = clamp(dot(off, along) / max(dot(along, along), 0.0001), 0.0, 1.0);
      far = min(far, length(off - along * share));
    }
    float ends = min(length(p - uWay[0]), length(p - uWay[${MOST.corners - 1}]));
    float runs = ${STREAM.half.toFixed(2)} * uRuns - far;
    float pools = ${STREAM.pool.toFixed(2)} * uRuns - ends;
    // The one runs into the other without a corner.
    float share = clamp(0.5 + (runs - pools) / 0.5, 0.0, 1.0);
    float both = mix(pools, runs, share) + 0.25 * share * (1.0 - share);
    return both - (0.26 * smoothNoise(p * 2.6) + 0.08 * smoothNoise(p * 7.0)) * uRuns;
  }

  // The bright net that light draws on the floor under water: thin where it is 1
  float netOf(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = p - cell;
    float first = 8.0;
    float second = 8.0;
    for (int y = -1; y <= 1; y ++) {
      for (int x = -1; x <= 1; x ++) {
        vec2 next = vec2(float(x), float(y));
        float own = 6.2832 * hashOf(cell + next);
        vec2 off = next + 0.5 + 0.38 * vec2(sin(uSeconds * 0.9 + own), cos(uSeconds * 0.7 + own * 3.0)) - f;
        float far = dot(off, off);
        second = min(second, max(first, far));
        first = min(first, far);
      }
    }
    return 1.0 - smoothstep(0.03, 0.17, sqrt(second) - sqrt(first));
  }
`

const COLORED = /* glsl */ `
  vec2 at = vWater.xz;
  vec2 lean = leanOf(at);
  float isSeep = step(0.5, vKind) * step(vKind, 1.5);
  float isSpill = step(1.5, vKind) * step(vKind, 2.5);
  float isStream = step(2.5, vKind);
  // How far inside the water this is, from its edge
  float inside = 1.0;
  if (isStream > 0.5) {
    inside = streamAt(at);
    // It looks like what comes out under a door.
    isSeep = 1.0;
  } else if (isSeep > 0.5) {
    float wobble = 0.28 * smoothNoise(at * 2.6) + 0.1 * smoothNoise(at * 7.0);
    inside = 1.0 - length(vOwn) - wobble;
  } else if (isSpill < 0.5) {
    float bed = 0.75 * smoothNoise(at * 1.35 + 3.0) + 0.25 * smoothNoise(at * 4.0);
    inside = uLevel / ${BREAKS_UP.toFixed(2)} - smoothstep(0.12, 0.85, bed) * 0.98;
  }
  float cover = smoothstep(0.0, 0.05, inside);
  if (isSeep > 0.5) cover *= smoothstep(0.0, 0.12, uLevel);
  // White where it laps at something, or ends
  float foam = isSeep * (1.0 - smoothstep(0.05, 0.13, inside)) * 0.55;
  if (vKind < 0.5) {
    vec2 toWall = min(at - uFloor.xy, uFloor.zw - at);
    float lap = 0.03 + 0.022 * sin(at.x * 5.0 + at.y * 5.0 + uSeconds * 1.7) +
                0.012 * sin(at.x * 13.0 - at.y * 11.0 - uSeconds * 2.3);
    float wall = min(toWall.x, toWall.y);
    foam = 1.0 - smoothstep(lap, lap + 0.035, wall);
    for (int i = 0; i < ${MOST.things}; i ++) {
      float far = abs(length(at - uThings[i].xy) - uThings[i].z - 0.02);
      foam = max(foam, step(0.001, uThings[i].z) * (1.0 - smoothstep(lap * 0.8, lap * 0.8 + 0.03, far)));
    }
    foam = max(foam * 0.8, 0.6 * (1.0 - smoothstep(0.04, 0.13, inside)) * step(uLevel, ${BREAKS_UP.toFixed(2)}));
  }
  float net = netOf(at * 1.7 + lean * 1.8) * (0.45 + 0.55 * smoothNoise(at * 1.1 + uSeconds * 0.2));
  float deep = isSeep > 0.5 ? 0.25 : clamp(uLevel * 1.1, 0.0, 1.0);
  vec3 water = mix(vec3(0.24, 0.6, 0.84), vec3(0.09, 0.42, 0.66), deep);
  // Swells that lean to the light are paler.
  water *= 1.0 + 1.6 * dot(lean, vec2(-0.6, -0.8));
  water = mix(water, vec3(0.75, 0.95, 1.0), net * 0.55);
  float thick = mix(0.5, 0.68, deep) + 0.25 * net;
  if (isSpill > 0.5) {
    // It runs down the bowl in streaks.
    float side = smoothstep(0.45, 0.40, vWater.y);
    float round_ = atan(vOwn.y, vOwn.x);
    float streak = smoothNoise(vec2(round_ * 5.0, vWater.y * 5.0 + uSeconds * 2.6)) * 0.6 +
                   smoothNoise(vec2(round_ * 11.0, vWater.y * 9.0 + uSeconds * 4.0)) * 0.4;
    float runs = smoothstep(0.42, 0.6, streak);
    water = mix(water, vec3(0.8, 0.95, 1.0), side * runs * 0.8);
    thick = mix(0.75, 0.25 + 0.6 * runs, side);
    foam = 0.0;
    cover = smoothstep(0.0, 0.3, uLevel);
  }
  diffuseColor.rgb = mix(water, vec3(0.95, 0.99, 1.0), foam);
  diffuseColor.a = cover * max(thick, foam * 0.9);
`

/** The lamps and the light over the low walls are seen in it, broken up by its swell. */
const GLINTS = /* glsl */ `
  {
    vec3 shine = vec3( 0.0 );
    #if NUM_POINT_LIGHTS > 0
      for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
        vec3 towards = normalize( pointLights[ i ].position + vViewPosition );
        float met = max( 0.0, dot( normal, normalize( towards + vec3( 0.0, 0.0, 1.0 ) ) ) );
        shine += pointLights[ i ].color * pow( met, 60.0 ) * 0.22;
      }
    #endif
    #if NUM_DIR_LIGHTS > 0
      // A soft sheen off the crests, of whatever light there is around
      vec3 crest = normalize( ( viewMatrix * vec4( -0.32, 0.9, -0.25, 0.0 ) ).xyz );
      shine += ( directionalLights[ 0 ].color + ambientLightColor + hemisphereLights[ 0 ].skyColor * 0.6 ) *
               smoothstep( 0.985, 1.0, dot( normal, crest ) ) * 0.3;
    #endif
    #ifdef WINDOW_LIGHT
      vec3 way = 2.0 * normal.z * normal - vec3( 0.0, 0.0, 1.0 );
      shine += shineOfWindows( inverseTransformDirection( way, viewMatrix ) ) * 0.5;
    #endif
    float bright = max( shine.r, max( shine.g, shine.b ) ) * cover;
    float alpha = clamp( diffuseColor.a + bright, 0.0, 1.0 );
    outgoingLight = ( outgoingLight * diffuseColor.a + shine * cover ) / max( alpha, 0.001 );
    diffuseColor.a = alpha;
  }
`

type Uniforms = Readonly<{
  uSeconds: { value: number }
  uLevel: { value: number }
  uFloor: { value: Vector4 }
  uFeet: { value: readonly Vector3[] }
  uThings: { value: readonly Vector3[] }
  uWay: { value: readonly Vector2[] }
  uRuns: { value: number }
}>

const createWater = (uniforms: Uniforms): Material => {
  const material = new MeshLambertMaterial({
    transparent: true,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = replaceIn(
      `${VERTEX}\n${shader.vertexShader}`,
      "#include <project_vertex>",
      `$&
      vKind = kind;
      vOwn = position.xz;
      vWater = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    )
    shader.fragmentShader = [
      ["#include <color_fragment>", `$&\n${COLORED}`],
      [
        "#include <normal_fragment_maps>",
        `$&
        if (vKind < 1.5 || vKind > 2.5 || vWater.y > 0.44)
          normal = normalize((viewMatrix * vec4(-lean.x, 1.0, -lean.y, 0.0)).xyz);`,
      ],
      ["#include <opaque_fragment>", `${GLINTS}\n$&`],
    ].reduce(
      (code, [part, by]) => replaceIn(code, part, by),
      `${FRAGMENT}\n${shader.fragmentShader}`,
    )
  }
  material.customProgramCacheKey = () => "water"
  return material
}

const ofKind = (shape: BufferGeometry, kind: number) => {
  const { count } = shape.getAttribute("position")
  return shape.setAttribute(
    "kind",
    new BufferAttribute(new Float32Array(count).fill(kind), 1),
  )
}

/** A flat rectangle, from one corner to the other. */
const flatOf = (from: Vector2, to: Vector2) =>
  new BufferGeometry()
    .setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([
          ...[from.x, 0, from.y],
          ...[from.x, 0, to.y],
          ...[to.x, 0, to.y],
          ...[to.x, 0, from.y],
        ]),
        3,
      ),
    )
    .setAttribute(
      "normal",
      new BufferAttribute(
        new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
        3,
      ),
    )
    .setIndex([0, 1, 2, 0, 2, 3])

/** What brims over the bowl of a toilet and down its sides, from the middle of the bowl. */
const spillShape = () => {
  const profile = [
    [0.18, 0.0],
    [0.17, 0.05],
    [0.135, 0.11],
    [0.14, 0.17],
    [0.215, 0.29],
    [0.252, 0.39],
    [0.258, 0.44],
    [0.235, 0.463],
    [0.16, 0.468],
    [0, 0.468],
  ].map(([radius, height]) => new Vector2(radius, height))
  return new LatheGeometry(profile, 28).scale(1, 1, 1.25)
}

/** The middle of the bowl of a toilet, from the north of its tile. */
export const BOWL = 0.54

/**
 * What lies on the sill of an open door, as of a seep right at that, and how far it goes
 * on under the sheet.
 */
const SILL = { half: 0.15, deep: 0.15, under: 0.25 }

/**
 * Under a door, some of the water comes out to one side: where, and which way. The room
 * it comes from is `from`, which is so many tiles from there.
 */
type Seep = Readonly<{
  map: string
  from: string
  x: number
  z: number
  turn: number
  thick: number
}>

/** Where it comes out, if a door leads from the one to where somebody enters the other. */
const seepAt = (
  world: World,
  from: string,
  entrance: Place,
  config: Config,
): Seep[] => {
  const map = roomAt(world, entrance)
  const { doors, floors } = world.rooms[map]
  const door = doors.find(({ to }) => to.room === from)
  if (!door) return []
  const middle = middleOf(door)
  const floor = floors.find((floor) => isWithin(entrance, floor)) ?? floors[0]
  const at = (x: number, y: number, turn: number): Seep[] => {
    const spot = toSpace({ x, y }, 0, config)
    const thick = Math.min(door.width, door.height) / config.unitsPerTile
    return [{ map, from, x: spot.x, z: spot.z, turn, thick }]
  }
  if (door.width > door.height) {
    const isNorth = middle.y < middleOf(floor).y
    return isNorth
      ? at(middle.x, floor.y, 0)
      : at(middle.x, floor.y + floor.height, Math.PI)
  }
  const isWest = middle.x < middleOf(floor).x
  return isWest
    ? at(floor.x, middle.y, Math.PI / 2)
    : at(floor.x + floor.width, middle.y, -Math.PI / 2)
}

/**
 * The way of the water through a guest room, from the door of its bathroom to that of
 * the hallway, round what stands in between: its corners, on the floor of that room.
 */
export const streamThrough = (
  world: World,
  room: string,
  config: Config,
): readonly Place[] => {
  const { bathroom, interiorEntrance, hallwayEntrance } = world.guestRooms[room]
  if (bathroom === undefined) return []
  const [start, end] = [bathroom, roomAt(world, hallwayEntrance)].flatMap(
    (from) => seepAt(world, from, interiorEntrance, config),
  )
  if (!start || !end) return []
  const [from, to] = [start, end].map(({ x, z }) => ({
    x: Math.round(x * config.unitsPerTile),
    y: Math.round(z * config.unitsPerTile),
  }))
  // From a step into the room, as the door itself may be in the way of another
  const inFrontOf = ({ x, z, turn }: Seep) => ({
    x: Math.round((x + Math.sin(turn) / 2) * config.unitsPerTile),
    y: Math.round((z + Math.cos(turn) / 2) * config.unitsPerTile),
  })
  const floor = floorOf(world, config)
  const goal = floor.cellAt(inFrontOf(end))
  const first = floor.cellAt(inFrontOf(start))
  const way = reachedFrom(floor, {}, first, [], 0, Infinity, 0).find(
    ({ cell }) => cell === goal,
  )
  return [from, floor.cells[first].at, ...(way ? wayTo(floor, way) : []), to]
}

/** Every bathroom of a guest room that can be flooded, and where its water goes. */
const suitesOf = (world: World, config: Config) =>
  Object.entries(world.guestRooms).flatMap(
    ([room, { bathroom, interiorEntrance, hallwayEntrance }]) => {
      const toilet = toiletOf(world, room)
      if (bathroom === undefined || !toilet) return []
      const { floors, furniture } = world.rooms[bathroom]
      const start = toSpace(floors[0], 0, config)
      const end = toSpace(
        {
          x: floors[0].x + floors[0].width,
          y: floors[0].y + floors[0].height,
        },
        0,
        config,
      )
      const corner = toSpace(toilet, 0, config)
      const wide = toilet.width / config.unitsPerTile
      const bowl = { x: corner.x + wide / 2, z: corner.z + BOWL }
      const things = furniture.flatMap(({ kind, ...rect }) => {
        const { x, z } = toSpace(rect, 0, config)
        const [width, depth] = [rect.width, rect.height].map(
          (each) => each / config.unitsPerTile,
        )
        const middle = x + width / 2
        if (kind === "toilet") return [new Vector3(bowl.x, bowl.z, 0.2)]
        if (kind === "basin") return [new Vector3(middle, z + 0.27, 0.13)]
        if (kind !== "bath") return []
        return [-0.24, 0.24].flatMap((east) =>
          [-0.62, 0.62].map(
            (south) =>
              new Vector3(middle + east, z + 0.04 + depth / 2 + south, 0.05),
          ),
        )
      })
      return [
        {
          ...{ room, bathroom, start, end, bowl, things },
          way: streamThrough(world, room, config).map((place) => {
            const { x, z } = toSpace(place, 0, config)
            return new Vector2(x, z)
          }),
          seeps: [
            ...seepAt(world, bathroom, interiorEntrance, config),
            ...seepAt(world, room, hallwayEntrance, config),
          ],
        },
      ]
    },
  )

type Suite = ReturnType<typeof suitesOf>[number]

/** The water of one of them, for as long as it is flooded. */
const createWaterOf = (
  world: World,
  flooded: Suite,
  light: (material: Material) => void,
  config: Config,
) => {
  const listOf = (count: number) =>
    Array.from({ length: count }, () => new Vector3())
  const uniforms: Uniforms = {
    ...{ uSeconds: { value: 0 }, uLevel: { value: 1 } },
    uFloor: { value: new Vector4() },
    uFeet: { value: listOf(MOST.feet) },
    uThings: { value: listOf(MOST.things) },
    uWay: {
      value: Array.from({ length: MOST.corners }, () => new Vector2()),
    },
    uRuns: { value: 1 },
  }
  const material = createWater(uniforms)
  light(material)
  const group = new Group()
  const meshOf = (shape: BufferGeometry, kind: keyof typeof KIND) => {
    const name = kind === "sheet" ? "flood" : kind
    const water = ofKind(shape, KIND[kind])
    const mesh = readyMesh(water, material, name, { receives: true })
    // What is in it is what one sees.
    mesh.raycast = () => {}
    group.add(mesh)
    return mesh
  }
  const flat = () => flatOf(new Vector2(0, 0), new Vector2(1, 1))
  const sheet = meshOf(flat(), "sheet")
  const stream = meshOf(flat(), "stream")
  const spill = meshOf(spillShape(), "spill")
  // In the hallway: in the room, it runs on.
  const seep = meshOf(flatOf(new Vector2(-1, 0), new Vector2(1, 1)), "seep")
  const sillShape = flatOf(
    new Vector2(-SILL.half, -SILL.deep),
    new Vector2(SILL.half, 0),
  )
  const sills = [0, 1].map(() => meshOf(sillShape, "seep"))
  // It runs over in the sheet.
  spill.renderOrder = 1

  /** All of the floor of a room. */
  const rectOf = (room: string) =>
    new Box2().setFromPoints(
      world.rooms[room].floors.flatMap(({ x, y, width, height }) =>
        [
          { x, y },
          { x: x + width, y: y + height },
        ].map((corner) => {
          const at = toSpace(corner, 0, config)
          return new Vector2(at.x, at.z)
        }),
      ),
    )

  const levelIn = (state: GameState, room: string) =>
    floodIn(state, room, config)

  return {
    group,
    /** After the people in it, whose feet there are rings around. */
    show(
      frame: Frame,
      maps: readonly string[],
      feet: readonly Feet[],
      isCalm: boolean,
    ) {
      const { previous, current, alpha } = frame
      const { room, bathroom, start, end, bowl, things, way } = flooded
      const now = levelIn(current, room)
      group.visible = now > 0
      if (now === 0) return
      const before = levelIn(previous, room) || now
      const level = MathUtils.lerp(before, now, alpha)
      const seconds = secondsOf(frame, config)
      uniforms.uSeconds.value = isCalm ? 0 : seconds % 1000
      uniforms.uLevel.value = level
      uniforms.uFloor.value.set(start.x, start.z, end.x, end.z)
      const isInside = maps.includes(bathroom)
      sheet.visible = spill.visible = isInside
      sheet.position.set(
        start.x - UNDER_WALLS,
        MathUtils.lerp(SHALLOW, DEPTH, level),
        start.z - UNDER_WALLS,
      )
      sheet.scale.set(
        end.x - start.x + 2 * UNDER_WALLS,
        1,
        end.z - start.z + 2 * UNDER_WALLS,
      )
      spill.position.set(bowl.x, 0, bowl.z)
      uniforms.uThings.value.forEach((value, i) => {
        value.copy(things[i] ?? value.set(0, 0, 0))
      })
      const wet = feet.filter(
        ({ x, z }) =>
          x > start.x && x < end.x && z > start.z && z < end.z && !isCalm,
      )
      uniforms.uFeet.value.forEach((value, i) => {
        // The toilet stirs it as well, for as long as it runs over.
        if (i === 0) return value.set(bowl.x, bowl.z, isCalm ? 0 : 0.3 * level)
        const one = wet[i - 1]
        return one
          ? value.set(one.x, one.z, one.isWalking ? 0.5 : 0.12)
          : value.set(0, 0, 0)
      })
      const size = Math.sqrt(level)
      uniforms.uRuns.value = size
      uniforms.uWay.value.forEach((value, i) => {
        value.copy(way[Math.min(i, way.length - 1)] ?? value)
      })
      stream.visible = way.length > 1 && maps.includes(room)
      const inRoom = rectOf(room)
      stream.position.set(inRoom.min.x, SHALLOW, inRoom.min.y)
      stream.scale.set(
        inRoom.max.x - inRoom.min.x,
        1,
        inRoom.max.y - inRoom.min.y,
      )
      sills.forEach((sill, i) => {
        const door = flooded.seeps[i]
        sill.visible =
          door !== undefined &&
          maps.includes(door.map) &&
          maps.includes(door.from)
        if (!door) return
        sill.position.set(door.x, SHALLOW, door.z)
        sill.rotation.y = door.turn
        // Only the sheet lies higher, for it to go on under that.
        const under = door.from === bathroom ? SILL.under : 0
        sill.scale.set(
          DOOR.width / 2 / SILL.half,
          1,
          (door.thick + under) / SILL.deep,
        )
      })
      const out = flooded.seeps.find(({ map }) => map !== room)
      seep.visible = out !== undefined && maps.includes(out.map)
      if (!out) return
      seep.position.set(out.x, SHALLOW, out.z)
      seep.rotation.y = out.turn
      seep.scale.set((size * SEEPS.wide) / 2, 1, size * SEEPS.far)
    },
    dispose: () => material.dispose(),
  }
}

/** The water of all bathrooms that are flooded. Mostly it is one, but see geyser.ts. */
export const createFloodView = (
  world: World,
  light: (material: Material) => void,
  config: Config,
) => {
  const waters = suitesOf(world, config).map((suite) =>
    createWaterOf(world, suite, light, config),
  )
  const group = new Group()
  group.add(...waters.map((water) => water.group))
  return {
    group,
    show(...now: Parameters<(typeof waters)[number]["show"]>) {
      for (const water of waters) water.show(...now)
    },
    dispose() {
      for (const water of waters) water.dispose()
    },
  }
}
