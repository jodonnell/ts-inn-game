import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  Vector3,
  type BufferGeometry,
} from "three"
import type {
  Piece,
  HouseId,
  ThingKind,
  TownThing,
} from "@/src/outside/town/sim/map/kinds"
import { wallsOf, type Town } from "@/src/outside/town/sim/map/town"
import { STAYS_LIT } from "@/src/outside/combat/render/raid/fog"
import { createShine, mess, type Tools } from "./building"
import { coversOf } from "./covering"
import { createGround } from "./ground"
import { buildHouse, partsOf } from "./houses"
import { createLampMap, type Lamp } from "./lampMap"
import { buildInn } from "./home"
import { dressLakeside } from "./lakeside"
import { createMist } from "./lakesideMist"
import { createPools } from "./lakesideLight"
import { createHomeParts, type IsBuilt } from "./homeParts"
import { createShowing } from "./homeShowing"
import { createSmoke } from "./homeSmoke"
import type { Heard, Life } from "./life"
import { HOUSE_LOOKS } from "./looks"
import { createMason, MOON, type Look, type Mason } from "./mason"
import { createTownMaterial, createTownUniforms } from "./material"
import { bendTubes } from "./neonTubes"
import { createTownPatterns } from "./patterns"
import { createRain } from "./rain"
import { putThing } from "./putThing"
import { sceneryOf, type Scenery } from "./scenery"
import { createSigns } from "./signs"
import { skyAt, type Sky } from "./sky"
import { growWood, MOONLIT } from "./trees"

/*
 * The whole town as it is drawn. It is built bit by bit, for the page to go on meanwhile:
 * `build` is gone on with until it is done. After that, only lights and what moves change.
 */

/** Things so many tiles about are drawn at once. */
const CHUNK = 16
/** So many tiles about the middle of the picture the moon makes shadows, */
const SHADOWS = 15
const MAP = 2048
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

export type TownMoment = Readonly<{
  /** In seconds: for all that sways and flickers, and since the walk began. */
  time: number
  passed: number
  since: number
  /** Which night it is, for its weather, and what time, in minutes after midnight: see sky.ts. */
  night: number
  minute: number
  middle: Readonly<{ x: number; z: number }>
  own: Readonly<{ x: number; z: number }> | null
  players: readonly Readonly<{ x: number; z: number }>[]
  /** Who is to be seen, whatever stands before them. */
  foes: readonly Readonly<{ x: number; z: number }>[]
}>

export const createTownScene = (
  town: Town,
  locale: "en" | "es",
  hears: (heard: Heard) => void = () => {},
) => {
  const { size, houses } = town.plan
  const scenery = sceneryOf(town.plan)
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
  uniforms.uCalm.value = scenery.isWoodland ? 1 : 0
  const material = createTownMaterial(uniforms)
  /** Home is to be seen from wherever one looks: see fog.ts. */
  const homeMaterial = createTownMaterial(uniforms)
  const parts = createHomeParts(town.plan.lakeside, {
    ...{ inn: homeMaterial, woods: material },
  })
  const showing = createShowing(
    town.plan.lakeside,
    uniforms.uShown.value,
    town.things,
    parts.isBuilt,
  )
  homeMaterial.userData = { ...STAYS_LIT }
  const signs = createSigns(locale)
  const signMaterial = createTownMaterial(uniforms, signs.texture)
  if (scenery.staysLit) signMaterial.userData = { ...STAYS_LIT }
  const ground = createGround(uniforms, town.plan)
  const rain = createRain(uniforms)
  const shapes: BufferGeometry[] = []
  const lamps: Lamp[] = []
  const pools = createPools(town.plan.lakeside)
  const smoke = createSmoke(town.plan.lakeside)
  const mist = createMist(town.plan.lakeside, scenery.mistyWoods ?? [])
  const glow = scenery.createGlow?.()
  group.add(ground.mesh, rain.mesh, pools.mesh, smoke.mesh, mist.mesh)
  group.add(parts.group)
  if (glow) group.add(glow.mesh)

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
    group.add(mesh)
  }
  const isLit = (what: ThingKind | HouseId) => !!scenery.staysLit?.has(what)
  const materialOf = (id: HouseId) => (isLit(id) ? homeMaterial : material)
  /** On which trees some of the moon stays where nobody looks, for woods to be told as such. */
  const moonOn = ({ kind, y }: TownThing): Look =>
    (kind === "pine" || kind === "woods") &&
    (scenery.isWoodland || y >= town.plan.lakeside.y)
      ? { gloss: MOONLIT }
      : {}
  let life: Life | null = null
  const light = () => map.light([...lamps, ...parts.lamps()])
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
    scenery.dressHouses(toolsOf(scenery.staysLit ? lit : m))
    take(lit, "what stays lit", homeMaterial)
    const { x, y: z } = town.plan.lakeside
    m.at({ x, z }, () => dressLakeside(toolsOf(m)))
    take(m, "streets")
    yield
    const inn = createMason()
    inn.at({ x, z }, () => buildInn(toolsOf(inn)))
    take(inn, "inn", homeMaterial)
    yield
    yield* parts.build()
    life = scenery.createLife(material, toolsOf, hears, homeMaterial)
    group.add(life.group)
    yield
    yield* light()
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
      const covers = coversOf(house, heights[number], moment)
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
    /**
     * Has the inn stand there with the parts that it has by now. If those are others than
     * before, the light of its lamps is to be worked out again, once all is built.
     */
    stand: (isBuilt: IsBuilt) => (parts.stand(isBuilt) ? light : null),
    /** How many lamps burn, for looking at. */
    lamps: () => lamps.length,
    /** Says how long to expose the picture, and how light it is where nobody looks: see sky.ts. */
    show(moment: TownMoment): Pick<Sky, "exposure" | "day"> {
      const { time, passed, since, middle, own, players } = moment
      const now = skyAt(moment.night, since, moment.minute)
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
      // By day no moon or sun is there to gleam in chrome.
      uniforms.uLit.value.set(now.lamps, now.glow, 1 - now.day)
      uniforms.uHaze.value.copy(now.haze)
      uniforms.uSky.value.copy(now.mirrored)
      uniforms.uGap.value.copy(now.gap)
      for (const each of [pools, glow]) each?.shine(now.lamps)
      background.copy(now.haze).multiplyScalar(0.35)
      sky.color.copy(now.sky)
      sky.groundColor.copy(now.earth)
      sky.intensity = now.light
      moon.color.copy(now.moon)
      moon.intensity = now.moonlight
      moon.shadow.intensity = now.shadows
      if (own) uniforms.uHero.value.set(own.x, 0.8, own.z)
      showHouses(moment)
      showing.show(moment)
      moveMoon(middle)
      rain.show(middle, now.rain)
      smoke.show(time, wind, parts.isBuilt)
      mist.show(time, wind)
      for (const each of [smoke, mist]) each.lighten(now.day)
      life?.show({
        time,
        passed,
        wind,
        day: now.day,
        middle,
        players,
        gone: uniforms.uGone.value,
      })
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
        parts,
        map,
        material,
        homeMaterial,
        signMaterial,
        signs,
        ground,
        rain,
        pools,
        ...(glow ? [glow] : []),
        smoke,
        mist,
        moon,
      ])
        each.dispose()
      life?.dispose()
    },
  }
}
export type TownScene = ReturnType<typeof createTownScene>
