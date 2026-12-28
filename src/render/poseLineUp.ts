import { Color, Group, Mesh, Scene } from "three"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGame } from "@/src/sim/state"
import { middleOf, type World } from "@/src/sim/world"
import { createActor, type Doing } from "./acting"
import { keyIn } from "./crowd"
import { daylightAt } from "./daylight"
import { createFigure } from "@/src/shared/render/figures"
import { createGameView } from "./gameView"
import type { InnScene } from "./innScene"
import { reachedOut } from "./handing"
import { createLife, rhythmOf } from "./life"
import { createLights } from "./lights"
import { makePeopleShapes } from "./people"
import { POSE_NAMES, toolAt } from "./poses"
import { buildRoom } from "./room"
import { createShine } from "./shine"
import { toSpace } from "@/src/shared/render/space"
import type { OwnSpot, Side } from "@/src/shared/render/stance"
import { createSurfaces } from "@/src/shared/render/surfaces"
import { KEY_COLORS, keyShape } from "./keys"
import { toolShapes } from "./toolShapes"
import { createTools, toolMeshes } from "./tools"
import { buildWallThings } from "./windowsAndLamps"

/*
 * Everybody in every pose side by side in the hallway, for screenshots: `?poses`
 * in the address, and `?poses=2` for the next page. Whatever is added to `POSES`
 * turns up here by itself. It isn't loaded in normal play.
 */

const PEOPLE = ["manager 1", "manager 2", "guest"] as const

type Shown = Readonly<{
  name: string
  reachesFor: OwnSpot | null
  /** Only a key, which one hand has */
  carrying: Side | null
}> &
  Pick<Doing, "pose" | "isWalking" | "pace">
/** Walking on the spot, as fast as players do. */
const paceOf = (speed: number) =>
  (speed * CONFIG.stepsPerSecond) / CONFIG.unitsPerTile
const STANDING = {
  ...({ pose: "stand", carrying: null, isWalking: false } as const),
  reachesFor: null,
  pace: paceOf(CONFIG.playerSpeed),
}
const SHOWN: readonly Shown[] = [
  ...POSE_NAMES.map((pose) => ({ ...STANDING, name: pose, pose })),
  { ...STANDING, name: "key", carrying: "right" },
  { ...STANDING, name: "walk", isWalking: true },
  {
    ...{ ...STANDING, name: "run", isWalking: true },
    pace: paceOf(CONFIG.running.speed),
  },
  { ...STANDING, name: "walk with key", carrying: "right", isWalking: true },
  // A key on its hook, and one for somebody else
  { ...STANDING, name: "take", reachesFor: { x: -0.1, y: 1.35, z: 0.7 } },
  { ...STANDING, name: "give", reachesFor: { x: -0.06, y: 0.82, z: 0.6 } },
]
/** How often a hand goes out, in seconds. */
const REACH_EVERY = 1.4
/** How many of them there is room for at once. */
const ON_A_PAGE = 4
export const PAGES = Math.ceil(SHOWN.length / ON_A_PAGE)

/** Where they stand, in tiles: one row from the front, and one from behind. */
const ROWS = [
  { z: 9, heading: Math.PI / 4 },
  { z: 7.7, heading: Math.PI / 4 + Math.PI },
]
const COLUMNS = { from: 1.7, apart: 1.27 }

type Poser = Shown &
  Readonly<{ who: number; x: number; z: number; heading: number }>

/**
 * Who stands where on a page, counting from 1. The last is as far as it goes.
 * Rows and columns are in tiles from the hallway's corner.
 */
export const planPoses = (world: World, wanted: number): Poser[] => {
  const page = Math.min(PAGES, Math.max(1, wanted || 1))
  const corner = toSpace(world.rooms.hallway)
  return SHOWN.slice((page - 1) * ON_A_PAGE, page * ON_A_PAGE).flatMap(
    (shown, i) =>
      PEOPLE.flatMap((person, who) =>
        ROWS.map((row) => ({
          ...{ ...shown, ...row, who },
          name: `${person}: ${shown.name}`,
          x:
            corner.x + COLUMNS.from + (i * PEOPLE.length + who) * COLUMNS.apart,
          z: corner.z + row.z,
        })),
      ),
  )
}

