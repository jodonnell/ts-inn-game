import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  Vector3,
  type BufferGeometry,
} from "three"
import { SIZE } from "@/src/outside/town/sim/map/ground"
import { HOUSES } from "@/src/outside/town/sim/map/houses"
import type {
  Piece,
  ThingKind,
  TownThing,
} from "@/src/outside/town/sim/map/kinds"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { wallsOf, type Town } from "@/src/outside/town/sim/map/town"
import { STAYS_LIT } from "@/src/outside/combat/render/raid/fog"
import { createShine, mess, type Tools } from "./building"
import { DRESSING, dressHouses } from "./dressing"
import { createGround, paintStreets } from "./ground"
import { buildHouse, partsOf } from "./houses"
import { createLampMap, type Lamp } from "./lampMap"
import { buildInn } from "./home"
import { dressLakeside } from "./lakeside"
import { createPools, moonOnTrees } from "./lakesideLight"
import { createSmoke } from "./homeSmoke"
import { createLife, type Heard } from "./life"
import { HOUSE_LOOKS } from "./looks"
import { createMason, MOON, type Mason } from "./mason"
import { createTownMaterial, createTownUniforms } from "./material"
import { createTownPatterns } from "./patterns"
import { createRain } from "./rain"
import { putThing } from "./putThing"
import { createSigns } from "./signs"
import { skyAt } from "./sky"

/*
 * The whole town as it is drawn. It is built bit by bit, for the page to go on meanwhile:
 * `build` is gone on with until it is done. After that, only lights and what moves change.
 */

/** Things so many tiles about are drawn at once. */
const CHUNK = 16
/** So many tiles about the middle of the picture the moon makes shadows, */
const SHADOWS = 15
const MAP = 2048
/** and light is kept by these. */
const OPAQUE: ReadonlySet<ThingKind> = new Set<ThingKind>([
  "shed",
  "van",
  "crates",
  "caravan",
  "mausoleum",
  "statue",
])

export type TownMoment = Readonly<{
  /** In seconds: for all that sways and flickers, and since the walk began. */
  time: number
  passed: number
  since: number
  /** Which night it is, for its weather, and how far it has dawned: see sky.ts. */
  night: number
  dawn: number
  middle: Readonly<{ x: number; z: number }>
  own: Readonly<{ x: number; z: number }> | null
  players: readonly Readonly<{ x: number; z: number }>[]
  /** Who is to be seen, whatever stands before them. */
  foes: readonly Readonly<{ x: number; z: number }>[]
}>

/** How far it is from there to where a house covers it, towards the camera, or null if it doesn't. */
const coveredAfter = (
  { x, y, width, depth }: Piece,
  at: Readonly<{ x: number; z: number }>,
) => {
  const from = Math.max(x - at.x, y - at.z)
  const to = Math.min(x + width - at.x, y + depth - at.z)
  return to <= Math.max(0, from) ? null : Math.max(0, from)
}
/** So much higher one sees with each tile, along x and z, towards the camera. */
const RISES = 1.685
const ABOUT = [
  [1.5, -1.5],
  [-1.5, 1.5],
  [-1.2, -1.2],
] as const

