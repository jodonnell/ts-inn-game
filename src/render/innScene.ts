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
import { createAlarmClockViews } from "./alarmClocks"
import { createBatView } from "./bat"
import { createCartView } from "./cartView"
import { conditionOf } from "./condition"
import { createCrowd } from "./crowd"
import { createDripsView } from "./dripping"
import { createFoamView } from "./foam"
import { secondsOf, type Frame } from "./frame"
import { createGoalMarks } from "./goals"
import { createInnLight } from "./innLight"
import { createLeavesView } from "./leaves"
import { createLeaksView } from "./leaksView"
import { createLooseThings, spotOn } from "./looseThings"
import { createMudView } from "./mudView"
import { createSnowballView } from "./snowballs"
import { createProps } from "./props"
import { roomsInView } from "@/src/sim/doors"
import { growthOf } from "@/src/sim/wings"
import { setsInView } from "./inView"
import { createChildrenView } from "./children"
import { withNappers } from "@/src/sim/naps"
import { createMats } from "./mats"
import type { IsRung } from "./deskBell"
import type { DoorCards } from "./doorSignViews"
import { createGlintLook } from "./glint"
import { createGrowth, shapesIn, type Preparing, type Unit } from "./growing"
import { createRoomBuilder } from "./innRooms"
import type { RoomNames } from "./keyViews"
import { createLights, shadeWindowLight } from "./lights"
import { createTrevor } from "./mice"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import type { RoomViews, Whole } from "./roomViews"
import type { Spot } from "./seeThrough"
import type { MoreView, Stage } from "./stage"
import { createStirring } from "./stirring"
import { createWeddingRingView } from "./weddingRing"
import { createVeilView } from "./weddingVeil"
import { createToddler } from "./toddler"
import { withVisitorInBed } from "@/src/sim/visitor"
import { watchedAt } from "@/src/sim/lookingOut"
import type { Quality } from "@/src/shared/render/quality"
import { createSwings } from "./swinging"
import { createRingView } from "./ring"
import { createShine } from "./shine"
import { placeBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import { toStanding } from "./stairs"
import { createDogs } from "./dogs"
import { createGeese } from "./geese"
import { createHenView } from "./henView"
import { createSkunkView } from "./skunkView"
import { createRaccoons } from "./raccoons"
import { createSwarmView } from "./swarm"
import { createSmokeView } from "./smoke"
import { createSteamView } from "./steam"
import { createTeethView } from "./teeth"
import { createSpareBedView } from "./spareBed"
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
    shared<T>(name: string, make: () => T) {
      if (!shared.has(name)) shared.set(name, make())
      return shared.get(name) as T
    },
  }
  const { meshOf } = stage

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
  const children = createChildrenView(stage, personMaterial, config)
  inn.add(children.group)
  const toddler = createToddler(stage, config, personMaterial)
  inn.add(toddler.group)
  stillHere()

  const showDrips = createDripsView(stage, crowd.standingAt)

  const trevor = createTrevor(stage, personMaterial())
  const raccoons = createRaccoons(stage, config, personMaterial)
  const geese = createGeese(stage, config, personMaterial)
  const bat = createBatView(stage, config, material)
  const dogs = createDogs(stage, config, personMaterial)
  const skunk = createSkunkView(stage, config, personMaterial)
  const spareBed = createSpareBedView(stage, config, material)
  const mats = createMats(stage, config, personMaterial())
  const weddingRing = createWeddingRingView(stage, config)
  const others = more.map((create) => create(stage))
  const veil = createVeilView(crowd.headOf)
  const ring = createRingView(stage, personMaterial(), config)
  const smoke = createSmokeView(stage, config)
  inn.add(
    ...[trevor.mesh, raccoons.group, geese.group, bat.group],
    ...[dogs.group, skunk.group, spareBed.mesh, mats.group],
    ...[
      ...others.map(({ mesh }) => mesh),
      weddingRing.group,
      veil.group,
      ring.mesh,
      smoke.group,
    ],
  )
  stillHere()

  const showTeeth = createTeethView(stage, crowd.keyOf)
  const showAlarmClocks = createAlarmClockViews(stage)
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
  const hen = createHenView(stage)
  const foam = createFoamView(stage)
  const leaks = createLeaksView(stage)
  inn.add(leaks.group)
  const snowballs = createSnowballView(stage)
  const leaves = createLeavesView(stage)
  const swarm = createSwarmView(stage)

  // Those that nothing may be using yet.
  for (const shape of [
    ...[...mud.shapes, ...foam.shapes, ...leaks.shapes],
    ...[snowballs.shape, ...hen.spares],
    ...looseThings.spares,
  ])
    crowd.spares.add(meshOf(shape, "spare"))

  // So that its shader is there before the stairs that need it are
  crowd.spares.add(readyMesh(new PlaneGeometry(), surfaces.mask, "spare"))

  /** On where what this player has in hand goes. */
  const goalMarks = createGoalMarks(stage, config, () =>
    ofRooms(({ marks }) => marks),
  )
  inn.add(goalMarks.group)

  const buildRoom = createRoomBuilder(config, conditionIn, {
    ...{ surfaces, lights, shine },
    stirring,
  })
  const whole: Whole = {
    ...{ crowd, props, lights, shine, glints, looseThings, goalMarks },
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
      ...(state.walker ? [state.walker] : []),
      ...(state.snowFight?.fighters ?? []),
      ...(state.valuer?.here ? [state.valuer.here] : []),
      ...(state.inspector ? [state.inspector] : []),
      ...(state.dog ? [state.dog] : []),
      ...(state.bus?.riders ?? []),
    ].map(({ place }) => ({
      ...toStanding(stage.world, place, person.height, config),
      reach: person.reach,
    })),
    ...state.mud.map((mud) => spotOn(mud, mud, config)),
    ...looseThings.spotsOnFloors(state),
  ]

  const light = createInnLight(
    ...([stage, { lights, shine, surroundings, outside }] as const),
    () => [...units.values()].map(({ room }) => room),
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
      // At the end of the first day the picture goes after the children.
      const watched =
        viewer && watchedAt(stage.world, current, alpha, reducedMotion, config)
      const map = viewer && roomAt(stage.world, watched ?? viewer.place)
      const shown =
        map === undefined ? [] : roomsInView(stage.world, current.doors, map)
      // Only when they change, as that takes a while
      const lit = shown.join()
      if (map !== undefined && lit !== litRooms) {
        litRooms = lit
        lights.moveTo(shown.map((name) => roomOf(name).room))
        surroundings.moveTo(shown.map((name) => roomOf(name).room))
        units.forEach(({ room }, name) => castShadows(room.group, name === map))
      }
      // Before the lights, which are off there
      light.showDark(current, shown)
      const spot = viewer ? toSpace(viewer.place, 0, config) : null
      const now = light.showLight(frame, reducedMotion, spot, shown)
      inn.visible = viewer !== undefined
      if (!viewer || map === undefined) return undefined
      units.forEach(({ room }, name) => {
        room.group.visible = shown.includes(name)
      })
      const ownDoors = stage.world.rooms[map].doors.map(({ id }) => id)
      const seconds = secondsOf(frame, config)
      const openOf = swings.at(current.doors, seconds, reducedMotion)
      lights.openTo(openOf)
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
      const inWay = ofRooms(({ junkToSee }) => junkToSee(current, shown))
      const spots = [...standing, ...inWay.flat()]
      for (const { seeThrough } of ofRooms((each) => each))
        seeThrough.show(
          ...([spots, past, shown, openOf, seconds, reducedMotion] as const),
        )
      crowd.spares.visible = false
      mud.show(current, shown)
      foam.show(frame, shown, reducedMotion)
      leaks.show(frame, shown, reducedMotion)
      snowballs.show(frame, shown)
      leaves.show(frame, shown, reducedMotion)
      stirring.follow(frame, reducedMotion)
      showAlarmClocks(frame, shown, map, reducedMotion)
      const [drawnBefore, drawn] = [previous, current].map((state) =>
        withNappers(
          stage.world,
          withVisitorInBed(stage.world, state, config),
          config,
        ),
      )
      const withAll = { ...frame, previous: drawnBefore, current: drawn }
      crowd.show(withAll, playerId, shown, reducedMotion)
      showDrips(frame, reducedMotion)
      mats.show(current, shown)
      children.show(current, alpha, shown, reducedMotion)
      toddler.show(frame, shown, seconds, reducedMotion)
      smoke.show(frame, shown, reducedMotion)
      // After the crowd, as it knows who has lain down
      glints.begin()
      const moment = {
        ...{ frame, playerId, drawn, shown, own: map, seconds },
        isCalm: reducedMotion,
      }
      for (const { views } of units.values()) views.show(moment)
      trevor.show(frame, shown, seconds, reducedMotion)
      raccoons.show(frame, shown, seconds, reducedMotion)
      geese.show(frame, shown, seconds, reducedMotion)
      hen.show(frame, shown, seconds, reducedMotion)
      swarm.show(frame, shown, seconds, reducedMotion)
      bat.show(frame, shown, seconds, reducedMotion)
      dogs.show(frame, shown, seconds, reducedMotion)
      skunk.show(frame, shown, seconds, reducedMotion)
      veil.show()
      weddingRing.show(current, alpha, shown, reducedMotion)
      others.forEach((each) => each.show(current, shown))
      ring.show(frame, shown, reducedMotion)
      spareBed.show(frame, shown, seconds)
      // Before what is on it
      cart.show(current, shown, map)
      looseThings.show(current, shown, map)
      steam.show(frame, reducedMotion)
      showTeeth(frame, shown, map, reducedMotion)
      light.showGlows(frame, shown, reducedMotion, now)
      goalMarks.show(frame, playerId, seconds, reducedMotion)
      if (watched) return watched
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
      children.prepare()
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
        ...[
          crowd,
          children,
          toddler,
          trevor,
          raccoons,
          geese,
          dogs,
          skunk,
          goalMarks,
          leaves,
          swarm,
        ],
        ...[...units.values()].flatMap(({ room, views }) => [room, views]),
        ...[smoke, glints, mats, weddingRing, veil, ring, steam],
      ]
      for (const each of all) {
        each.dispose()
      }
    },
  }
}
