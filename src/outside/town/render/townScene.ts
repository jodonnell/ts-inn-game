import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import type {
  Piece,
  HouseId,
  ThingKind,
  TownThing,
} from "@/src/outside/town/sim/map/kinds"
import { wallsOf, type Town } from "@/src/outside/town/sim/map/town"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import { STAYS_LIT } from "@/src/outside/combat/render/raid/fog"
import type { Air } from "./air"
import { createShine, mess, type Tools } from "./building"
import { coversOf } from "./covering"
import { createGround } from "./ground"
import { buildHouse, partsOf } from "./houses"
import { createLampMap, type Lamp } from "./lampMap"
import { HOUSE_LOOKS } from "./looks"
import { createMason, MOON, type Look, type Mason } from "./mason"
import { createTownMaterial, createTownUniforms, lightInTown } from "./material"
import { bendTubes } from "./neonTubes"
import { createTownPatterns } from "./patterns"
import { createRain, type Roof } from "./rain"
import { putThing } from "./putThing"
import type { Scenery } from "./scenery"
import { createShowing } from "./showing"
import { createSigns } from "./signs"
import { skyAt, type Sky } from "./sky"
import { growWood, MOONLIT } from "./trees"
import { createTwist } from "./twist"
import { twistedScenery } from "./twistedScenery"

/*
 * The whole town as it is drawn. It is built bit by bit, for the page to go on meanwhile:
 * `build` is gone on with until it is done. After that, only lights and what moves change.
 */

/** Things so many tiles about are drawn at once. */
const CHUNK = 16
/** So many tiles about the middle of the picture the moon makes shadows, */
const SHADOWS = 15
const MAP = 2048
/** Far from all there is */
const NOBODY = new Vector3(-99, 0, -99)
/** Light is kept by these. */
const OPAQUE: ReadonlySet<ThingKind> = new Set<ThingKind>([
  "shed",
  "van",
  "crates",
  "caravan",
  "mausoleum",
  "statue",
  "trailer",
  "boothBack",
  "logPile",
  "logTrailer",
])

export type TownMoment = Air &
  Readonly<{
    /** In seconds: for all that sways and flickers. */
    time: number
    passed: number
    /** What time it is, in minutes after midnight: see sky.ts. */
    minute: number
    /** Which map it is now, if its places change theirs. */
    map?: MapId
    middle: Readonly<{ x: number; z: number }>
    own: Readonly<{ x: number; z: number }> | null
    /** Nobody is there: it is what is under a camera. */
    isCamera?: boolean
    /** How much of its shadows it has, from 0 to 1. All, if it is missing. */
    shadows?: number
    /** The house that one is in, where no rain falls. It may be missing. */
    roof?: Roof | null
    /** Who is to be seen, whatever stands before them. */
    foes: readonly Readonly<{ x: number; z: number }>[]
  }>