export const createTownScene = (
  town: Town,
  locale: "en" | "es",
  hears: (heard: Heard) => void = () => {},
) => {
  const group = new Group()
  const patterns = createTownPatterns()
  const map = createLampMap(SIZE, [
    ...HOUSES.flatMap((house): readonly Piece[] =>
      house.isShut ? [house] : wallsOf(house).filter(({ glass }) => !glass),
    ),
    ...town.plan.solids,
    ...town.things.filter(({ kind }) => OPAQUE.has(kind)),
  ])
  const uniforms = createTownUniforms(map, patterns.texture)
  const material = createTownMaterial(uniforms)
  /** Home is to be seen from wherever one looks: see fog.ts. */
  const homeMaterial = createTownMaterial(uniforms)
  homeMaterial.userData = { ...STAYS_LIT }
  const signs = createSigns(locale)
  const signMaterial = createTownMaterial(uniforms, signs.texture)
  const ground = createGround(uniforms)
  const rain = createRain(uniforms)
  const shapes: BufferGeometry[] = []
  const lamps: Lamp[] = []
  const pools = createPools(town.plan.lakeside)
  const smoke = createSmoke(town.plan.lakeside)
  group.add(ground.mesh, rain.mesh, pools.mesh, smoke.mesh)

  const toolsOf = (m: Mason): Tools => ({
    m,
    shine: createShine(lamps, m.placeOf),
    sign(
      sign,
      [x, y, z],
      [width, height],
      { faces = "south", house = 0 } = {},
    ) {
      const [w, h] = [width / 2, height / 2]
      const isUp = faces === "up"
      const four = isUp
        ? ([
            [x - w, y, z + h],
            [x + w, y, z + h],
            [x + w, y, z - h],
            [x - w, y, z - h],
          ] as const)
        : ([
            [x - w, y - h, z],
            [x + w, y - h, z],
            [x + w, y + h, z],
            [x - w, y + h, z],
          ] as const)
      const [a, b, c, d] = four.map((each) => m.placeOf(each))
      signs.add({
        sign,
        corners: [a, b, c, d],
        normal: m.wayOf(isUp ? [0, 1, 0] : [0, 0, 1]),
        size: [width, height],
        part: house,
      })
    },
  })
  const take = (m: Mason, name: string, own = material) => {
    const shape = m.finish()
    if (!shape) return
    shapes.push(shape)
    const mesh = new Mesh(shape, own)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  let life: ReturnType<typeof createLife> | null = null
  const build = function* () {
    yield* patterns.paint()
    for (const [number, house] of HOUSES.entries()) {
      const m = createMason()
      const tools = toolsOf(m)
      buildHouse(tools, house, number)
      yield
      take(m, house.id)
      yield
    }
    const chunks = new Map<
      string,
      { things: TownThing[]; dressing: (typeof DRESSING)[number][] }
    >()
    const chunkAt = (x: number, z: number) => {
      const key = `${Math.floor(x / CHUNK)} ${Math.floor(z / CHUNK)}`
      const known = chunks.get(key) ?? { things: [], dressing: [] }
      chunks.set(key, known)
      return known
    }
    for (const thing of town.things)
      chunkAt(
        thing.x + Math.min(8, thing.width / 2),
        thing.y + Math.min(8, thing.depth / 2),
      ).things.push(thing)
    for (const each of DRESSING) chunkAt(each.x, each.z).dressing.push(each)
    for (const [key, { things, dressing }] of chunks) {
      const m = createMason()
      const tools = toolsOf(m)
      for (const [i, thing] of things.entries()) {
        putThing(tools, thing)
        if (i % 4 === 3) yield
      }
      for (const each of dressing) {
        each.make(tools)
        yield
      }
      take(m, `things ${key}`)
      yield
    }
    const m = createMason()
    paintStreets(m)
    yield
    dressHouses(toolsOf(m))
    const { x, y: z } = town.plan.lakeside
    m.at({ x, z }, () => dressLakeside(toolsOf(m)))
    take(m, "streets")
    yield
    const inn = createMason()
    inn.at({ x, z }, () => buildInn(toolsOf(inn)))
    take(inn, "inn", homeMaterial)
    yield
    const moonlit = createMason()
    moonOnTrees(
      toolsOf(moonlit),
      town.things.filter((thing) => thing.y >= z),
    )
    take(moonlit, "moon on the woods", homeMaterial)
    yield
    life = createLife(material, toolsOf, hears)
    group.add(life.group)
    yield
    yield* map.light(lamps)
    yield* signs.write()
    const written = new Mesh(signs.shape()!, signMaterial)
    written.name = "signs"
    written.frustumCulled = false
    group.add(written)
  }

  const sky = new HemisphereLight(0x8fa6e0, 0x2c2840, 1)
  const moon = new DirectionalLight(0xffffff, 1)
  moon.castShadow = true
  moon.shadow.mapSize.set(MAP, MAP)
  Object.assign(moon.shadow.camera, {
    left: -SHADOWS,
    right: SHADOWS,
    top: SHADOWS,
    bottom: -SHADOWS,
    near: 1,
    far: 70,
  })
  moon.shadow.bias = -0.0008
  moon.shadow.normalBias = 0.035
  group.add(sky, moon, moon.target)
  const toMoon = new Vector3(...MOON).normalize()
  const right = new Vector3(0, 1, 0).cross(toMoon).normalize()
  const up = toMoon.clone().cross(right)
  /** The shadows go with the picture, by whole spots of their map, as they'd crawl otherwise. */
  const moveMoon = ({ x, z }: TownMoment["middle"]) => {
    const spot = (2 * SHADOWS) / MAP
    const { target } = moon
    target.position.set(x, 0, z)
    for (const way of [right, up]) {
      const far = target.position.dot(way)
      target.position.addScaledVector(way, Math.round(far / spot) * spot - far)
    }
    moon.position.copy(target.position).addScaledVector(toMoon, 35)
  }

  const heights = HOUSES.map(({ id }) => {
    const { floors, rises } = HOUSE_LOOKS[id]
    return {
      ground: floors[0],
      top: floors.reduce((sum, each) => sum + each, 0) + rises * 0.5,
    }
  })
  const background = new Color()
  const showHouses = ({ own, foes, passed }: TownMoment) => {
    const gone = uniforms.uGone.value
    HOUSES.forEach((house, number) => {
      const { near, far } = partsOf(number)
      const { ground: low, top } = heights[number]
      let [isNear, isFar] = [false, false]
      // Not only this player is to be seen, but also a little of what is about them.
      const about = own
        ? ABOUT.map(([dx, dz]) => ({ x: own.x + dx, z: own.z + dz })).filter(
            ({ x, z }) => !isInPiece(house, { x, y: z }),
          )
        : []
      const seen = own ? [own, ...about, ...foes] : foes
      for (const at of seen) {
        const isIn = isInPiece(house, { x: at.x, y: at.z })
        const after = coveredAfter(house, at)
        if (after === null) continue
        if (isIn || (after + 0.2) * RISES < top) isNear = true
        if (!isIn && after * RISES < low + 0.4) isFar = true
      }
      const share = Math.min(1, passed * 7)
      gone[near] += ((isNear ? 1.01 : 0) - gone[near]) * share
      gone[far] += ((isFar ? 1.01 : 0) - gone[far]) * share
      for (const part of [near, far]) if (gone[part] < 0.01) gone[part] = 0
    })
  }

  return {
    group,
    size: SIZE,
    uniforms,
    background,
    build,
    /** How many lamps burn, for looking at. */
    lamps: () => lamps.length,
    show(moment: TownMoment) {
      const { time, passed, since, middle, own, players } = moment
      const now = skyAt(moment.night, since, moment.dawn)
      const wind =
        0.75 + 0.45 * Math.sin(time * 0.23) + (now.rain > 0 ? 0.4 : 0)
      const flick = uniforms.uFlick.value
      // Neon buzzes, and drops out now and then. What dies is mostly there, and then isn't.
      const beat = Math.floor(time * 14)
      flick.x =
        (mess(Math.floor(time * 0.9)) > 0.88 && mess(beat) > 0.45 ? 0.3 : 1) *
        (0.95 + 0.05 * Math.sin(time * 61))
      const dies = mess(Math.floor(time * 0.6) + 90)
      flick.y =
        dies > 0.55
          ? 0.85 + 0.15 * Math.sin(time * 40)
          : mess(beat + 7) > 0.5
            ? 0.75
            : 0.08
      flick.z = wind
      flick.w = now.rain
      uniforms.uTime.value = time
      uniforms.uMist.value = now.mist
      uniforms.uSky.value.copy(now.haze)
      background.copy(now.haze).multiplyScalar(0.35)
      sky.color.copy(now.sky)
      sky.groundColor.copy(now.earth)
      sky.intensity = now.light
      moon.color.copy(now.moon)
      moon.intensity = now.moonlight
      if (own) uniforms.uHero.value.set(own.x, 0.8, own.z)
      showHouses(moment)
      moveMoon(middle)
      rain.show(middle, now.rain)
      smoke.show(time, wind)
      life?.show({
        time,
        passed,
        wind,
        middle,
        players,
        gone: uniforms.uGone.value,
      })
    },
    /** Without a graphics card there are no shadows. */
    setPlain(isPlain: boolean) {
      moon.castShadow = !isPlain
    },
    dispose() {
      for (const each of [
        ...shapes,
        patterns.texture,
        map,
        material,
        homeMaterial,
        signMaterial,
        signs,
        ground,
        rain,
        pools,
        smoke,
        moon,
      ])
        each.dispose()
      life?.dispose()
    },
  }
}
export type TownScene = ReturnType<typeof createTownScene>
