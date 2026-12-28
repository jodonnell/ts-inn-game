import { FLAKES } from "./snow"
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three"
import type { RoomMap } from "@/src/sim/world"
import { CONFIG } from "@/src/sim/config"
import { areaOf, overlap } from "./areas"
import { createCamera } from "@/src/shared/render/camera"
import type { Daylight } from "./daylight"
import { createDust, dustShape, type SunnyWindow } from "./dust"
import { piecesOf, SOLID } from "./furniture"
import { smallLampSpots } from "./ornaments"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { RUG_HEIGHT } from "./rugs"
import { join, type Area } from "@/src/shared/render/shapes"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { fireOf } from "./stove"
import { GLASS, lampSpots, openingOf, type Opening } from "./windowsAndLamps"

/*
 * What shines by itself: the sky in the windows, the bulbs of lamps, and the light
 * that hangs in the air around lamps and under windows, and the fire in a stove.
 * Only that and rain move by themselves.
 */

const BEAM = { strength: 0.5 }
/** Discs so wide, and so far from their lamp towards the camera. */
const HALO = { strength: 0.2, size: 1.9, nearer: 1 }
/** Of a lamp on furniture: it may not reach whoever stands beside it. */
const SMALL_HALO = { size: 1.2, nearer: 0.3 }
/** The light of a fire: on the floor in front of it, and in the air around it. */
const WARMTH = {
  ...{ color: 0xff8a3c, strength: 0.42 },
  // Its hearth, which is higher than the floor, ends so far before the fire.
  floor: { width: 3, depth: 2.2, hearth: 0.316 },
  air: 1.1,
}

/**
 * How bright a fire is after so many seconds, around 1. It only breathes: light
 * that flickers would draw the eye, and can make people ill.
 */
export const fireAt = (seconds: number) =>
  0.97 +
  0.07 * Math.sin(2 * Math.PI * 0.19 * seconds) +
  0.04 * Math.sin(2 * Math.PI * 0.47 * seconds + 1)

/** How bright a fire is that has burned down, of what it was. */
const EMBERS = 0.12

/** Where lamps are on, in space. */
export type Circle = Readonly<{ x: number; z: number; radius: number }>
export const EVERYWHERE: Circle = { x: 0, z: 0, radius: 1e6 }
export const isWithin = (
  { x, z, radius }: Circle,
  at: Readonly<{ x: number; z: number }>,
) => Math.hypot(at.x - x, at.z - z) <= radius
/** The same for the shaders of lamps and their halos. */
const setCircle = (
  { uniforms }: ShaderMaterial,
  { x, z, radius }: Circle,
): void => void uniforms.uWithin.value.set(x, z, radius)
const withinUniform = () => ({
  value: new Vector3(EVERYWHERE.x, EVERYWHERE.z, EVERYWHERE.radius),
})

