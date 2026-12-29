import {
  Color,
  HalfFloatType,
  NeutralToneMapping,
  PCFShadowMap,
  PointLight,
  Scene,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Object3D,
} from "three"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { playedTownOf } from "@/src/outside/town/sim/theMap"
import { FIRST_YARD, firstArea } from "@/src/outside/town/sim/firstTrip"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { rectOf, townOn } from "@/src/outside/town/sim/map/town"
import type { StreetState } from "@/src/outside/town/sim/state"
import { arenaIn } from "@/src/outside/town/sim/arenaOf"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { stepFighter } from "@/src/outside/combat/sim/yard/fighters"
import { TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import {
  createYardWatch,
  type Happening,
} from "@/src/outside/combat/sim/yard/happenings"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import type { ScreenPoint } from "@/src/shared/render/camera"
import { createFinish, EXPOSURE } from "@/src/shared/render/finish"
import { pixelRatioFor } from "@/src/shared/render/quality"
import { paintSome } from "@/src/shared/render/patterns"
import {
  createQualityWatch,
  isDrawnBySoftware,
  PLAINEST,
  QUALITY_STEPS,
} from "@/src/shared/render/quality"
import {
  createRaidView,
  type RaidView,
} from "@/src/outside/combat/render/raid/raidView"
import type { SpacePoint } from "@/src/shared/render/space"
import { createSurfaces } from "@/src/shared/render/surfaces"
import { buildTime } from "./buildTime"
import type { Strike } from "@/src/shared/sim/lightning"
import { airAt } from "./air"
import { createCurtain } from "./curtain"
import type { Heard } from "./life"
import { minuteAfter } from "./sky"
import { isShadowless, shadowsAt, sharpnessFor } from "./throughCamera"
import { createTownScene, type TownScene } from "./townScene"
import { createArenaScene } from "@/src/outside/combat/render/yard/arenaScene"
import type { HomeLook } from "./homeLook"
import { createHomeSign } from "./homeSign"
import { STAYS_LIT } from "@/src/outside/combat/render/raid/fog"
import { createDrops } from "./drops"
import { createFillers } from "./fillers"
import { createLeftThings, hatOn } from "./leftThings"
import {
  aimYardCamera,
  createYardCamera,
  spotIn,
  yardToScreen,
  type YardView,
} from "@/src/outside/combat/render/yard/camera"
import { createCast } from "@/src/outside/combat/render/yard/cast"
import { createDrawnTime } from "@/src/outside/combat/render/yard/drawnTime"
import type { Folk, Looks } from "@/src/outside/combat/render/yard/looks"
import { createEffects } from "@/src/outside/combat/render/yard/effects"
import {
  createFlying,
  createMarks,
  GUN,
} from "@/src/outside/combat/render/yard/flying"
import type { YardPicture } from "@/src/outside/combat/render/yard/picture"
import { createPlaces } from "@/src/outside/combat/render/yard/places"

const UNITS = 3200
const NOWHERE = { x: 0, y: 0, z: 0 }
const NIGHT = 0x141a2e
/** So many tiles across a window that is as high as it is wide. */
const TILES = 15
/** How far the picture goes ahead to where one aims: this share of the way to the mouse, */
const TO_MOUSE = 0.16
/** or so many tiles for a stick, */
const TO_STICK = 1.4
/** The same where one goes out, and sees further than all round. */
const OUTSIDE = { toMouse: 0.3, toStick: 3.2 }
/** and how quickly, in seconds. */
const FOLLOWS = 0.11
/** So much nearer one sees all at home. */
const AT_HOME = 1.12
/** Down the picture by so many tiles each way, for what is written at its foot to hide nobody. */
const LOWER = 0.2
/** and so dark it is there but for its fire. */
const DIM = 0.55
/** All stands still for so long, in ms, when somebody bursts or this player is hurt. */
const STOPS = { burst: 45, last: 220, hurt: 70 }
/** And then not again for so long. */
const APART = 170
/** The muzzle's light, and how quickly it is gone, in seconds. */
const MUZZLE = { bright: 15, fades: 0.06 }

const STEPS = STEPS_PER_SECOND
/** A picture of the street, or of any other fight, that was drawn. */
export type StreetPicture = YardPicture &
  Readonly<{
    /** What else there is of a night in the town, and how late it is: see `minuteOf`. */
    town?: StreetState["town"]
    minute: number
    /** The same by the clock that the weather goes by: see `NowOf`. */
    weatherTime: number
  }>

export type MinuteOf = (state: StreetState) => number
/** What time it is by the clock that the weather goes by, a part of a step later. */
export type NowOf = (state: StreetState, ahead: number) => number

/** The lightning there is about now, in steps as in weather.ts, if it isn't only the storm's. */
export type StrikesOf = (state: StreetState) => readonly Strike[]

/** The inn's sign as it is lit letter by letter: how bright each is, and the light around it. */
export type SpelledSign = Readonly<{
  letters: readonly number[]
  glow: number
}>

/** A place that is looked at, in tiles, while nobody is out there, and how much larger than usual. */
export type Postcard = Readonly<{
  middle: Readonly<{ x: number; z: number }>
  zoom: number
  sign?: SpelledSign
  /** Somebody looks through a camera: they see who is there, and into the house in its middle. */
  isCamera?: true
}>

/** What else stands or lies there, of a game that has more than the town does. */
export type Extra = Readonly<{
  group: Object3D
  /** Before each picture: `isSeen` says whether one sees a place now. */
  show: (
    state: StreetState,
    seconds: number,
    isSeen: (at: Point) => boolean,
  ) => void
  dispose: () => void
}>

/** Makes it of the material of the town. */
export type MakeExtra = (material: Material) => Extra

/** A light of its own, such as a fire, by its place in units. */
export type Hearth = Point &
  Readonly<{ up: number; color: number; bright: number; flickers?: true }>

type Options = Readonly<{
  looks: Looks
  /** What there is of the inn in the town. Without it, its sign is missing. */
  home?: HomeLook
  playerId: string
  getFrame: () => Readonly<{
    previous: StreetState
    current: StreetState
    alpha: number
  }>
  /** What time it is, in minutes after midnight, or on past that until the morning. */
  minuteOf?: MinuteOf
  nowOf?: NowOf
  strikesOf?: StrikesOf
  /** What is to be seen all of, in place of what this player sees, if anything. */
  postcardOf?: (state: StreetState, alpha: number) => Postcard | null
  /** Who else is there and has no part in a fight, by where they are. */
  folkOf?: (state: StreetState) => readonly (Folk & Point)[]
  /** Whether nobody is to be fought now, as one is at home: all is seen from nearer by. */
  isCalm?: (state: StreetState) => boolean
  /** What else gives light, always as many of them. */
  hearths?: (state: StreetState) => readonly Hearth[]
  /** Whether one has a flashlight on. */
  hasTorch?: (state: StreetState) => boolean
  /** Makes what else there is, of the material of the town. */
  extra?: MakeExtra
  /** What this player does right now, between two steps. */
  live: () => FightingInput
  aimsBy: () => "mouse" | "stick"
  container: HTMLElement
  onDraw?: (picture: StreetPicture) => void
  onHappening?: (what: Happening) => void
  /** What is heard of a town: a dog, or a shutter. */
  onHeard?: (what: Heard) => void
  /** In which language what is written in a town is. */
  locale?: "en" | "es"
  stillHere?: () => void
  /** What to get ready for before there is a fight. Without it, the one that there is. */
  first?: Readonly<{ arena: Yard["arena"]; players: readonly string[] }> &
    Pick<Yard, "stroll" | "map">
}>

const startRenderer = (canvas: HTMLCanvasElement) => {
  try {
    return new WebGLRenderer({ canvas, antialias: false })
  } catch {
    // three.js has put the reason on the console.
    return null
  }
}
const isWithoutCard = (renderer: WebGLRenderer) => {
  const gl = renderer.getContext()
  const names = gl.getExtension("WEBGL_debug_renderer_info")
  const name: unknown = gl.getParameter(
    names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
  )
  return isDrawnBySoftware(String(name))
}

/** How late it is in the town, by the clock or by how many seconds a stroll has gone on. */
const skyTimeOf = (
  state: StreetState,
  { stroll }: Yard,
  since: number,
  minuteOf: MinuteOf,
) => (stroll ? minuteAfter(stroll, since) : minuteOf(state))

/** All that is made for a town before it is seen, bit by bit. */
const buildTown = function* (town: TownScene) {
  yield* town.build()
  while (!paintSome()) yield
}

/** Draws a fight over the whole window, or is null where the browser can't. */
export const createYardView = ({
  looks,
  home,
  playerId,
  getFrame,
  minuteOf = () => 0,
  nowOf = () => 0,
  strikesOf,
  postcardOf,
  folkOf,
  isCalm = () => false,
  hearths,
  hasTorch,
  extra: makeExtra,
  live,
  aimsBy,
  container,
  onDraw,
  onHappening,
  onHeard,
  locale = "en",
  stillHere = () => {},
  first: ready,
}: Options) => {
  const begun = getFrame().current.yard
  const first =
    ready ?? (begun && { ...begun, players: Object.keys(begun.fighters) })
  if (!first) return null
  const canvas = document.createElement("canvas")
  const renderer = startRenderer(canvas)
  if (!renderer) return null
  Object.assign(canvas.style, {
    ...{ position: "fixed", inset: "0", width: "100%", height: "100%" },
    zIndex: "-1",
  })
  container.append(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = EXPOSURE

  /** Where all of it goes on: another one after each change of a town that changes. */
  const arenaNow = () => arenaIn(getFrame().current.yard ?? first)
  const begins = arenaIn(first)
  const across = {
    width: begins.size.width / UNITS,
    depth: begins.size.height / UNITS,
  }
  const { players } = first
  const isStreet = first.arena === "street"
  const numbers = isStreet ? RAID_YARD : YARD
  const { toMouse, toStick } = isStreet
    ? OUTSIDE
    : { toMouse: TO_MOUSE, toStick: TO_STICK }
  const around = first.stroll
    ? townOn(first.stroll.night, first.map)
    : isStreet
      ? playedTownOf(first.map)
      : null
  const town = around && createTownScene(around, locale, onHeard)
  const doorOf = ({ stroll, map }: Yard): SpacePoint => {
    const { x, y } = middleOf(
      stroll
        ? rectOf(townOn(stroll.night, map).plan.door)
        : mapOf(map).home.door,
    )
    return { x: x / UNITS, y: 1, z: y / UNITS }
  }
  const curtain =
    town &&
    createCurtain(
      container,
      locale,
      first.map && first.map !== "old" ? "diner" : "inn",
    )
  /**
   * Has the inn out there be as large and as lit as it is by now. What was bought opens in a
   * morning, long before anybody goes out, but its power can go at any time.
   */
  const standAsNow = (isOut = false) => {
    if (!home || !town) return null
    const { current } = getFrame()
    const parts = isOut
      ? null
      : town.stand(
          (part) => home.isBuilt(part, current),
          (part) => home.isLit(part, current),
        )
    return town.power(home.isDark(current)) ?? parts
  }
  standAsNow()
  /** A town is built from picture to picture, and drawn when that is done. */
  let building: Generator<void, void> | null = town ? buildTown(town) : null
  const plainSurfaces = createSurfaces(stillHere)
  const surfaces = town
    ? {
        ...plainSurfaces,
        material: town.light(plainSurfaces.material),
        makeMaterial: () => town.light(plainSurfaces.makeMaterial()),
      }
    : plainSurfaces
  const scene = new Scene()
  scene.background = town?.background ?? new Color(NIGHT)
  const ground = town ?? createArenaScene(ARENAS.front, surfaces.material)
  /** Where one goes out and sees only what is before one. */
  const raid = isStreet ? createRaidView(begins) : null
  stillHere()
  const cast = createCast(surfaces, looks, players, isStreet)
  const left = isStreet ? createLeftThings(surfaces.material, looks) : null
  const drops = isStreet ? createDrops(surfaces.material) : null
  const fillers = isStreet
    ? createFillers(surfaces.material, mapOf(first.map).cars)
    : null
  stillHere()
  const effects = createEffects(surfaces.material, playerId)
  const flying = createFlying(arenaNow, effects.drip)
  const marks = createMarks(players, playerId)
  const muzzles = new Map(
    players.map((id) => [id, new PointLight(0xffb766, 0, 7, 1.7)]),
  )
  const hearthLights = (hearths?.(getFrame().current) ?? []).map(
    ({ color }) => new PointLight(color, 0, 9, 1.5),
  )
  scene.add(
    ...hearthLights,
    ...[ground.group, cast.group, effects.group, flying.group, marks.group],
    ...muzzles.values(),
    ...(left ? [left.group] : []),
    ...(drops ? [drops.group] : []),
    ...(fillers ? [fillers.group] : []),
  )
  /** Of the inn's own things out there: see fog.ts. */
  const homeMaterial = town && town.light(plainSurfaces.roomMaterial())
  if (homeMaterial) homeMaterial.userData = { ...STAYS_LIT }
  const sign =
    home &&
    homeMaterial &&
    around &&
    createHomeSign(home, homeMaterial, around.plan.lakeside)
  if (sign) scene.add(sign.group)
  const extra = makeExtra?.(surfaces.material)
  if (extra) scene.add(extra.group)
  raid?.cover(scene)
  const camera = createYardCamera()
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const quality = createQualityWatch()
  const onlyStep = isWithoutCard(renderer) ? PLAINEST : undefined
  const finish =
    onlyStep === PLAINEST ? undefined : createFinish(renderer, scene, camera)
  let step = -1
  const goTo = (next: number) => {
    if (next === step) return
    step = next
    finish?.setQuality(QUALITY_STEPS[step])
    ground.setPlain(QUALITY_STEPS[step].plain)
  }
  goTo(onlyStep ?? 0)

  let size = { width: 0, height: 0, ratio: 0 }
  const resize = (next: typeof size) => {
    const { width, height, ratio } = (size = next)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    finish?.setSize(Math.floor(width * ratio), Math.floor(height * ratio))
  }
  const fitWindow = (isCamera: boolean) => {
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const ratio = pixelRatioFor(
      ...([{ width, height }, window.devicePixelRatio] as const),
      sharpnessFor(QUALITY_STEPS[step].ratio, isCamera),
    )
    if (width !== size.width || height !== size.height || ratio !== size.ratio)
      resize({ width, height, ratio })
  }
  const drawScene = () => {
    if (finish && !QUALITY_STEPS[step].plain) finish.render(true)
    else renderer.render(scene, camera)
  }

  const time = createDrawnTime()
  let places = createPlaces()
  let watch = createYardWatch()
  const shown = new Map<string, SpacePoint>()
  /** Everything stands still until then. */
  let heldUntil = 0
  let drawnAt: number | null = null
  let before = 0
  let seed = begun?.seed
  /** What the middle of the picture is, in tiles, and where the mouse is seen from it. */
  let middle: Readonly<{ x: number; z: number }> | null = null
  let mouse: ScreenPoint | null = null
  let view: YardView = {
    ...{ width: 1, height: 1, pixelsPerTile: 1 },
    middle: { x: 0, z: 0 },
  }
  let own: Point | null = null
  /** How much nearer one is than out there, which goes over slowly. */
  let nearer = 1
  /** How dark it is at home, in the same way. */
  let dimmed = 1

  const hold = (at: number, ms: number) => {
    if (at < heldUntil + APART && ms < STOPS.last) return
    heldUntil = at + ms
  }
  const happen = (what: Happening, at: number) => {
    const isUnseen = raid && "x" in what && !raid.isInSight(what)
    if (!isUnseen) effects.happen(what)
    if (what.kind === "shot") {
      cast.kick(what.by)
      const light = muzzles.get(what.by)
      if (light) {
        light.intensity = MUZZLE.bright
        light.position.set(what.x / UNITS, GUN + 0.35, what.y / UNITS)
      }
    }
    if (what.kind === "hit" || what.kind === "hurt") cast.flash(what.id)
    if (what.kind === "burst")
      hold(at, what.what === "last" ? STOPS.last : STOPS.burst)
    if (what.kind === "hurt" && what.id === playerId) hold(at, STOPS.hurt)
    onHappening?.(what)
  }

  /** Where a fighter is at this moment. The player's own goes by what they do right now. */
  const placeOfFighter = (
    id: string,
    { previous, current }: Readonly<{ previous: Yard; current: Yard }>,
    [last, ahead, passed]: readonly [number, number, number],
    input: FightingInput,
  ): Point => {
    const fighter = current.fighters[id]
    const old = previous.fighters[id] ?? fighter
    const isOver = current.phase.kind === "lost" || current.phase.kind === "won"
    if (id !== playerId || fighter.down || isOver)
      return places(id, old, fighter, ahead, passed)
    if (ahead < 0) return places(id, old, fighter, ahead, passed)
    const { fighter: next } = stepFighter(
      ...([
        arenaNow(),
        current.seed,
        id,
        fighter,
        input,
        last + 1,
        numbers,
      ] as const),
    )
    // As if they had come from as far as they go on
    const from = { x: 2 * fighter.x - next.x, y: 2 * fighter.y - next.y }
    return places(id, from, fighter, Math.min(1, ahead), passed)
  }

  /** The house that somebody is in, in tiles. */
  const roofOver = (at: Point | null) => {
    const house = at && houseAt(arenaNow(), at)
    if (!house) return null
    const { x, y, width, height } = house
    return {
      ...{ x: x / UNITS, z: y / UNITS },
      ...{ width: width / UNITS, depth: height / UNITS },
    }
  }

  const follow = ({ x, y }: Point, aim: number, passed: number) => {
    const { width, height } = size
    const pixelsPerTile = (Math.sqrt(width * height) / TILES) * nearer
    let ahead = { x: 0, z: 0 }
    if (isCalm(getFrame().current)) ahead = { x: LOWER, z: LOWER }
    else if (aimsBy() === "stick") {
      const angle = (aim / TURN) * 2 * Math.PI
      ahead = { x: Math.cos(angle) * toStick, z: Math.sin(angle) * toStick }
    } else if (mouse) {
      // By the window and not by the place under it, which moves with the picture
      const still = { width, height, pixelsPerTile, middle: { x: 0, z: 0 } }
      const to = spotIn(still, mouse)
      ahead = { x: to.x * toMouse, z: to.z * toMouse }
    }
    const { width: wide, depth: deep } = across
    const within = (value: number, most: number) =>
      Math.max(3, Math.min(most - 3, value))
    const to = {
      x: within(x / UNITS + ahead.x, wide),
      z: within(y / UNITS + ahead.z, deep),
    }
    const share = middle ? 1 - Math.exp(-passed / FOLLOWS) : 1
    const from = middle ?? to
    middle = {
      x: from.x + (to.x - from.x) * share,
      z: from.z + (to.z - from.z) * share,
    }
    view = { width, height, pixelsPerTile, middle }
  }

  const drawNow = (at: number) => {
    const { previous, current, alpha } = getFrame()
    const { yard } = current
    if (!yard) return
    const postcard = postcardOf?.(current, alpha)
    const lens = postcard?.isCamera ? postcard : null
    fitWindow(lens !== null)
    finish?.setCamera(lens !== null)
    renderer.shadowMap.autoUpdate = !lens || !isShadowless(lens.zoom)
    const last = current.step
    const was = previous.yard ?? yard
    const seconds = Math.min(0.1, Math.max(0, at - before) / 1000)
    before = at
    const isAtHome = isCalm(current)
    const goesOver = middle ? 1 - Math.exp(-3 * seconds) : 1
    nearer += ((isAtHome ? AT_HOME : 1) - nearer) * goesOver
    if (yard.seed !== seed) {
      ;({ seed } = yard)
      places = createPlaces()
      raid?.forget()
      middle = null
    }
    dimmed += ((isAtHome ? DIM : 1) - dimmed) * goesOver
    hearths?.(current).forEach(({ x, y, up, bright, flickers }, i) => {
      const light = hearthLights[i]
      const flick = flickers
        ? 0.86 + 0.09 * Math.sin(at * 0.011) + 0.05 * Math.sin(at * 0.029)
        : 1
      light.position.set(x / UNITS, up, y / UNITS)
      light.intensity = bright * flick
    })
    for (const what of watch(yard, last)) happen(what, at)
    const isHeld = at < heldUntil
    const now = time({ step: last, alpha, at, isHeld })
    const passed = Math.max(0, now - (drawnAt ?? now))
    drawnAt = now
    const ahead = now - last
    // Small things stand still too.
    const moving = isHeld ? 0 : seconds
    const input = live()
    const moment = [last, ahead, passed] as const
    shown.clear()
    cast.begin(yard.foes)
    marks.begin()
    const inTiles = ({ x, y }: Point): SpacePoint => ({
      ...{ x: x / UNITS, y: 0, z: y / UNITS },
    })
    let viewer: Parameters<RaidView["look"]>[0] | null = null
    for (const [id, fighter] of Object.entries(yard.fighters)) {
      const place = placeOfFighter(
        id,
        { previous: was, current: yard },
        moment,
        input,
      )
      const spot = inTiles(place)
      shown.set(id, spot)
      const isOwn = id === playerId
      if (isOwn) own = place
      const aim =
        isOwn && !isAtHome ? (input.fight?.aim ?? fighter.aim) : fighter.aim
      const seen: Fighter = fighter
      // A friend sees only for themselves.
      if (isOwn) viewer = { ...place, aim, stands: fighter.stands ?? null }
      cast.showFighter(id, seen, spot, aim, now, moving, isAtHome)
      marks.showRing(id, spot.x, spot.z, !fighter.away)
      if (isOwn) follow(place, aim, seconds)
      const light = muzzles.get(id)
      if (light && light.intensity > 0)
        light.intensity = Math.max(
          0,
          light.intensity - (MUZZLE.bright * seconds) / MUZZLE.fades,
        )
    }
    if (postcard) {
      const { width, height } = size
      const pixelsPerTile = (Math.sqrt(width * height) / TILES) * postcard.zoom
      view = { width, height, pixelsPerTile, middle: postcard.middle }
      own = middle = null
    }
    raid?.goOnIn(arenaNow())
    if (viewer) raid?.look(viewer, now, seconds)
    raid?.keep({ ...yard.foes, captive: true, stray: true })
    const drawnFoes = new Map<string, Point>()
    for (const [id, foe] of Object.entries(yard.foes)) {
      const place = places(id, was.foes[id] ?? foe, foe, ahead, passed)
      const share = postcard?.isCamera ? 1 : (raid?.shown(id, place) ?? 1)
      if (share === 0) {
        cast.hide(id)
        continue
      }
      drawnFoes.set(id, place)
      const spot = inTiles(place)
      shown.set(id, spot)
      cast.showFoe(
        id,
        foe,
        spot,
        now,
        moving,
        across.width,
        across.depth,
        share,
        current.town?.night?.first && FIRST_YARD.foes.clay,
      )
      if (foe.does === "runs" && Math.random() < seconds * 18)
        effects.dust(spot.x, spot.z)
    }
    extra?.show(
      current,
      seconds,
      (at) =>
        (postcard !== undefined && postcard !== null) ||
        !raid ||
        raid.isInSight(at),
    )
    const night = current.town?.night
    const nightBefore = previous.town?.night
    /** Who goes with one, once one has got them out, and whether they are seen. */
    const placed = (id: "captive" | "stray") => {
      const each = night?.[id]
      if (!each) return
      const old = nightBefore?.[id] ?? each
      const place = places(id, old, each, ahead, passed)
      if (raid?.shown(id, place) !== 0) shown.set(id, inTiles(place))
    }
    placed("captive")
    placed("stray")
    cast.showFreed(
      shown.has("captive") ? night?.captive : undefined,
      ...([shown.get("captive") ?? NOWHERE, now, moving] as const),
    )
    cast.showStray(
      shown.has("stray") ? night?.stray : undefined,
      ...([shown.get("stray") ?? NOWHERE, now, moving] as const),
    )
    const folkBefore = new Map(
      folkOf?.(previous).map((each) => [each.id, each]),
    )
    cast.showFolk(
      (folkOf?.(current) ?? []).map((each) => {
        const old = folkBefore.get(each.id) ?? each
        const at = inTiles(places(each.id, old, each, ahead, passed))
        shown.set(each.id, at)
        return { ...each, at }
      }),
      ...([now, moving] as const),
    )
    const hatAt = (id: string) => {
      const [foe, spot] = [yard.foes[id], shown.get(id)]
      return foe && spot && hatOn(foe, spot)
    }
    left?.show(night, hatAt, now)
    drops?.show(night?.drops, view.middle, now)
    fillers?.show(night?.cars, now)
    cast.end()
    const foeAt = (id: string, foe: Point) => drawnFoes.get(id) ?? foe
    flying.showShots(yard, last, now)
    const known = raid
      ? {
          ...yard,
          foes: Object.fromEntries(
            Object.entries(yard.foes).filter(([id]) => drawnFoes.has(id)),
          ),
        }
      : yard
    flying.showSpits(known, now, moving, foeAt)
    flying.showPuddles(yard, now)
    flying.showLanes(known, now, foeAt, night?.first && FIRST_YARD)
    const shaken = effects.show(moving, motion.matches)
    const { x: midX, z: midZ } = view.middle
    /** Whose roof is open. */
    const inside = postcard?.isCamera
      ? { x: midX * UNITS, y: midZ * UNITS }
      : own
    if (town) {
      const seen = (id: string) => shown.get(id) ?? []
      const { exposure, day } = town.show({
        ...{ time: now / STEPS, passed: seconds, middle: view.middle },
        map: yard.map,
        minute: skyTimeOf(
          ...([current, yard, (now - yard.phase.since) / STEPS] as const),
          minuteOf,
        ),
        ...airAt(
          ...([current.weather, nowOf(current, alpha)] as const),
          ...([motion.matches, strikesOf?.(current)] as const),
        ),
        own: inside && inTiles(inside),
        isCamera: postcard?.isCamera,
        ...(lens && { shadows: shadowsAt(lens.zoom) }),
        roof: roofOver(inside),
        players: Object.keys(yard.fighters).flatMap(seen),
        // Who only stands somewhere isn't given away by a roof that opens.
        foes: Object.entries(yard.foes).flatMap(([id, { does, x, y }]) => {
          const last = was.foes[id]
          const isAwake = does !== "walks" || last?.x !== x || last.y !== y
          return isAwake ? seen(id) : []
        }),
      })
      renderer.toneMappingExposure = EXPOSURE * exposure * dimmed
      const isFirst = night?.first !== undefined
      raid?.keepWithin(isFirst ? firstArea(mapOf(first.map)) : null)
      if (postcard) raid?.showAll()
      else raid?.lighten(day)
      raid?.shine(!postcard && hasTorch?.(current) ? 1 - day : 0)
      const { uFlick, uLit } = town.uniforms
      const spelled = postcard?.sign
      // The light of neon on all around it
      if (spelled) uFlick.value.x = spelled.glow
      town.hideNeon(spelled?.glow === 0)
      sign?.show(
        home!.isFull(current),
        uFlick.value.x * uLit.value.y,
        town.isDark(),
      )
      town.fetch(home?.fetches(current, alpha) ?? null)
      town.barrel(home?.barrel(current) ?? null)
      // On the first trip it is only a dark board, which says what it says at the end of the opening.
      if (spelled || isFirst) sign?.spell(spelled?.letters ?? [])
      // Nobody has to find home on a postcard.
      const glowsAt = postcard ? { ...postcard.middle, y: 0 } : doorOf(yard)
      curtain?.showHome(yardToScreen(view, glowsAt), size)
    }
    // Both go across the screen, so that it shakes the same each way.
    aimYardCamera(camera, {
      ...view,
      middle: {
        x: view.middle.x + shaken.x + shaken.y,
        z: view.middle.z - shaken.x + shaken.y,
      },
    })
    drawScene()
    onDraw?.({
      minute: minuteOf(current),
      weatherTime: nowOf(current, alpha),
      ...{
        arena: arenaNow(),
        yard,
        town: current.town,
        now,
        pixelsPerTile: view.pixelsPerTile,
      },
      size: { width: size.width, height: size.height },
      toScreen: (point) => yardToScreen(view, point),
      placeOf: (id) => shown.get(id),
    })
  }

  /** Has the graphics card take in everything now, and not in the middle of a fight. */
  const takeIn = () => {
    const now = step
    for (const each of onlyStep === undefined ? [PLAINEST, 0] : [onlyStep]) {
      stillHere()
      goTo(each)
      resize({ width: 1, height: 1, ratio: 1 })
      cast.showEverything()
      flying.showEverything()
      effects.showEverything()
      left?.showEverything()
      drops?.showEverything()
      fillers?.showEverything()
      aimYardCamera(camera, {
        ...{ width: 1, height: 1, pixelsPerTile: town ? 1 / 200 : 1 / 60 },
        middle: { x: ground.size.width / 2, z: ground.size.depth / 2 },
      })
      // The shadows of a picture are drawn by the lights of the one before it.
      drawScene()
      drawScene()
    }
    cast.begin({})
    goTo(now)
    drawNow(performance.now())
  }
  let [isGone, isReady, isGettingReady] = [false, building === null, false]
  /** Shaders are made on the side while a town is still behind its curtain. */
  const compileAhead = async () => {
    cast.showEverything()
    flying.showEverything()
    effects.showEverything()
    left?.showEverything()
    drops?.showEverything()
    fillers?.showEverything()
    // As it is drawn before the finish: onto a picture, whose shaders are others.
    const target =
      finish && new WebGLRenderTarget(1, 1, { type: HalfFloatType })
    renderer.setRenderTarget(target ?? null)
    const compiled = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    await compiled
    target?.dispose()
  }
  /** Goes on with what is built for so many ms, and says whether that is done. */
  const goOn = (ms: number): boolean => {
    if (!building) return true
    const until = performance.now() + ms
    while (performance.now() < until)
      if (building.next().done) {
        building = null
        raid?.cover(scene)
        return true
      }
    return false
  }
  const getReady = () => {
    if (isGettingReady) return
    isGettingReady = true
    const show = () => {
      if (isGone) return
      isReady = true
      // The power of the inn may have gone out meanwhile.
      goOn(Infinity)
      takeIn()
      curtain?.lift()
    }
    // If that fails they are made as the town is first drawn, which takes a moment.
    void compileAhead().then(show, show)
  }
  if (isReady) takeIn()
  const onRestored = () => {
    if (isReady) takeIn()
  }
  canvas.addEventListener("webglcontextrestored", onRestored)

  let nextFrame = 0
  /** Whether what is built has begun while one is out there, and sees it as it was until then. */
  let isNew = false
  const onFrame = (at: number) => {
    nextFrame = requestAnimationFrame(onFrame)
    const isOut = getFrame().current.yard !== undefined
    // Not in the middle of the hosting, as it takes long: once they are out there.
    const { current, alpha } = getFrame()
    if (!isReady && isOut && !postcardOf?.(current, alpha)) curtain?.drop()
    if (!isOut) {
      isNew = false
      // All that goes on without them is no news, and nobody walks there from where they were.
      if (seed !== undefined) {
        seed = undefined
        watch = createYardWatch()
      }
    }
    if (!building) {
      building = standAsNow(isOut)?.() ?? null
      isNew = building !== null && isOut && isReady
    }
    if (!goOn(buildTime({ isOut, isReady, isNew })) && !isNew) return
    if (!isOut) return
    if (!isReady) return getReady()
    if (onlyStep === undefined)
      goTo(quality.frame(at, `${seed}`, window.devicePixelRatio))
    drawNow(at)
  }
  nextFrame = requestAnimationFrame(onFrame)

  return {
    /** Which way it is from this player to what a spot of the window shows. */
    aimAt(spot: ScreenPoint): number | null {
      mouse = spot
      if (!own) return null
      const to = spotIn(view, spot, GUN)
      return wayTo(own, { x: to.x * UNITS, y: to.z * UNITS })
    },
    dispose() {
      isGone = true
      cancelAnimationFrame(nextFrame)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      finish?.dispose()
      raid?.dispose()
      curtain?.dispose()
      for (const each of [ground, cast, effects, flying, marks, surfaces])
        each.dispose()
      left?.dispose()
      drops?.dispose()
      fillers?.dispose()
      sign?.dispose()
      extra?.dispose()
      homeMaterial?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
export type YardScreen = NonNullable<ReturnType<typeof createYardView>>
