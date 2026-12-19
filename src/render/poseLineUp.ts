import { Color, Group, Mesh, Scene } from "three"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGame } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { createActor, POSE_NAMES, type Doing } from "./acting"
import { keyIn } from "./crowd"
import { daylightAt } from "./daylight"
import { createFigure } from "./figures"
import { createGameView } from "./gameView"
import type { InnScene } from "./innScene"
import { createLights } from "./lights"
import { makePeopleShapes } from "./people"
import { buildRoom } from "./room"
import { createShine } from "./shine"
import { createSurfaces } from "./surfaces"
import { KEY_COLORS, keyShape } from "./things"
import { buildWallThings } from "./wallThings"

/*
 * Everybody in every pose side by side in the hallway, for screenshots: `?poses`
 * beside `?new`, and `?poses=2` for the next page. Whatever is added to `POSES`
 * turns up here by itself. It isn't loaded in normal play.
 */

const PEOPLE = ["manager 1", "manager 2", "guest"] as const

type Shown = Readonly<{ name: string }> &
  Pick<Doing, "pose" | "carrying" | "isWalking">
const SHOWN: readonly Shown[] = [
  ...POSE_NAMES.map((pose) => ({
    ...{ name: pose, pose, carrying: null, isWalking: false },
  })),
  { name: "key", pose: "stand", carrying: "right", isWalking: false },
  { name: "walk", pose: "stand", carrying: null, isWalking: true },
  { name: "walk with key", pose: "stand", carrying: "right", isWalking: true },
]
/** How many of them there is room for at once. */
const ON_A_PAGE = 6
export const PAGES = Math.ceil(SHOWN.length / ON_A_PAGE)

/** Where they stand, in tiles: one row from the front, and one from behind. */
const ROWS = [
  { z: 9.3, heading: Math.PI / 4 },
  { z: 7.7, heading: Math.PI / 4 + Math.PI },
]
const COLUMNS = { from: 1.7, apart: 1.27 }

type Poser = Shown &
  Readonly<{ who: number; x: number; z: number; heading: number }>

/** Who stands where on a page, counting from 1. */
export const planPoses = (page: number): Poser[] =>
  SHOWN.slice((page - 1) * ON_A_PAGE, page * ON_A_PAGE).flatMap((shown, i) =>
    PEOPLE.flatMap((person, who) =>
      ROWS.map((row) => ({
        ...{ ...shown, ...row, who },
        name: `${person}: ${shown.name}`,
        x: COLUMNS.from + (i * PEOPLE.length + who) * COLUMNS.apart,
      })),
    ),
  )

/** Walking on the spot, at the pace of players. */
const PACE = (CONFIG.playerSpeed * CONFIG.stepsPerSecond) / CONFIG.unitsPerTile

export const createPoseScene = (world: World, page: number): InnScene => {
  const { hallway } = world.maps
  const scene = new Scene()
  const outside = new Color()
  scene.background = outside
  const surfaces = createSurfaces()
  const { material } = surfaces
  const lights = createLights([hallway])
  lights.light(material)
  lights.moveTo(hallway)
  const shine = createShine()
  const { pane, shade } = shine
  const everyone = new Group()
  scene.add(
    lights.group,
    buildRoom(hallway, material, CONFIG),
    buildWallThings(hallway, { solid: material, pane, shade }),
    everyone,
  )

  const { managers, guest } = makePeopleShapes()
  const brass = keyShape(KEY_COLORS[0], "1")
  const shapes = [...managers, guest.wet]
  const posers = planPoses(page).map((poser) => {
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
    return { poser, figure, key, actor: createActor() }
  })

  return {
    scene,
    show({ current, alpha }, playerId, reducedMotion = false) {
      const step = current.step + alpha
      const daylight = daylightAt(minuteOfDayAt(step, CONFIG))
      lights.follow(daylight)
      shine.follow(daylight)
      outside.copy(daylight.outside)
      const seconds = step / CONFIG.stepsPerSecond
      for (const { poser, figure, key, actor } of posers) {
        const doing = { ...poser, walked: seconds * PACE, pace: PACE, beat: 0 }
        figure.hold(actor.act(doing, seconds, reducedMotion))
        figure.mesh.updateWorldMatrix(true, true)
        if (poser.carrying) keyIn(figure, poser.carrying, key.position)
      }
      return current.players.find(({ id }) => id === playerId)?.place
    },
    showEverything() {},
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