const WORLD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPlace;
  void main() {
    vUv = uv;
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`

const createPane = () =>
  new ShaderMaterial({
    uniforms: {
      uHigh: { value: new Color() },
      uLow: { value: new Color() },
      uRain: { value: 0 },
      uHaze: { value: 0 },
      uWet: { value: 0 },
      uEaves: { value: 0 },
      uSnow: { value: 0 },
      uSeconds: { value: 0 },
    },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform vec3 uHigh;
      uniform vec3 uLow;
      uniform float uRain;
      uniform float uHaze;
      uniform float uWet;
      uniform float uEaves;
      uniform float uSnow;
      uniform float uSeconds;
      varying vec2 vUv;
      varying vec3 vPlace;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p);
        vec2 f = p - cell;
        f *= f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
          mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x),
          f.y
        );
      }
      // Rain blown past outside: so many columns to a tile, each with a streak
      // in it now and then.
      float streaks(vec2 at, float columns, float speed) {
        float column = floor((at.x - at.y * 0.16) * columns);
        float own = hash(vec2(column, columns));
        float down = fract(at.y * 1.1 + uSeconds * speed * (0.8 + 0.4 * own) + own * 17.0);
        float across = abs(fract((at.x - at.y * 0.16) * columns) - 0.5);
        return step(0.5, own) * smoothstep(0.5, 0.15, across) *
               smoothstep(0.35, 0.8, down) * smoothstep(1.0, 0.92, down);
      }
      // Drops that run down the glass itself, each with a trail above it.
      float drops(vec2 at) {
        float column = at.x * 9.0 + 0.35 * sin(at.y * 11.0 + at.x * 2.0);
        float own = hash(vec2(floor(column), 5.0));
        float down = fract(at.y * 0.9 + uSeconds * (0.1 + 0.2 * own) + own * 9.0);
        float narrow = smoothstep(0.2, 0.05, abs(fract(column) - 0.5));
        return narrow * (0.35 * smoothstep(0.75, 0.1, down) * step(0.05, down) +
                         smoothstep(0.0, 0.03, down) * smoothstep(0.1, 0.06, down));
      }
      // Beads that the rain has left on the glass, fewer as it dries: how light each
      // spot of them is, or how dark.
      float beads(vec2 at) {
        vec2 cell = at * 15.0;
        float own = hash(floor(cell) + 3.0);
        vec2 off = fract(cell) - 0.5 - 0.3 * (vec2(own, fract(own * 57.0)) - 0.5);
        float size = 0.16 + 0.2 * fract(own * 91.0);
        float bead = smoothstep(size, 0.6 * size, length(off * vec2(1.15, 1.0)));
        return step(own, 0.5 * uWet) * bead * (0.35 + 1.6 * off.y / size);
      }
      // Drops that fall past the window from the eaves, each faster and faster. They
      // come from a few spots along them, which stop one after another.
      float eaves(vec2 at, float down) {
        float column = at.x * 3.4;
        float own = hash(vec2(floor(column), 29.0));
        float every = 0.9 + 1.3 * own + 2.2 * (1.0 - uEaves);
        float since = every * fract(uSeconds / every + own * 13.0);
        float far = down - 2.6 * since * since;
        float across = (fract(column) - 0.25 - 0.5 * fract(own * 37.0)) / 0.055;
        float along = far / (0.022 + 0.05 * min(since, 1.0));
        return step(own, uEaves) * smoothstep(1.0, 0.5, length(vec2(across, along)));
      }
      ${FLAKES}
      void main() {
        // Along the wall, whichever way it faces, so each window has its own view.
        float along = vPlace.x - vPlace.z;
        vec3 sky = mix(uLow, uHigh, smoothstep(0.05, 0.9, vUv.y));
        // Stars, once the sky is dark enough for them.
        float dark = 1.0 - smoothstep(0.01, 0.06, uHigh.g);
        // Nor are there any behind clouds.
        dark *= 1.0 - uRain;
        vec2 cell = vec2(along, vPlace.y) * 14.0;
        float star = step(0.93, hash(floor(cell))) *
                     (1.0 - smoothstep(0.08, 0.2, length(fract(cell) - 0.5)));
        sky += dark * star * vec3(0.8, 0.85, 1.0);
        float far = 0.24 + 0.05 * sin(along * 2.3 + 1.0) + 0.03 * sin(along * 5.7);
        float near = 0.13 + 0.04 * sin(along * 3.1 + 4.0) + 0.05 * abs(sin(along * 9.0));
        vec3 color = mix(sky, mix(uLow, uHigh, 0.5) * 0.26, 1.0 - smoothstep(far - 0.015, far + 0.015, vUv.y));
        color = mix(color, uHigh * vec3(0.07, 0.11, 0.08), 1.0 - smoothstep(near - 0.015, near + 0.015, vUv.y));
        color = mix(color, sky, uHaze);
        if (uRain > 0.0) {
          vec2 at = vec2(along, vPlace.y);
          vec2 drift = vec2(uSeconds * 0.06, 0.0);
          float clouds = 0.65 * noise(at * vec2(1.6, 4.0) + drift) +
                         0.35 * noise(at * vec2(4.0, 9.0) + drift * 2.0);
          // The hills are lost in it, more the further they are.
          vec3 stormy = mix(color, sky, 0.3) * (0.5 + clouds);
          float rain = 0.42 * streaks(at, 22.0, 3.2) + 0.22 * streaks(at + 3.7, 37.0, 2.3);
          stormy += (uLow + 0.02) * (rain + 0.5 * drops(at));
          color = mix(color, stormy, uRain);
        }
        if (uWet > 0.0) {
          vec2 at = vec2(along, vPlace.y);
          float left = 1.0 - uRain;
          float runs = step(hash(vec2(floor(at.x * 9.0), 41.0)), 0.45 * uWet) * drops(at);
          color += (uLow + 0.03) * left * (0.5 * beads(at) + 0.3 * runs);
          vec3 drop = 0.5 * uLow + 0.35 * uHigh + 0.12;
          color += drop * (0.45 + 0.55 * left) * eaves(at, (1.0 - vUv.y) * ${GLASS.height.toFixed(2)} + 0.05);
        }
        if (uSnow > 0.0) {
          vec2 at = vec2(along, vPlace.y);
          float snow = flakes(at, 9.0, 0.9) + 0.6 * flakes(at + 5.3, 15.0, 1.1);
          color += (uLow + 0.12) * snow * uSnow;
        }
        gl_FragColor = vec4(color * 1.25, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/** Milky glass: as bright as the day around it, and shining when it is on. */
const createBulb = (
  /** Each part of it shines in its own colour, rather than all in that of lamps. */
  vertexColors = false,
) =>
  new ShaderMaterial({
    vertexColors,
    uniforms: {
      ...{ uLight: { value: new Color() }, uDay: { value: new Color() } },
      uWithin: withinUniform(),
    },
    vertexShader: /* glsl */ `
      varying vec3 vFacing;
      varying vec2 vAt;
      varying vec3 vOwn;
      void main() {
        vOwn = vec3(1.0);
        #ifdef USE_COLOR
          vOwn = color;
        #endif
        vFacing = normalize(normalMatrix * normal);
        vAt = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      uniform vec3 uDay;
      uniform vec3 uWithin;
      varying vec3 vFacing;
      varying vec2 vAt;
      varying vec3 vOwn;
      void main() {
        float lit = 0.7 + 0.3 * dot(normalize(vFacing), vec3(-0.45, 0.75, 0.48));
        float on = step(distance(vAt, uWithin.xy), uWithin.z);
        float body = 0.6 + 0.4 * clamp(vFacing.z, 0.0, 1.0);
        gl_FragColor = vec4((uDay * lit + uLight * on * body) * vOwn, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/** Low flames over embers, rounder the higher they get. They lick slowly. */
const createFire = () =>
  new ShaderMaterial({
    uniforms: { uSeconds: { value: 0 }, uLevel: { value: 1 } },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform float uSeconds;
      uniform float uLevel;
      varying vec2 vUv;
      void main() {
        float x = vUv.x * 6.2832;
        float lick = 0.1 * sin(x * 2.0 + uSeconds * 1.1) +
                     0.07 * sin(x * 3.0 - uSeconds * 1.7 + 2.0);
        float tall = 0.62 + lick - 1.1 * pow(abs(vUv.x - 0.5), 2.0);
        float flame = smoothstep(tall + 0.1, tall - 0.3, vUv.y);
        float heart = smoothstep(tall - 0.12, tall - 0.5, vUv.y);
        vec3 color = mix(vec3(0.16, 0.025, 0.01), vec3(1.9, 0.5, 0.08), flame);
        color = mix(color, vec3(2.6, 1.35, 0.4), heart);
        gl_FragColor = vec4(color * uLevel, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

const createHalo = () =>
  new ShaderMaterial({
    uniforms: { uLight: { value: new Color() }, uWithin: withinUniform() },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      // Where its lamp is
      attribute vec2 lamp;
      uniform vec3 uWithin;
      varying vec2 vUv;
      varying float vOn;
      void main() {
        vUv = uv;
        vOn = step(distance(lamp, uWithin.xy), uWithin.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      varying vec2 vUv;
      varying float vOn;
      void main() {
        float away = length(vUv - 0.5) * 2.0;
        float light = pow(clamp(1.0 - away, 0.0, 1.0), 2.4);
        gl_FragColor = vec4(uLight * light * vOn, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/**
 * Air that the sun shines through, from a window down to the floor. Each is a
 * box in the shader's own terms: along the window, up it, and down the beam.
 */
const createBeam = () => {
  const into = createCamera().position.normalize().negate()
  return new ShaderMaterial({
    uniforms: {
      uShift: { value: new Vector2(1, 1) },
      uLight: { value: new Color() },
      uInto: { value: new Vector3().copy(into) },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform vec2 uShift;
      // The window: along from, along to, bottom and top, and the wall it is in.
      attribute vec4 opening;
      attribute vec2 wall;
      // The floor it falls on: its west, east, north and south.
      attribute vec4 ground;
      // The furniture it falls on, as a box
      attribute vec3 solidLow;
      attribute vec3 solidHigh;
      varying vec3 vPlace;
      varying vec4 vOpening;
      varying vec2 vWall;
      varying vec4 vGround;
      varying vec3 vSolidLow;
      varying vec3 vSolidHigh;
      void main() {
        float fall = position.z;
        vec2 start = wall.y > 0.5 ? vec2(wall.x, position.x) : vec2(position.x, wall.x);
        vec2 at = start + uShift * fall;
        vPlace = vec3(at.x, position.y - fall, at.y);
        vOpening = opening;
        vWall = wall;
        vGround = ground;
        vSolidLow = solidLow;
        vSolidHigh = solidHigh;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uShift;
      uniform vec3 uLight;
      uniform vec3 uInto;
      varying vec3 vPlace;
      varying vec4 vOpening;
      varying vec2 vWall;
      varying vec4 vGround;
      varying vec3 vSolidLow;
      varying vec3 vSolidHigh;
      float hash(float n) { return fract(sin(n * 41.3) * 43758.5); }
      float noise(float n) {
        float f = fract(n);
        return mix(hash(floor(n)), hash(floor(n) + 1.0), f * f * (3.0 - 2.0 * f));
      }
      // A place or direction in the beam's own terms.
      vec3 inBeam(vec3 p) {
        bool east = vWall.y > 0.5;
        float fall = east ? p.x / uShift.x : p.z / uShift.y;
        return vec3(east ? p.z - fall * uShift.y : p.x - fall * uShift.x, p.y + fall, fall);
      }
      void main() {
        bool east = vWall.y > 0.5;
        vec3 wall = east ? vec3(vWall.x, 0.0, 0.0) : vec3(0.0, 0.0, vWall.x);
        vec3 from = inBeam(vPlace - wall);
        vec3 dir = inBeam(uInto);
        dir += vec3(lessThan(abs(dir), vec3(1e-4))) * 1e-4;
        vec3 low = vec3(vOpening.x, vOpening.z, 0.0);
        vec3 high = vec3(vOpening.y, vOpening.w, vOpening.w);
        // How far the line of sight goes through it, until the floor at most.
        vec3 exits = max((low - from) / dir, (high - from) / dir);
        float through = min(min(exits.x, min(exits.y, exits.z)), vPlace.y / -uInto.y);
        // Nor into furniture: light behind its front isn't seen.
        vec3 one = (vSolidLow - vPlace) / uInto;
        vec3 other = (vSolidHigh - vPlace) / uInto;
        vec3 near = min(one, other);
        vec3 far = max(one, other);
        float enter = max(near.x, max(near.y, near.z));
        if (enter < min(far.x, min(far.y, far.z))) through = min(through, enter);
        if (through <= 0.001) discard;
        vec3 middle = from + dir * through * 0.5;
        float streaks = 0.6 + 0.8 * noise(middle.x * 8.0) * noise(middle.y * 7.0 + 3.0) * 1.6;
        float light = through * exp(-middle.z * 0.75) * streaks;
        // Behind it is the window itself: its view shouldn't be lost in it.
        if (exits.z <= min(exits.x, exits.y)) light *= 0.25;
        // It melts away over the floor, or furniture in it would seem cut in two.
        light *= smoothstep(0.05, 0.95, vPlace.y + uInto.y * through * 0.5);
        // None past the low walls in front.
        vec2 place = (vPlace + uInto * through * 0.5).xz;
        vec2 inside = smoothstep(vec2(0.0), vec2(0.3), vGround.yw - place);
        gl_FragColor = vec4(uLight * light * inside.x * inside.y, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Far from any light */
const NOTHING = { x: -99, z: -99, width: 0, depth: 0, top: 0 }
/** How far light from a window gets along its wall, and out from it. */
const REACH = { along: 1.3, out: 2 }

/** What fills most of the way of the light from a window, if anything does. */
const inTheWay = (
  room: RoomMap,
  { facing, wall, from, to }: Opening,
): (Area & { top: number }) | undefined => {
  const [along, length] = [from, to - from + REACH.along]
  const light =
    facing === "south"
      ? { x: along, z: wall, width: length, depth: REACH.out }
      : { x: wall, z: along, width: REACH.out, depth: length }
  const fixtures = room.fixtures.map(({ type, ...rect }) => ({
    ...rect,
    kind: type,
  }))
  return [...piecesOf(room), ...room.scenery.standing, ...fixtures]
    .map((piece) => {
      const area = areaOf(piece, CONFIG)
      const shared = overlap(area, light)
      const size = shared ? shared.width * shared.depth : 0
      return {
        ...area,
        top: SOLID[piece.kind] ?? 0,
        size,
      }
    })
    .filter(({ top, size }) => top > 0 && size > 0)
    .sort((one, other) => other.size - one.size)[0]
}

/** Each window of a room, with the floor that its light falls on. */
const litFloors = (room: RoomMap) => {
  const floors = room.floors.map((floor) => {
    const start = toSpace(floor)
    const end = toSpace({ x: floor.x + floor.width, y: floor.y + floor.height })
    return { west: start.x, east: end.x, north: start.z, south: end.z }
  })
  return room.windows.map(openingOf).map((opening) => {
    const { facing, wall, from, to } = opening
    const floor = floors.find((each) =>
      facing === "south"
        ? each.north === wall && each.west <= from && each.east >= to
        : each.west === wall && each.north <= from && each.south >= to,
    )!
    return { opening, floor }
  })
}

const beamShape = (room: RoomMap) => {
  const corners = new BoxGeometry(1, 1, 1)
    .translate(0.5, 0.5, 0.5)
    .toNonIndexed()
  const { position } = corners.attributes
  const places: number[] = []
  const openings: number[] = []
  const walls: number[] = []
  const grounds: number[] = []
  const solidLow: number[] = []
  const solidHigh: number[] = []
  for (const { opening, floor } of litFloors(room)) {
    const { facing, wall, from, to, bottom, top } = opening
    const { west, east, north, south } = floor
    const solid = inTheWay(room, opening)
    for (let i = 0; i < position.count; i += 1) {
      const { x, z, width, depth, top: up } = solid ?? NOTHING
      // As wide and deep as pieces are in their tiles. Its bottom is below the
      // floor, as their feet are too thin to matter.
      solidLow.push(x + 0.07, -1, z)
      solidHigh.push(x + width - 0.07, up, z + depth - 0.13)
      places.push(
        from + (to - from) * position.getX(i),
        bottom + (top - bottom) * position.getY(i),
        top * position.getZ(i),
      )
      openings.push(from, to, bottom, top)
      walls.push(wall, facing === "east" ? 1 : 0)
      grounds.push(west, east, north, south)
    }
  }
  corners.dispose()
  const attribute = (values: number[], size: number) =>
    new BufferAttribute(new Float32Array(values), size)
  return new BufferGeometry()
    .setAttribute("position", attribute(places, 3))
    .setAttribute("opening", attribute(openings, 4))
    .setAttribute("wall", attribute(walls, 2))
    .setAttribute("ground", attribute(grounds, 4))
    .setAttribute("solidLow", attribute(solidLow, 3))
    .setAttribute("solidHigh", attribute(solidHigh, 3))
}

/** Flat discs towards the camera, near enough to it to clear what they are on. */
const haloShape = (room: RoomMap) => {
  const camera = createCamera()
  const towards = camera.position.clone().normalize()
  const discAt =
    ({ size, nearer }: typeof SMALL_HALO) =>
    ({ x, y, z }: SpacePoint) => {
      const disc = new PlaneGeometry(size, size)
        .applyQuaternion(camera.quaternion)
        .translate(x, y, z)
        .translate(...towards.clone().multiplyScalar(nearer).toArray())
      const { count } = disc.getAttribute("position")
      const lamp = Array.from({ length: count }, () => [x, z]).flat()
      return disc.setAttribute("lamp", new Float32BufferAttribute(lamp, 2))
    }
  const discs = [
    ...lampSpots(room).map(discAt(HALO)),
    ...smallLampSpots(room).map(discAt(SMALL_HALO)),
  ]
  return join(discs)
}

/** What burns in a room, if anything does. */
export const fireShapes = (room: RoomMap) =>
  room.furniture
    .filter(({ kind }) => kind === "stove")
    .map((piece) => fireOf(areaOf(piece, CONFIG)))

/**
 * Where a fire shines: on the floor before it, and in the air right at its
 * bars. Farther from them it would go through whoever warms up there, and end
 * at a hard line across them.
 */
const warmthShape = (fires: readonly BufferGeometry[]) => {
  const { floor, air } = WARMTH
  const sheets = fires.flatMap((fire) => {
    const { x, y, z } = new Box3()
      .setFromBufferAttribute(fire.getAttribute("position") as BufferAttribute)
      .getCenter(new Vector3())
    const north = z - 0.2 * floor.depth
    /** The floor's light from one share of its depth to another, so high up. */
    const strip = (from: number, to: number, height: number) => {
      const depth = (to - from) * floor.depth
      const sheet = new PlaneGeometry(floor.width, depth)
        .rotateX(-Math.PI / 2)
        .translate(x, height, north + from * floor.depth + depth / 2)
      const uv = sheet.getAttribute("uv")
      for (let i = 0; i < uv.count; i += 1) {
        uv.setY(i, 1 - to + uv.getY(i) * (to - from))
      }
      return sheet
    }
    const edge = (z + floor.hearth - north) / floor.depth
    return [
      strip(0, edge, 0.037),
      // Over rugs, and under mud, which must stay dark
      strip(edge, 1, RUG_HEIGHT + 0.002),
      new PlaneGeometry(air, air).translate(x, y, z + 0.06),
    ]
  })
  return join(sheets)
}

/** The colour of the light of lamps. */
export const LAMPLIGHT = 0xffdab2
const MILKY = 0xffe2ac

export const createShine = () => {
  const pane = createPane()
  const shade = createBulb(true)
  /** Of a lamp that is off, in a dark room. */
  const unlit = createBulb(true)
  unlit.uniforms.uLight.value.set(0)
  /** Of a phone. It has the shader of bulbs, so it needs none of its own. */
  const screen = createBulb()
  /** Of a phone in someone's hands or a laptop, on as long as it is seen. */
  const handScreen = createBulb()
  /** The lamp of the fuse box. */
  const fuseLamp = createBulb()
  /** The tubes of the sign out front, of its first word and the others, and its glow. */
  const neon = { no: createBulb(), vacancy: createBulb(), glow: createHalo() }
  const halo = createHalo()
  const fire = createFire()
  /** Its light. It has the shader of halos. */
  const warmth = createHalo()
  const beam = createBeam()
  const dust = createDust()
  const screenLight = new Color(0x6a9bff).multiplyScalar(0.55)
  handScreen.uniforms.uLight.value.copy(screenLight)
  return {
    pane,
    shade,
    unlit,
    screen,
    handScreen,
    fuseLamp,
    neon,
    fire,
    /** The light in the air of a room. */
    inAir(room: RoomMap): Group {
      const group = new Group()
      const add = (
        name: string,
        shape: BufferGeometry,
        material: ShaderMaterial,
      ) => {
        const mesh = readyMesh(shape, material, name)
        // It is only light: what is behind it is what one sees.
        mesh.raycast = () => {}
        mesh.renderOrder = 1
        group.add(mesh)
      }
      if (room.lamps.length > 0) add("halos", haloShape(room), halo)
      if (room.windows.length > 0) {
        add("beams", beamShape(room), beam)
        const windows = litFloors(room).map(
          ({ opening, floor }): SunnyWindow => {
            const { east, south } = floor
            return { opening, east, south }
          },
        )
        add("dust", dustShape(windows), dust.material)
      }
      const fires = fireShapes(room)
      if (fires.length > 0) add("warmth", warmthShape(fires), warmth)
      fires.forEach((shape) => shape.dispose())
      return group
    },
    /** How wet windows are, and how much the eaves over them drip, from 0 to 1. */
    wet(windows: number, eaves: number) {
      pane.uniforms.uWet.value = windows
      pane.uniforms.uEaves.value = eaves
    },
    /** Has fires look as they do after so many seconds, and once they are low. */
    burn(seconds: number, isLow = false) {
      const level = fireAt(seconds) * (isLow ? EMBERS : 1)
      fire.uniforms.uSeconds.value = seconds
      fire.uniforms.uLevel.value = level
      warmth.uniforms.uLight.value
        .set(WARMTH.color)
        .multiplyScalar(WARMTH.strength * level)
    },
    /**
     * `seconds` is how long it has rained or snowed, for that to fall by. Lamps are only on
     * within the circle.
     */
    follow(daylight: Daylight, seconds = 0, within = EVERYWHERE, snow = 0) {
      setCircle(shade, within)
      setCircle(halo, within)
      const { sky, lamps, sun, shift, rain, haze } = daylight
      const { high, low } = daylight.pane
      pane.uniforms.uRain.value = rain
      pane.uniforms.uHaze.value = haze
      pane.uniforms.uSnow.value = snow
      pane.uniforms.uSeconds.value = seconds
      pane.uniforms.uHigh.value.copy(high)
      pane.uniforms.uLow.value.copy(low)
      shade.uniforms.uDay.value
        .set(MILKY)
        .multiply(sky.color)
        .multiplyScalar(0.55 * sky.strength)
      unlit.uniforms.uDay.value
        .copy(shade.uniforms.uDay.value)
        .multiplyScalar(0.25)
      shade.uniforms.uLight.value.set(LAMPLIGHT).multiplyScalar(2.6 * lamps)
      halo.uniforms.uLight.value
        .set(LAMPLIGHT)
        .multiplyScalar(HALO.strength * lamps)
      dust.follow(daylight, seconds)
      beam.uniforms.uShift.value.set(shift.x, shift.z)
      beam.uniforms.uLight.value
        .copy(sun.color)
        .multiplyScalar((BEAM.strength * sun.strength) / 18)
    },
    /** The same for the lamp of the fuse box, in this colour. */
    lightFuses(color: number, level: number) {
      fuseLamp.uniforms.uLight.value.set(color).multiplyScalar(level)
    },
    /** How far the screens of phones are on, from 0 to 1. */
    lightScreens(level: number) {
      screen.uniforms.uLight.value.copy(screenLight).multiplyScalar(level)
    },
    dispose() {
      const all = [
        pane,
        shade,
        unlit,
        screen,
        handScreen,
        fuseLamp,
        ...Object.values(neon),
        halo,
        beam,
        fire,
        warmth,
        dust.material,
      ]
      for (const material of all) material.dispose()
    },
  }
}