export const createPoseScene = (world: World, page: number): InnScene => {
  const { hallway } = world.rooms
  const scene = new Scene()
  const outside = new Color()
  scene.background = outside
  const surfaces = createSurfaces()
  const { material } = surfaces
  const lights = createLights([[hallway]])
  lights.light(material)
  lights.moveTo([hallway])
  const shine = createShine()
  const { pane, shade } = shine
  const everyone = new Group()
  scene.add(
    lights.group,
    buildRoom(hallway, material, CONFIG).group,
    buildWallThings(hallway, { solid: material, pane, shade }),
    everyone,
  )

  const { managers, dressed } = makePeopleShapes()
  const brass = keyShape(KEY_COLORS[0], "1")
  const shapes = [...managers, dressed[0]]
  const shapesOfTools = toolShapes()
  const makeTools = () =>
    toolMeshes(shapesOfTools, (shape) => new Mesh(shape, material))
  const posers = planPoses(world, page).map((poser) => {
    const cloth = surfaces.makeMaterial()
    lights.light(cloth)
    const figure = createFigure(shapes[poser.who], cloth)
    const { mesh } = figure
    mesh.name = poser.name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.position.set(poser.x, 0, poser.z)
    mesh.rotation.y = poser.heading
    everyone.add(mesh)
    const key = new Mesh(brass, material)
    key.name = `key of ${poser.name}`
    key.rotation.y = Math.PI / 4
    if (poser.carrying) scene.add(key)
    const tools = createTools(makeTools)
    tools.nameAfter(poser.name)
    if (PEOPLE[poser.who] !== "guest") mesh.add(tools.group)
    const live = createLife(rhythmOf(poser.name))
    return { poser, figure, key, tools, live, actor: createActor() }
  })

  return {
    scene,
    show({ current, alpha }, _playerId, reducedMotion = false) {
      const step = current.step + alpha
      const daylight = daylightAt(minuteOfDayAt(step, CONFIG))
      lights.follow(daylight)
      shine.follow(daylight)
      outside.copy(daylight.outside)
      const seconds = step / CONFIG.stepsPerSecond
      const job = { x: 0, z: 0.85 }
      const reached = reducedMotion ? 1 : reachedOut(seconds % REACH_EVERY)
      for (const { poser, figure, key, tools, live, actor } of posers) {
        const { pose, reachesFor, isWalking } = poser
        const doing = {
          ...poser,
          walked: seconds * poser.pace,
          beat: 0,
          job,
          reach: reachesFor && {
            ...{ side: "right" as const, spot: reachesFor, share: reached },
          },
        }
        const stance = actor.act(doing, seconds, reducedMotion)
        const isAtRest = pose === "stand" && !isWalking && !reachesFor
        figure.hold(live(stance, isAtRest, seconds, reducedMotion))
        const moment = { seconds, isCalm: reducedMotion, job }
        tools.show(isWalking ? null : toolAt(pose, moment))
        figure.mesh.updateWorldMatrix(true, true)
        if (poser.carrying) keyIn(figure, poser.carrying, key.position)
      }
      // Whatever room the player is in, the line-up is in the hallway.
      return middleOf(hallway.floors[0])
    },
    showEverything() {},
    prepare: () => "ready",
    growTo: () => {},
    setQuality: ({ plain }) => lights.setPlain(plain),
    dispose() {
      scene.traverse((object) => {
        if (object instanceof Mesh) object.geometry.dispose()
      })
      posers.forEach(({ figure }) => figure.dispose())
      for (const each of [lights, shine, surfaces]) each.dispose()
    },
  }
}

/** Midday, when all of them are easiest to see. */
const HOURS_IN = 7

/** Draws a page of the line-up until it is disposed of. */
export const showPoses = (
  world: World,
  container: HTMLElement,
  page: number,
) => {
  const state = createGame(world, { seed: 1, players: ["p1"] })
  const start = Math.round((HOURS_IN / 24) * CONFIG.stepsPerDay)
  return createGameView({
    ...{ world, container, playerId: "p1" },
    getFrame() {
      const steps = (performance.now() / 1000) * CONFIG.stepsPerSecond
      const now = { ...state, step: start + Math.floor(steps) }
      return { previous: now, current: now, alpha: steps % 1 }
    },
    createScene: (inn) => createPoseScene(inn, page),
  })
}
