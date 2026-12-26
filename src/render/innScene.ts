import {
  Color,
  Group,
  Mesh,
  Scene,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"
import { CONFIG } from "@/src/sim/config"
import { staffIn } from "@/src/sim/staff"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { createAlarmClockViews } from "./alarmClocks"
import { createBatView } from "./bat"
import { createBedViews } from "./bedViews"
import { createBeddingViews } from "./bedding"
import { createCartView } from "./cartView"
import { createClockViews } from "./clocks"
import { createCoinsView } from "./coins"
import { conditionOf } from "./condition"
import { createBuildingSites } from "./buildingSite"
import { createCrowd } from "./crowd"
import { createBellView, type IsRung } from "./deskBell"
import { createPhoneView } from "./deskPhone"
import { createBoughtMatView } from "./boughtMat"
import { createStuckBellView } from "./stuckBell"
import { createStoryBoardView, createStoryCardView } from "./storyBoard"
import { createCertificateView } from "./certificate"
import { createDoorBoardViews } from "./doorBoards"
import { createLockViews } from "./lockView"
import { createDoorSignViews, type DoorCards } from "./doorSignViews"
import { createDripsView } from "./dripping"
import { createFixtureViews } from "./fixtureViews"
import { createFloodView } from "./flood"
import { createFoamView } from "./foam"
import { createGeyserView } from "./geyser"
import { secondsOf, type Frame } from "./frame"
import { createGlintView } from "./glint"
import { createGoalMarks } from "./goals"
import { createInnLight } from "./innLight"
import { createInnRooms } from "./innRooms"
import {
  createKeyRacks,
  createKeyViews,
  hooksIn,
  type RoomNames,
} from "./keyViews"
import { createJunkView } from "./junk"
import { createKitchenView } from "./kitchen"
import { createBarView } from "./barView"
import { createLeavesView } from "./leaves"
import { createLeaksView } from "./leaksView"
import { createLooseThings, spotOn } from "./looseThings"
import { createMudView } from "./mudView"
import { createSnowballView } from "./snowballs"
import { createProps } from "./props"
import { roomsInView } from "@/src/sim/doors"
import { setsInView } from "./inView"
import { createLights } from "./lights"
import { createChildrenView } from "./children"
import { withNappers } from "@/src/sim/naps"
import { createMats } from "./mats"
import { createWeddingRingView } from "./weddingRing"
import { createVeilView } from "./weddingVeil"
import { createToddler } from "./toddler"
import { withVisitorInBed } from "@/src/sim/visitor"
import { watchedAt } from "@/src/sim/lookingOut"
import type { Quality } from "./quality"
import { createSeeThrough, type Spot } from "./seeThrough"
import { createStuckDoorView } from "./stuckDoor"
import { createSwings } from "./swinging"
import { createRingView } from "./ring"
import { createShowerViews } from "./showers"
import { createShine } from "./shine"
import { placeBetween } from "./smoothing"
import { toSpace } from "./space"
import { BELOW, toStanding } from "./stairs"
import { createDogs } from "./dogs"
import { createGeese } from "./geese"
import { createHenView } from "./henView"
import { createSkunkView } from "./skunkView"
import { createMice } from "./mice"
import { createRaccoons } from "./raccoons"
import { createSwarmView } from "./swarm"
import { createSmokeView } from "./smoke"
import { createSteamView } from "./steam"
import { createTeethView } from "./teeth"
import { createSpareBedView } from "./spareBed"
import { createSurfaces } from "./surfaces"
import { createSurroundings } from "./surroundings"
import { createUpgradeViews } from "./upgrades"
import { restUnseen } from "./unseen"
import { createMachineViews } from "./washing"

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
): InnScene => {
  const scene = new Scene()
  const surfaces = createSurfaces(stillHere)
  const { material } = surfaces

  /** Every set of rooms that can be in view at once. */
  const sets = setsInView(world).map((maps) =>
    maps.map((map) => world.rooms[map]),
  )
  const lights = createLights(sets)
  lights.light(material)
  const shine = createShine()
  const surroundings = createSurroundings(sets)
  const outside = new Color()
  scene.background = outside
  /** Everything but the light. */
  const inn = new Group()
  inn.add(surroundings.object)
  scene.add(lights.group, inn)

  const swings = createSwings()
  let isPlain = false
  /** The maps of the rooms that the lights are in, in one. */
  let litRooms: string | undefined
  const built = createInnRooms(...([world, config, conditionIn] as const), {
    inn,
    surfaces,
    lights,
    shine,
    stillHere,
  })
  const { stage, rooms, inTheAir, stirring } = built
  const { meshOf, roomOf } = stage

  const props = createProps(stage, shine)
  /** Makes one for a person: see `makeMaterial`. */
  const personMaterial = () => {
    const cloth = surfaces.makeMaterial()
    lights.light(cloth)
    return cloth
  }
  const crowd = createCrowd(
    world,
    { material: personMaterial, ...props.inHand },
    config,
  )
  inn.add(crowd.group, crowd.spares)
  stillHere()
  const children = createChildrenView(world, personMaterial, config)
  inn.add(children.group)
  const toddler = createToddler(world, config, personMaterial)
  inn.add(toddler.group)
  stillHere()

  const showBeds = createBedViews(stage, crowd, conditionIn)
  stillHere()
  const showFixtures = createFixtureViews(
    ...([stage, props.makeLaptop, crowd.isWorking, conditionIn] as const),
  )

  const showDrips = createDripsView(stage, crowd.standingAt)
  const showShowers = createShowerViews(stage)
  stillHere()

  const mice = createMice(world, config, personMaterial)
  const raccoons = createRaccoons(world, config, personMaterial)
  const geese = createGeese(world, config, personMaterial)
  const bat = createBatView(world, config, material)
  const dogs = createDogs(world, config, personMaterial)
  const skunk = createSkunkView(world, config, personMaterial)
  const spareBed = createSpareBedView(world, config, material)
  const flood = createFloodView(world, (water) => lights.light(water), config)
  const mats = createMats(world, config, personMaterial())
  const weddingRing = createWeddingRingView(world, config)
  const veil = createVeilView(crowd.headOf)
  const ring = createRingView(world, personMaterial(), config)
  const smoke = createSmokeView(world, config)
  inn.add(
    mice.group,
    raccoons.group,
    geese.group,
    bat.group,
    dogs.group,
    skunk.group,
    spareBed.mesh,
    flood.group,
    mats.group,
    weddingRing.group,
    veil.group,
  )
  inn.add(ring.mesh, smoke.group)
  stillHere()

  const showBell = createBellView(stage, isBellRung)
  const showCoins = createCoinsView(stage)
  const showPhone = createPhoneView(stage, crowd.handsetOf)
  const showStuckBell = createStuckBellView(stage)
  const machines = createMachineViews(stage)
  const kitchen = createKitchenView(stage)
  stillHere()
  const showBar = world.bar && createBarView(stage, world.bar, crowd)
  stillHere()
  const junk = createJunkView(stage)
  stillHere()

  const showTeeth = createTeethView(stage, crowd.keyOf)

  const showTime = createClockViews(stage)
  const showAlarmClocks = createAlarmClockViews(stage)
  const showBedding = createBeddingViews(stage)

  const hooks = hooksIn(stage, roomNames)
  const cart = createCartView(stage, crowd.pusherOf)
  const looseThings = createLooseThings(stage, crowd, props, {
    ...{ hooks, piecesOn: cart.piecesOn },
  })
  const steam = createSteamView(config, looseThings.trayOn)
  inn.add(steam.group)
  stillHere()
  const keyRacks = createKeyRacks(stage, hooks, doorCards.reserved)
  const showCards = createDoorSignViews(stage, hooks, doorCards)
  const showDoorBoards = createDoorBoardViews(stage)
  const showSites = createBuildingSites(stage, doorCards.opens)
  const showBoughtMat = createBoughtMatView(stage)
  const showUpgrades = createUpgradeViews(stage)
  const showCertificate = createCertificateView(stage)
  const showStoryBoard = createStoryBoardView(stage, config)
  const showStoryCard = createStoryCardView(stage)
  const showLocks = createLockViews(stage)
  const stuckDoor = createStuckDoorView(stage)
  stillHere()

  /** The doors in low walls, now that their signs and boards are on them. */
  const seeThrough = createSeeThrough(
    [
      ...[...rooms].flatMap(([room, { standingDoors }]) =>
        standingDoors.map((door) => ({ ...door, room })),
      ),
      ...stuckDoor.standing,
    ].map((door) => ({
      ...door,
      makeMaterial() {
        const faint = surfaces.roomMaterial()
        lights.light(faint, world.rooms[door.room])
        return faint
      },
    })),
  )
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
      ...toStanding(world, place, person.height, config),
      reach: person.reach,
    })),
    ...state.mud.map((mud) => spotOn(mud, mud, config)),
    ...looseThings.spotsOnFloors(state),
  ]

  const showKeys = createKeyViews(stage, hooks, keyRacks.isSeen, crowd)

  const mud = createMudView(stage)
  const glint = createGlintView(stage)
  const hen = createHenView(stage)
  const foam = createFoamView(stage)
  const leaks = createLeaksView(stage)
  inn.add(leaks.group)
  const snowballs = createSnowballView(stage)
  const leaves = createLeavesView(stage)
  const swarm = createSwarmView(stage)
  const showGeysers = createGeyserView(stage)

  // Those that nothing may be using yet.
  for (const shape of [
    ...[...mud.shapes, ...foam.shapes, ...leaks.shapes],
    ...[snowballs.shape, ...hen.spares],
    ...looseThings.spares,
  ])
    crowd.spares.add(meshOf(shape, "spare"))

  const light = createInnLight(
    ...([stage, { lights, shine, surroundings, outside }, built] as const),
  )

  stillHere()
  /** On where what this player has in hand goes. */
  const goalMarks = createGoalMarks(world, config)
  inn.add(goalMarks.group)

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

  // Most rooms are out of view, with most of what the inn has.
  inn.children.forEach(restUnseen)

  return {
    scene,
    show(frame, playerId, reducedMotion = false) {
      const { previous, current, alpha, ownAlpha = alpha } = frame
      const viewer = current.players.find(({ id }) => id === playerId)
      // At the end of the first day the picture goes after the children.
      const watched =
        viewer && watchedAt(world, current, alpha, reducedMotion, config)
      const map = viewer && roomAt(world, watched ?? viewer.place)
      const shown =
        map === undefined ? [] : roomsInView(world, current.doors, map)
      // Only when they change, as that takes a while
      const lit = shown.join()
      if (map !== undefined && lit !== litRooms) {
        litRooms = lit
        lights.moveTo(shown.map((name) => world.rooms[name]))
        surroundings.moveTo(shown.map((name) => world.rooms[name]))
        rooms.forEach(({ group }, name) => castShadows(group, name === map))
      }
      // Before the lights, which are off there
      light.showDark(current, shown)
      const spot = viewer ? toSpace(viewer.place, 0, config) : null
      const now = light.showLight(frame, reducedMotion, spot, shown)
      inn.visible = viewer !== undefined
      if (!viewer || map === undefined) return undefined
      rooms.forEach(({ group }, name) => {
        group.visible = shown.includes(name)
      })
      const ownDoors = world.rooms[map].doors.map(({ id }) => id)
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
      seeThrough.show(
        [...spotsToSee(current, CHEST), ...stuckDoor.junkToSee(current, shown)],
        spotsToSee(current, HEAD),
        shown,
        openOf,
        ...([seconds, reducedMotion] as const),
      )
      crowd.spares.visible = false
      mud.show(current, shown)
      foam.show(frame, shown, reducedMotion)
      leaks.show(frame, shown, reducedMotion)
      snowballs.show(frame, shown)
      leaves.show(frame, shown, reducedMotion)
      showTime(frame)
      stirring.follow(frame, reducedMotion)
      showBell(frame, reducedMotion)
      showCoins?.(frame, reducedMotion)
      showAlarmClocks(frame, shown, map, reducedMotion)
      showBedding(frame, reducedMotion)
      const [drawnBefore, drawn] = [previous, current].map((state) =>
        withNappers(world, withVisitorInBed(world, state, config), config),
      )
      const withAll = { ...frame, previous: drawnBefore, current: drawn }
      crowd.show(withAll, playerId, shown, reducedMotion)
      showDrips(frame, reducedMotion)
      mats.show(current, shown)
      children.show(current, alpha, shown, reducedMotion)
      toddler.show(frame, shown, seconds, reducedMotion)
      flood.show(frame, shown, crowd.feet(), reducedMotion)
      showGeysers(frame, shown, reducedMotion)
      smoke.show(frame, shown, reducedMotion)
      // After the crowd, as it knows who has lain down
      showBeds(drawn)
      glint.show(frame, shown, reducedMotion)
      showFixtures(drawn)
      showShowers(current, seconds, reducedMotion)
      mice.show(frame, shown, seconds, reducedMotion)
      raccoons.show(frame, shown, seconds, reducedMotion)
      geese.show(frame, shown, seconds, reducedMotion)
      hen.show(frame, shown, seconds, reducedMotion)
      swarm.show(frame, shown, seconds, reducedMotion)
      bat.show(frame, shown, seconds, reducedMotion)
      dogs.show(frame, shown, seconds, reducedMotion)
      skunk.show(frame, shown, seconds, reducedMotion)
      veil.show()
      weddingRing.show(current, alpha, shown, reducedMotion)
      ring.show(frame, shown, reducedMotion)
      spareBed.show(frame, shown, seconds)
      machines.show(frame, shown, reducedMotion)
      kitchen.show(frame, shown, reducedMotion)
      if (showBar) showBar(frame, shown, reducedMotion)
      junk.show(frame, shown, reducedMotion)
      stuckDoor.show(current)
      // After the crowd too, for whose hand it is in
      showPhone?.(frame, reducedMotion)
      showStuckBell?.(frame, reducedMotion)
      showKeys(frame, map)
      // Before what is on it
      cart.show(current, shown, map)
      looseThings.show(current, shown, map)
      steam.show(frame, reducedMotion)
      showTeeth(frame, shown, map, reducedMotion)
      light.showGlows(frame, shown, reducedMotion, now)
      goalMarks.show(frame, playerId, seconds, reducedMotion)
      keyRacks.showSigns(current)
      showCards(current, playerId)
      showDoorBoards(current)
      showSites(current)
      showBoughtMat?.(current)
      showUpgrades(current)
      showCertificate(current)
      showStoryBoard(current)
      showStoryCard(current)
      showLocks(current)
      if (watched) return watched
      const before = previous.players.find(({ id }) => id === playerId)
      return placeBetween(before?.place, viewer.place, ownAlpha)
    },
    setQuality(quality) {
      isPlain = quality.plain
      lights.setPlain(isPlain)
      for (const each of inTheAir) each.visible = !isPlain
    },
    showEverything() {
      children.prepare()
      seeThrough.showAll()
      // Which has the air of dark rooms in view until they are shown again.
      light.forget()
      inn.traverse((object) => {
        object.visible = !(isPlain && inTheAir.includes(object))
      })
    },
    dispose() {
      const shapes = new Set<BufferGeometry>()
      scene.traverse((object) => {
        // People's are the crowd's own.
        const isOurs =
          object instanceof Mesh && !(object instanceof SkinnedMesh)
        if (isOurs) shapes.add(object.geometry)
        // What hides stairs is made of nothing that others are: see maskBelow.
        if (object.name === BELOW)
          (object as Mesh<BufferGeometry, Material>).material.dispose()
      })
      shapes.forEach((shape) => shape.dispose())
      const all = [
        ...[surfaces, shine, lights, surroundings],
        ...[
          crowd,
          children,
          toddler,
          mice,
          raccoons,
          geese,
          dogs,
          skunk,
          junk,
          machines,
          goalMarks,
          leaves,
          swarm,
        ],
        ...[flood],
        ...[smoke, glint, mats, weddingRing, veil, ring, kitchen, steam],
      ]
      for (const each of all) {
        each.dispose()
      }
    },
  }
}
