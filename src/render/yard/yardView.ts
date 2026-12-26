import {
  Color,
  NeutralToneMapping,
  PCFShadowMap,
  PointLight,
  Scene,
  WebGLRenderer,
} from "three"
import type { PlayerInput } from "@/src/sim/input"
import { RAID_YARD } from "@/src/sim/raid/step"
import type { GameState } from "@/src/sim/state"
import type { Point } from "@/src/sim/world"
import { arenaOf, ARENAS } from "@/src/sim/yard/arena"
import { stepFighter } from "@/src/sim/yard/fighters"
import { TURN, wayTo } from "@/src/sim/yard/geometry"
import { createYardWatch, type Happening } from "@/src/sim/yard/happenings"
import { YARD } from "@/src/sim/yard/numbers"
import type { Fighter, Yard } from "@/src/sim/yard/state"
import type { ScreenPoint } from "../camera"
import { createFinish, EXPOSURE } from "../finish"
import { pixelRatioFor } from "../gameView"
import {
  createQualityWatch,
  isDrawnBySoftware,
  PLAINEST,
  QUALITY_STEPS,
} from "../quality"
import { createRaidView, type RaidView } from "../raid/raidView"
import type { SpacePoint } from "../space"
import { createSurfaces } from "../surfaces"
import { createArenaScene } from "./arenaScene"
import {
  aimYardCamera,
  createYardCamera,
  spotIn,
  yardToScreen,
  type YardView,
} from "./camera"
import { createCast } from "./cast"
import { createDrawnTime } from "./drawnTime"
import { createEffects } from "./effects"
import { createFlying, createMarks, GUN } from "./flying"
import { createPlaces } from "./places"

const UNITS = 3200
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
/** All stands still for so long, in ms, when somebody bursts or this player is hurt. */
const STOPS = { burst: 45, last: 220, hurt: 70 }
/** And then not again for so long. */
const APART = 170
/** The muzzle's light, and how quickly it is gone, in seconds. */
const MUZZLE = { bright: 15, fades: 0.06 }

/** A picture of the fight that was drawn, for what is over it. */
export type YardPicture = Readonly<{
  yard: Yard
  /** The moment that is drawn, in steps. */
  now: number
  /** Where somebody or something is in the window. */
  toScreen: (point: SpacePoint) => ScreenPoint
  pixelsPerTile: number
  /** Where a fighter or a guest is drawn, in tiles, by their id. */
  placeOf: (id: string) => SpacePoint | undefined
}>