export const createTownScene = (town: Town, locale: "en" | "es") => {
  const { size, houses } = town.plan
  const twists = town.plan.twists!
  const scenery = twistedScenery()
  const group = new Group()
  const patterns = createTownPatterns()
  const map = createLampMap(size, [
    ...houses.flatMap((house): readonly Piece[] =>
      house.isShut ? [house] : wallsOf(house).filter(({ glass }) => !glass),
    ),
    ...town.plan.solids,
    ...town.things.filter(({ kind }) => OPAQUE.has(kind)),
  ])
  const uniforms = createTownUniforms(map, patterns.texture)
  uniforms.uCalm.value = 1
  const twist = createTwist(twists)
  const material = createTownMaterial(uniforms)
  /** Home is to be seen from wherever one looks: see fog.ts. */
  const homeMaterial = createTownMaterial(uniforms)
  const showing = createShowing(uniforms.uShown.value)
  homeMaterial.userData = { ...STAYS_LIT }
  const signs = createSigns(locale)
  const signMaterial = createTownMaterial(uniforms, signs.texture)
  signMaterial.userData = { ...STAYS_LIT }
  const ground = createGround(uniforms, town.plan)
  for (const each of [material, homeMaterial, signMaterial]) twist.move(each)
  twist.move(ground.material, false)
  const rain = createRain(uniforms)
  const shapes: BufferGeometry[] = []
  const lamps: Lamp[] = []
  group.add(ground.mesh, rain.mesh)
  const toolsOf = (m: Mason): Tools => ({
    m,
    shine: createShine(lamps, m.placeOf),
    sign(
      sign,
      [x, y, z],
      [width, height],
      { faces = "south", house = 0 } = {},
    ) {
      if (sign.isBent)
        return bendTubes(
          { m },
          ...([sign.text[locale], [x, y, z], [width, height]] as const),
          new Color(sign.ink).getHex(),
          { glow: sign.glow, channel: sign.channel, house },
        )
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
    mesh.customDepthMaterial = twist.depth
    // The forest is only moved once, but nobody knows where the rest is.
    shape.computeBoundingSphere()
    const { center, radius } = shape.boundingSphere!
    mesh.frustumCulled = center.x - radius > twists.from - 2
    center.x -= twists.from
    group.add(mesh)
  }
  const isLit = (what: ThingKind | HouseId) => scenery.staysLit.has(what)
  const materialOf = (id: HouseId) => (isLit(id) ? homeMaterial : material)
  /** On which trees some of the moon stays where nobody looks, for woods to be told as such. */
  const moonOn = ({ kind }: TownThing): Look =>
    kind === "pine" || kind === "woods" ? { gloss: MOONLIT } : {}
  const build = function* () {
    yield* patterns.paint()
    for (const [number, house] of houses.entries()) {
      const m = createMason()
      const tools = toolsOf(m)
      buildHouse(tools, house, number)
      yield
      take(m, house.id, materialOf(house.id))
      yield
    }
    const chunks = new Map<
      string,
      { things: TownThing[]; dressing: Scenery["dressing"][number][] }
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
    for (const each of scenery.dressing)
      chunkAt(each.x, each.z).dressing.push(each)
    const lit = createMason()
    for (const [key, { things, dressing }] of chunks) {
      const m = createMason()
      const tools = toolsOf(m)
      for (const [i, thing] of things.entries()) {
        const at = isLit(thing.kind) ? toolsOf(lit) : tools
        if (thing.kind === "woods") yield* growWood(at.m, thing, moonOn(thing))
        else at.m.with(moonOn(thing), () => putThing(at, thing, houses))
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
    scenery.paint(m)
    yield
    scenery.dressHouses(toolsOf(lit))
    take(lit, "what stays lit", homeMaterial)
    take(m, "streets")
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

  const heights = houses.map(({ id }) => {
    const { floors, rises } = HOUSE_LOOKS[id]
    return {
      ground: floors[0],
      top: floors.reduce((sum, each) => sum + each, 0) + rises * 0.5,
    }
  })
  const background = new Color()
  const showHouses = (moment: TownMoment) => {
    const { passed } = moment
    const gone = uniforms.uGone.value
    houses.forEach((house, number) => {
      const { near, far } = partsOf(number)
      const by = twist.moveOf(house.x, house.y)
      const onPlan = (at: Readonly<{ x: number; z: number }>) =>
        by ? { x: at.x - by.x, z: at.z - by.z } : at
      const covers = coversOf(house, heights[number], {
        own: moment.own && onPlan(moment.own),
        foes: by ? moment.foes.map(onPlan) : moment.foes,
      })
      const share = Math.min(1, passed * 7)
      gone[near] += ((covers.near ? 1.01 : 0) - gone[near]) * share
      gone[far] += ((covers.far ? 1.01 : 0) - gone[far]) * share
      for (const part of [near, far]) if (gone[part] < 0.01) gone[part] = 0
    })
  }

  return {
    group,
    size,
    uniforms,
    background,
    build,
    /** Has something that isn't of the town, such as who walks there, be in its light. */
    light: <Any extends Material>(own: Any): Any => {
      return twist.walkIn(lightInTown(own, uniforms))
    },
    /** Says how long to expose the picture, and how light it is where nobody looks: see sky.ts. */
    show(moment: TownMoment): Pick<Sky, "exposure" | "day"> {
      const { time, passed, middle, own } = moment
      const now = skyAt(moment.minute, moment)
      twist.show(moment.map, passed)
      const wind = 0.75 + 0.45 * Math.sin(time * 0.23) + 0.45 * now.rain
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
      // By day no moon or sun is there to gleam in chrome.
      uniforms.uLit.value.set(now.lamps, now.glow, 1 - now.day)
      uniforms.uHaze.value.copy(now.haze)
      uniforms.uSky.value.copy(now.mirrored)
      uniforms.uGap.value.copy(now.gap)
      background.copy(now.haze).multiplyScalar(0.35)
      sky.color.copy(now.sky)
      sky.groundColor.copy(now.earth)
      sky.intensity = now.light
      moon.color.copy(now.moon)
      moon.intensity = now.moonlight
      moon.shadow.intensity = now.shadows * (moment.shadows ?? 1)
      // Firs open before who walks there, and not under a camera.
      if (moment.isCamera) uniforms.uHero.value.copy(NOBODY)
      else if (own) uniforms.uHero.value.set(own.x, 0.8, own.z)
      showHouses(moment)
      // The firs open before who is dangerous too, but not under a camera.
      showing.show({ passed, foes: moment.isCamera ? [] : moment.foes })
      moveMoon(middle)
      rain.show(middle, now.rain, moment.roof)
      return now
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
        twist,
        moon,
      ])
        each.dispose()
    },
  }
}
