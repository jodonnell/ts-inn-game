import {
  Color,
  Group,
  PlaneGeometry,
  Scene,
  BufferGeometry,
  type Object3D,
} from "three"
import { CONFIG } from "@/src/sim/config"
import { staffIn } from "@/src/sim/staff"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { createCartView } from "./cartView"
import { conditionOf } from "./condition"
import { createCrowd } from "./crowd"
import { createDripsView } from "./dripping"
import { secondsOf, type Frame } from "./frame"
import { createGoalMarks } from "./goals"
import { createInnLight } from "./innLight"
import { createLeaksView } from "./leaksView"
import { createLooseThings, spotOn } from "./looseThings"
import { createMudView } from "./mudView"
import { createProps } from "./props"
import { roomsInView } from "@/src/sim/doors"
import { isUnlit } from "@/src/sim/projects"
import { growthOf } from "@/src/sim/wings"
import { setsInView } from "./inView"
import type { IsRung } from "./deskBell"
import type { DoorCards } from "./doorSignViews"
import { createGlintLook } from "./glint"
import { createGrowth, shapesIn, type Preparing, type Unit } from "./growing"
import { createRoomBuilder } from "./innRooms"
import type { RoomNames } from "./keyViews"
import { createLights, shadeWindowLight } from "./lights"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import type { RoomViews, Whole } from "./roomViews"
import type { Spot } from "./seeThrough"
import type { MoreView, Stage } from "./stage"
import { createStirring } from "./stirring"
import type { Quality } from "@/src/shared/render/quality"
import { createSwings } from "./swinging"
import { createShine } from "./shine"
import { placeBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import { toStanding } from "./stairs"
import { createDogs } from "./dogs"
import { createSteamView } from "./steam"
import { createSurfaces } from "@/src/shared/render/surfaces"
import { createSurroundings } from "./surroundings"
import { restUnseen } from "./unseen"

export type { DoorCards, RoomNames }

export type InnScene = Readonly<{
  scene: Scene
  /**
   * Shows the room a player is in, and every room that an open door joins to
   * it, with everyone and everything in them, and says where that player is
   * drawn. It shows only the background if they aren't
   * in the game. With reduced motion, rain doesn't fall, nobody bobs and
   * lightning only glows.
   */
  show: (
    frame: Frame,
    playerId: string,
    reducedMotion?: boolean,
  ) => Place | undefined
  /**
   * Builds a bit of the inn that this one is about to become, or has the graphics card take in
   * a bit of it with the next picture, for `growTo` to be quick. It says which.
   */
  prepare: (world: World) => Preparing
  /**
   * Has the inn be this one from the next picture on, with another wing. Rooms that it had
   * just so stay as they are.
   */
  growTo: (world: World) => void
  /** Shows every shape that this quality has, for the graphics card to take in. */
  showEverything: () => void
  setQuality: (quality: Quality) => void
  /** Frees everything. The scene can't be drawn again. */
  dispose: () => void
}>

/** How high people have to be seen from, and how far out a hand with a key is. */
const CHEST = { height: 0.5, reach: 0.6 }
/** Where at least someone's head is. */
const HEAD = { height: 0.8, reach: 0.3 }

/** The whole inn in 3D. Everything is made here, and later only moved. */
export const createInnScene = (
  world: World,
  config = CONFIG,
  roomNames: RoomNames = {},
  doorCards: DoorCards = {
    doNotDisturb: "Do not disturb",
    makeUpRoom: "Make up room",
    reserved: "Reserved",
    opens: {
      ...{ friday: "Opens Friday", saturday: "Opens Saturday" },
      ...{ sunday: "Opens Sunday", monday: "Opens Monday" },
      ...{ tuesday: "Opens Tuesday", wednesday: "Opens Wednesday" },
      thursday: "Opens Thursday",
    },
  },
  conditionIn = conditionOf,
  isBellRung: IsRung = () => false,
  /** Called over and over, as it takes long: see `createGameView`. */
  stillHere = () => {},
  more: readonly ((stage: Stage) => MoreView)[] = [],
): InnScene => {
  const scene = new Scene()
  const surfaces = createSurfaces(stillHere)
  const { material } = surfaces

  /**
   * Every set of rooms that can be in view at once, now or once the inn has grown: shaders are
   * made for the largest of them, and making them anew in the middle of a game would be felt.
   */
  const sets = growthOf(world).flatMap((inn) =>
    setsInView(inn).map((maps) => maps.map((map) => inn.rooms[map])),
  )
  const lights = createLights(sets)
  lights.light(material)
  const shine = createShine()
  const surroundings = createSurroundings(sets, Object.values(world.rooms))
  const outside = new Color()
  const stirring = createStirring(config)
  scene.background = outside
  /** Everything but the light. */
  const inn = new Group()
  inn.add(surroundings.object)
  scene.add(lights.group, inn)

  const swings = createSwings()
  let isPlain = false
  /** The maps of the rooms that the lights are in, in one. */
  let litRooms: string | undefined

  /** Every room, with what is in it. */
  const units = new Map<string, Unit>()
  const ofRooms = <T>(what: (each: RoomViews) => T) =>
    [...units.values()].map(({ views }) => what(views))
  /** The inn as it is now: it can grow. */
  let now = world
  const shared = new Map<string, unknown>()
  const roomOf = (map: string) => units.get(map)!.room
  const stage: Stage = {
    get world() {
      return now
    },
    ...{ config, inn, material, roomOf },
    materialOf: (map) => roomOf(map).material,
    meshOf(shape, name, own = material) {
      const mesh = readyMesh(shape, own, name, SHADED)
      shadeWindowLight(mesh)
      return mesh
    },
    markOf: (shape, name) => goalMarks.mark(shape, name),
    shared<T>(name: string, make: () => T) {
      if (!shared.has(name)) shared.set(name, make())
      return shared.get(name) as T
    },
  }
  const { meshOf } = stage

  /** On where what this player has in hand goes. */
  const goalMarks = createGoalMarks(stage, config, () =>
    ofRooms(({ marks }) => marks),
  )
  inn.add(goalMarks.group)

  const props = createProps(stage, shine)
  /** Makes one for a person: see `makeMaterial`. */
  const personMaterial = () => {
    const cloth = surfaces.makeMaterial()
    lights.light(cloth)
    return cloth
  }
  const crowd = createCrowd(
    stage,
    { material: personMaterial, ...props.inHand },
    config,
  )
  inn.add(crowd.group, crowd.spares)
  stillHere()

  const showDrips = createDripsView(stage, crowd.standingAt)

  const dogs = createDogs(stage, config, personMaterial)
  const others = more.map((create) => create(stage))
  inn.add(dogs.group, ...others.map(({ mesh }) => mesh))
  stillHere()

  const cart = createCartView(stage, crowd.pusherOf)
  const looseThings = createLooseThings(stage, crowd, props, {
    ofRooms: () => ofRooms(({ loose }) => loose),
    piecesOn: cart.piecesOn,
  })
  const steam = createSteamView(config, looseThings.trayOn)
  inn.add(steam.group)
  stillHere()

  const mud = createMudView(stage)
  const glints = createGlintLook()
  const leaks = createLeaksView(stage)
  inn.add(leaks.group)

  // Those that nothing may be using yet.
  for (const shape of [
    ...[...mud.shapes, ...leaks.shapes],
    ...looseThings.spares,
  ])
    crowd.spares.add(meshOf(shape, "spare"))

  // So that its shader is there before the stairs that need it are
  crowd.spares.add(readyMesh(new PlaneGeometry(), surfaces.mask, "spare"))

  const buildRoom = createRoomBuilder(config, conditionIn, {
    ...{ surfaces, lights, shine },
    stirring,
  })
  const whole: Whole = {
    ...{ crowd, props, shine, glints, looseThings, goalMarks },
    ...{ personMaterial, conditionIn, isBellRung, roomNames, doorCards },
    isRackSeen: (map, room) => units.get(map)!.views.isRackSeen(room),
  }
  const growth = createGrowth({
    ...{ stage, units, whole, buildRoom, shared, stillHere },
    setWorld(next) {
      now = next
    },
  })
  // Most is out of view, as are most rooms: see growing.ts.
  inn.children.forEach(restUnseen)
  growth.growTo(world)
  scene.add(growth.takingIn)

  /** What no door may hide: this much of everyone, and what is on floors. */
  const spotsToSee = (state: GameState, person: typeof CHEST): Spot[] => [
    ...[
      ...state.players,
      ...state.guests,
      ...staffIn(state),
      ...(state.dog ? [state.dog] : []),
    ].map(({ place }) => ({
      ...toStanding(stage.world, place, person.height, config),
      reach: person.reach,
    })),
    ...state.mud.map((mud) => spotOn(mud, mud, config)),
    ...looseThings.spotsOnFloors(state),
  ]

  const light = createInnLight(
    ...([stage, { lights, shine, surroundings, outside }] as const),
  )

  /** What is left out of the plainest picture. */
  const inTheAir = () =>
    [...units.values()].flatMap(({ room }) =>
      room.air.flatMap(({ children: all }) => all),
    )
  /** Which of the things in rooms cast a shadow where they can. */
  const casts = new WeakMap<Object3D, boolean>()
  /**
   * Shadows are worked out only for the room one is in: past it, things are
   * left out, as they would be worked out for nothing.
   */
  const castShadows = (room: Group, can: boolean) => {
    room.traverse((object) => {
      if (!casts.has(object)) casts.set(object, object.castShadow)
      object.castShadow = can && casts.get(object)!
    })
  }

  return {
    scene,
    show(frame, playerId, reducedMotion = false) {
      const { previous, current, alpha, ownAlpha = alpha } = frame
      const viewer = current.players.find(({ id }) => id === playerId)
      const map = viewer && roomAt(stage.world, viewer.place)
      const shown =
        map === undefined ? [] : roomsInView(stage.world, current.doors, map)
      const unseen = others.flatMap(
        (each) => each.unseen?.(current, shown) ?? [],
      )
      const drawn = shown.filter((name) => !unseen.includes(name))
      // Only when they change, as that takes a while
      const lit = drawn.join()
      if (drawn.length > 0 && lit !== litRooms) {
        litRooms = lit
        lights.moveTo(drawn.map((name) => roomOf(name).room))
        surroundings.moveTo(drawn.map((name) => roomOf(name).room))
        units.forEach(({ room }, name) =>
          castShadows(room.group, name === drawn[0]),
        )
      }
      // Before the lights, which are off there
      const dark = [
        ...others.flatMap(
          (each) => each.dark?.(current, shown, reducedMotion) ?? [],
        ),
        ...shown.filter((name) => isUnlit(stage.world, current, name)),
      ]
      light.showDark(current, shown, dark)
      const spot = viewer ? toSpace(viewer.place, 0, config) : null
      const now = light.showLight(frame, reducedMotion, spot, shown)
      inn.visible = viewer !== undefined
      if (!viewer || map === undefined) return undefined
      units.forEach(({ room }, name) => {
        room.group.visible = drawn.includes(name)
      })
      const ownDoors = stage.world.rooms[map].doors.map(({ id }) => id)
      const seconds = secondsOf(frame, config)
      const openOf = swings.at(current.doors, seconds, reducedMotion)
      for (const name of shown) {
        const sideOf = (id: string) => {
          if (name === map) return "own"
          return ownDoors.includes(id) ? "beyond" : "apart"
        }
        const { showDoors, showDisrepair } = roomOf(name)
        showDoors(current.doors, sideOf, openOf)
        showDisrepair(current)
      }
      const [standing, past] = [CHEST, HEAD].map((person) =>
        spotsToSee(current, person),
      )
      for (const { seeThrough } of ofRooms((each) => each))
        seeThrough.show(
          ...([standing, past, shown, openOf, seconds, reducedMotion] as const),
        )
      crowd.spares.visible = false
      mud.show(current, shown)
      leaks.show(frame, shown, reducedMotion)
      stirring.follow(frame, reducedMotion)
      crowd.show(frame, playerId, shown, reducedMotion)
      showDrips(frame, reducedMotion)
      // After the crowd, as it knows who has lain down
      glints.begin()
      const moment = {
        ...{ frame, playerId, shown, own: map, seconds },
        isCalm: reducedMotion,
      }
      for (const { views } of units.values()) views.show(moment)
      dogs.show(frame, shown, seconds, reducedMotion)
      others.forEach((each) => each.show(current, shown, moment, crowd.trayOf))
      // Before what is on it
      cart.show(current, shown, map)
      looseThings.show(current, shown, map)
      steam.show(frame, reducedMotion)
      const more = others.flatMap(({ glows }) => glows?.() ?? [])
      light.showGlows(frame, shown, reducedMotion, now, more)
      const [led] = others.flatMap(
        ({ leads }) => leads?.(current, playerId) ?? [],
      )
      goalMarks.show(frame, playerId, seconds, reducedMotion, led)
      const before = previous.players.find(({ id }) => id === playerId)
      return placeBetween(before?.place, viewer.place, ownAlpha)
    },
    prepare: growth.prepare,
    growTo(next) {
      growth.growTo(next)
      // The lights go by rooms that may be others now.
      litRooms = undefined
      light.forget()
      for (const each of inTheAir()) each.visible = !isPlain
    },
    setQuality(quality) {
      isPlain = quality.plain
      lights.setPlain(isPlain)
      for (const each of inTheAir()) each.visible = !isPlain
    },
    showEverything() {
      for (const { seeThrough } of ofRooms((each) => each)) seeThrough.showAll()
      // Which has the air of dark rooms in view until they are shown again.
      light.forget()
      growth.takeInAll()
      const air = new Set(isPlain ? inTheAir() : [])
      inn.traverse((object) => {
        object.visible = !air.has(object)
      })
    },
    dispose() {
      growth.dispose()
      const shapes = shapesIn([scene])
      for (const each of shared.values())
        if (each instanceof BufferGeometry) shapes.add(each)
      shapes.forEach((shape) => shape.dispose())
      const all = [
        ...[surfaces, shine, lights, surroundings],
        ...[crowd, dogs, goalMarks],
        ...[...units.values()].flatMap(({ room, views }) => [room, views]),
        ...[glints, steam],
      ]
      for (const each of all) {
        each.dispose()
      }
    },
  }
}