type Options = Readonly<{
  playerId: string
  getFrame: () => Readonly<{
    previous: GameState
    current: GameState
    alpha: number
  }>
  /** What this player does right now, between two steps. */
  live: () => PlayerInput
  aimsBy: () => "mouse" | "stick"
  container: HTMLElement
  onDraw?: (picture: YardPicture) => void
  onHappening?: (what: Happening) => void
  stillHere?: () => void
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

/** Draws a fight over the whole window, or is null where the browser can't. */
export const createYardView = ({
  playerId,
  getFrame,
  live,
  aimsBy,
  container,
  onDraw,
  onHappening,
  stillHere = () => {},
}: Options) => {
  const first = getFrame().current.yard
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

  const arena = arenaOf(first.arena)
  const players = Object.keys(first.fighters)
  const numbers = first.raid ? RAID_YARD : YARD
  const surfaces = createSurfaces(stillHere)
  const scene = new Scene()
  scene.background = new Color(NIGHT)
  const { toMouse, toStick } = first.raid
    ? OUTSIDE
    : { toMouse: TO_MOUSE, toStick: TO_STICK }
  /** Where one goes out and sees only what is before one. */
  const raid = first.raid ? createRaidView(arena, surfaces.material) : null
  const ground =
    raid?.ground ?? createArenaScene(ARENAS.front, surfaces.material)
  stillHere()
  const cast = createCast(surfaces, players, first.raid !== undefined)
  stillHere()
  const effects = createEffects(surfaces.material, playerId)
  const flying = createFlying(arena, effects.drip)
  const marks = createMarks(players, playerId)
  const muzzles = new Map(
    players.map((id) => [id, new PointLight(0xffb766, 0, 7, 1.7)]),
  )
  if (raid) scene.add(raid.lies)
  scene.add(
    ...[ground.group, cast.group, effects.group, flying.group, marks.group],
    ...muzzles.values(),
  )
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
  const fitWindow = () => {
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const ratio = pixelRatioFor(
      ...([{ width, height }, window.devicePixelRatio] as const),
      QUALITY_STEPS[step].ratio,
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
  const watch = createYardWatch()
  const shown = new Map<string, SpacePoint>()
  /** Everything stands still until then. */
  let heldUntil = 0
  let drawnAt: number | null = null
  let before = 0
  let seed = first.seed
  /** What the middle of the picture is, in tiles, and where the mouse is seen from it. */
  let middle: Readonly<{ x: number; z: number }> | null = null
  let mouse: ScreenPoint | null = null
  let view: YardView = {
    ...{ width: 1, height: 1, pixelsPerTile: 1 },
    middle: { x: 0, z: 0 },
  }
  let own: Point | null = null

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
    input: PlayerInput,
  ): Point => {
    const fighter = current.fighters[id]
    const old = previous.fighters[id] ?? fighter
    const isOver = current.phase.kind === "lost" || current.phase.kind === "won"
    if (id !== playerId || fighter.down || isOver)
      return places(id, old, fighter, ahead, passed)
    if (ahead < 0) return places(id, old, fighter, ahead, passed)
    const { fighter: next } = stepFighter(
      ...([
        arena,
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

  const follow = ({ x, y }: Point, aim: number, passed: number) => {
    const { width, height } = size
    const pixelsPerTile = Math.sqrt(width * height) / TILES
    let ahead = { x: 0, z: 0 }
    if (aimsBy() === "stick") {
      const angle = (aim / TURN) * 2 * Math.PI
      ahead = { x: Math.cos(angle) * toStick, z: Math.sin(angle) * toStick }
    } else if (mouse) {
      // By the window and not by the place under it, which moves with the picture
      const still = { width, height, pixelsPerTile, middle: { x: 0, z: 0 } }
      const to = spotIn(still, mouse)
      ahead = { x: to.x * toMouse, z: to.z * toMouse }
    }
    const { width: wide, depth: deep } = ground.size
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
    fitWindow()
    const { previous, current, alpha } = getFrame()
    const [was, yard] = [previous.yard, current.yard]
    if (!was || !yard) return
    const seconds = Math.min(0.1, Math.max(0, at - before) / 1000)
    before = at
    if (yard.seed !== seed) {
      ;({ seed } = yard)
      places = createPlaces()
      raid?.forget()
      middle = null
    }
    for (const what of watch(yard, current.step)) happen(what, at)
    const isHeld = at < heldUntil
    const now = time({ step: current.step, alpha, at, isHeld })
    const passed = Math.max(0, now - (drawnAt ?? now))
    drawnAt = now
    const ahead = now - current.step
    // Small things stand still too.
    const moving = isHeld ? 0 : seconds
    const input = live()
    const moment = [current.step, ahead, passed] as const
    shown.clear()
    cast.begin(yard.foes)
    const inTiles = ({ x, y }: Point): SpacePoint => ({
      ...{ x: x / UNITS, y: 0, z: y / UNITS },
    })
    const viewers: Parameters<RaidView["look"]>[0][number][] = []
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
      const aim = isOwn ? (input.fight?.aim ?? fighter.aim) : fighter.aim
      const seen: Fighter = fighter
      const viewer = { id, ...place, aim, stands: fighter.stands ?? null }
      if (isOwn) viewers.unshift(viewer)
      else if (!fighter.away) viewers.push(viewer)
      cast.showFighter(id, seen, spot, aim, now, moving)
      marks.showRing(id, spot.x, spot.z, !fighter.away)
      if (isOwn) {
        follow(place, aim, seconds)
        const angle = (aim / TURN) * 2 * Math.PI
        marks.showCross(
          aimsBy() === "stick" && !fighter.down
            ? {
                x: spot.x + Math.cos(angle) * 5,
                z: spot.z + Math.sin(angle) * 5,
              }
            : null,
        )
      }
      const light = muzzles.get(id)
      if (light && light.intensity > 0)
        light.intensity = Math.max(
          0,
          light.intensity - (MUZZLE.bright * seconds) / MUZZLE.fades,
        )
    }
    raid?.look(viewers, now, seconds)
    raid?.keep({ ...yard.foes, ...yard.raid?.lies })
    raid?.showLies(yard.raid?.lies ?? {}, now)
    cast.carries(yard.raid?.carries)
    const drawnFoes = new Map<string, Point>()
    for (const [id, foe] of Object.entries(yard.foes)) {
      const place = places(id, was.foes[id] ?? foe, foe, ahead, passed)
      const share = raid?.shown(id, place) ?? 1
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
        ground.size.width,
        ground.size.depth,
        share,
      )
      if (foe.does === "runs" && Math.random() < seconds * 18)
        effects.dust(spot.x, spot.z)
    }
    cast.end()
    const foeAt = (id: string, foe: Point) => drawnFoes.get(id) ?? foe
    flying.showShots(yard, current.step, now)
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
    flying.showLanes(known, now, foeAt)
    const shaken = effects.show(moving, motion.matches)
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
      ...{ yard, now, pixelsPerTile: view.pixelsPerTile },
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
      raid?.showEverything()
      aimYardCamera(camera, {
        ...{ width: 1, height: 1, pixelsPerTile: 1 / 60 },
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
  takeIn()
  canvas.addEventListener("webglcontextrestored", takeIn)

  let nextFrame = 0
  const onFrame = (at: number) => {
    nextFrame = requestAnimationFrame(onFrame)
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
      cancelAnimationFrame(nextFrame)
      canvas.removeEventListener("webglcontextrestored", takeIn)
      finish?.dispose()
      raid?.dispose()
      for (const each of [ground, cast, effects, flying, marks, surfaces])
        each.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
export type YardScreen = NonNullable<ReturnType<typeof createYardView>>
