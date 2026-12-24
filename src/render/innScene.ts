import {
  Color,
  Group,
  Mesh,
  Scene,
  type Material,
  type ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three"
import { clockAt, minuteOfDayAt, playStepAt } from "@/src/sim/clock"
import { isAsleep, spotInBed, wayToDesk } from "@/src/sim/beds"
import { isUsedCup } from "@/src/sim/cups"
import { isFireLow } from "@/src/sim/fire"
import { CONFIG, type Config } from "@/src/sim/config"
import { isRunning } from "@/src/sim/laundry"
import { bagKindOf, bagSizeOf } from "@/src/sim/litter"
import { isOnPhone } from "@/src/sim/phone"
import { isWater } from "@/src/sim/pileUp"
import { endingAt } from "@/src/sim/ending"
import { isReserved } from "@/src/sim/reserved"
import { sceneStrikes } from "@/src/sim/scene"
import type {
  GameState,
  KeyHolder,
  Laundry,
  Linen,
  Loose,
  Whereabouts,
} from "@/src/sim/state"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"
import {
  middleOf,
  roomAt,
  type Fixture,
  type Litter,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import { areaOf } from "./areas"
import { coffeeMachine, cupInHand } from "./coffee"
import { clockHands, clocksIn, handsAt } from "./clocks"
import { conditionOf, type Condition } from "./condition"
import { cigaretteShapes, CLOUDS, createCigarette } from "./cigarette"
import { SALLY } from "@/src/sim/housework"
import { createCrowd } from "./crowd"
import { daylightAt } from "./daylight"
import { DOOR_CARDS, doorCardOf, type DoorCard } from "./doorCards"
import { CRADLE, deskPhone, handset, shakenAt, TURN } from "./deskPhone"
import type { Frame } from "./frame"
import { TOPS } from "./furniture"
import { createGoalMarks } from "./goals"
import { createFlight, hookOf } from "./handing"
import { createBedding, makeGuestQuilt, quiltOver } from "./bedding"
import {
  madePillow,
  makeBed,
  sleptInBed,
  stripBed,
  unmadePillow,
  unmakeBed,
} from "./beds"
import { asleepAt, atDeskAt, bedsIn, inBedAt, sittingUpAt } from "./inBed"
import { roomsInView } from "@/src/sim/doors"
import { partsByWall, setsInView } from "./inView"
import { createLeaves, createLeavesShape, gustsOf } from "./leaves"
import { createLights, shadeWindowLight } from "./lights"
import { towelsOnRail, usedTowelsOnRail } from "./bathroom"
import { stockOf } from "./supplies"
import { inDrum, inWashing, machineLamp } from "./washing"
import {
  bagShape,
  bagsIn,
  bigBagShape,
  cleanLinen,
  foldedTowel,
  litterShape,
  rubbishIn,
  usedLinen,
  usedTowels,
  wetLinen,
  wetTowels,
} from "./litter"
import { createChildrenView } from "./children"
import { withVisitorInBed } from "@/src/sim/visitor"
import { watchedAt } from "@/src/sim/lookingOut"
import { withHeadlights } from "./headlights"
import { openingAt } from "./opening"
import {
  openLaptop,
  phoneInHand,
  screenShapes,
  shutLaptop,
  smallLampSpots,
} from "./ornaments"
import type { Quality } from "./quality"
import { buildRoom, showDisrepair, showDoors, standingDoors } from "./room"
import { createSeeThrough, type Spot } from "./seeThrough"
import { createSwings } from "./swinging"
import { join } from "./shapes"
import { createShine, EVERYWHERE, fireAt, fireShapes } from "./shine"
import { stoveDoorOf } from "./stove"
import {
  ALARM,
  blinkAt,
  fuseBox,
  fuseLamp,
  fuseLampAt,
  lampOfFuses,
  madeOut,
  lightsAt,
  stillLit,
  STOVE,
  type LightsNow,
} from "./powerCut"
import { strikesWith } from "@/src/sim/lightning"
import { BLACKOUT, blackoutOf } from "@/src/sim/blackout"
import { cutSince, isPowerOut } from "@/src/sim/power"
import { placeBetween } from "./smoothing"
import { toSpace, type SpacePoint } from "./space"
import { createGeese } from "./geese"
import { createMice } from "./mice"
import { flashAt, inStorm, litBy } from "./storm"
import { createSurfaces } from "./surfaces"
import { createSurroundings } from "./surroundings"
import {
  doNotDisturbSign,
  doorName,
  doorSigns,
  KEY_COLORS,
  keyRack,
  keyShape,
  makeUpRoomSign,
  frontDoorSign,
  mudPatch,
  puddle,
  reservedSign,
  wantsTowelSign,
  blockedToiletSign,
  wantsCoffeeSign,
  toolShapes,
} from "./things"
import { toolMeshes } from "./tools"
import { aged, seedOf } from "./wear"
import { buildWallThings, lampSpots } from "./wallThings"
import { doorPlaces, isOnShared, sharedWalls } from "./walls"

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

/**
 * What guest rooms are called in the player's language, by their maps. Those that
 * only have a number aren't in it.
 */
export type RoomNames = Readonly<Record<string, string>>

/**
 * Where something carried is from where a key would be in the same hand: under
 * it, so that both are seen.
 */
/** How fast what is in a washer or a dryer goes round. */
const TURNS_PER_SECOND = 0.6
const BELOW_HAND = new Vector3(0, -0.32, 0)
/** Towels are held a little higher, on top of any sheets. */
const ON_LINEN = new Vector3(0, -0.12, 0)
/** A big bag hangs lower, with its knot in the hand. */
const BIG_BAG_FROM_HAND = new Vector3(0, -0.53, 0)
/** A cup is held by its side. */
const CUP_FROM_HAND = new Vector3(0, -0.04, 0)

/** How high people have to be seen from, and how far out a hand with a key is. */
const CHEST = { height: 0.5, reach: 0.6 }
/** Where at least someone's head is. */
const HEAD = { height: 0.8, reach: 0.3 }

/** How someone is in bed, for the quilt over them, or null for nobody. */
const IN_QUILT = ["asleep", "sittingUp", null] as const
type InQuilt = NonNullable<(typeof IN_QUILT)[number]>
const quiltName = (both: readonly (InQuilt | null)[]) => both.join()

/** How far the middle of a laptop is ahead of the hips of who works at it. */
const LAPTOP_AHEAD = 0.4

/** What the cards on the doors of guest rooms say, in the player's language. */
export type DoorCards = Readonly<{
  /** Of a guest who has settled in, */
  doNotDisturb: string
  /** and of one who is out for a while, until their room is made up. */
  makeUpRoom: string
  /** And the sign at the key of a room that is kept for somebody. */
  reserved: string
}>

/** The whole inn in 3D. Everything is made here, and later only moved. */
export const createInnScene = (
  world: World,
  config = CONFIG,
  roomNames: RoomNames = {},
  doorCards: DoorCards = {
    doNotDisturb: "Do not disturb",
    makeUpRoom: "Make up room",
    reserved: "Reserved",
  },
  conditionIn = conditionOf,
): InnScene => {
  const scene = new Scene()
  const surfaces = createSurfaces()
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

  const strikes = { scene: sceneStrikes(config), play: strikesOf(config) }
  /** The lightning of play, with what is left of the opening scene's. */
  const flashIn = (
    { current, alpha }: Frame,
    left: number,
    isCalm: boolean,
  ) => {
    const played = playStepAt(current, alpha)
    const out = cutSince(current.power)
    const cut = out === undefined ? undefined : out - (current.playFrom ?? 0)
    const own = flashAt(
      // The one that puts the power out is part of that moment: see `lightsAt`.
      strikesWith(strikes.play, current, config).filter(
        ({ step }) => step !== cut,
      ),
      ...([played, isCalm, config] as const),
      cut,
    )
    if (left === 0) return own
    // Where the scene was cut, it strikes no more.
    const step = current.playFrom ?? current.step + alpha
    const scenes = flashAt(strikes.scene, step, isCalm, config)
    return {
      room: Math.max(own.room, scenes.room * left),
      sky: Math.max(own.sky, scenes.sky * left),
    }
  }
  /** Of phones: each is there only while it is on. */
  const screens: Mesh[] = []
  /** Where the player stood as lamps began to go out, and since when the power is out. */
  let goingOut: Readonly<{ out: number; at: SpacePoint }> | null = null
  /** Within which circle lamps are on, seen from a place in one of these rooms. */
  const litAround = (
    power: GameState["power"],
    clunks: number,
    at: SpacePoint | null,
    maps: readonly string[],
  ) => {
    const out = cutSince(power)
    if (out === undefined || clunks === 0 || !at) return EVERYWHERE
    if (goingOut?.out !== out) goingOut = { out, at }
    const lamps = maps.flatMap((map) => {
      const room = world.rooms[map]
      return [...lampSpots(room), ...smallLampSpots(room)]
    })
    return stillLit(goingOut.at, lamps, clunks)
  }
  /**
   * From where a player stands, if anywhere, who sees these rooms. Gives what light there
   * is while the power goes out, or comes back.
   */
  const showLight = (
    frame: Frame,
    isCalm: boolean,
    at: SpacePoint | null,
    maps: readonly string[],
  ) => {
    const { current, alpha } = frame
    const { lit, left, phone } = openingAt(current, alpha, config)
    const step = current.step + alpha
    const played = playStepAt(current, alpha)
    const now = lightsAt(current.power, step, isCalm, config)
    const struck = flashIn(frame, left, isCalm)
    const flash = {
      room: Math.max(struck.room, now.flash),
      sky: Math.max(struck.sky, now.flash),
    }
    const stormy = madeOut(
      inStorm(
        litBy(daylightAt(minuteOfDayAt(played, config)), now.around),
        stormStrengthAt(played, config),
        flash,
        lit * now.around,
        clockAt(played, config).night,
      ),
      now,
      isPowerOut(current) ? flash.room : 0,
    )
    const ending = endingAt(current, alpha, config)
    const daylight = withHeadlights(stormy, ending, isCalm)
    const within = litAround(current.power, now.clunks, at, maps)
    lights.follow(daylight, within)
    outside.copy(daylight.outside)
    const seconds = isCalm ? 0 : step / config.stepsPerSecond
    shine.follow(daylight, seconds, within)
    shine.burn(seconds, isFireLow(current, config))
    surroundings.follow(daylight, seconds)
    shine.lightScreens(phone)
    screens.forEach((screen) => {
      screen.visible = phone > 0
    })
    return now
  }

  /**
   * What is in one room only is lit by its windows alone, which is quicker to
   * work out than going by where each spot of it is.
   */
  const materials = new Map(
    Object.entries(world.rooms).map(([map, room]) => {
      const own = surfaces.roomMaterial()
      lights.light(own, room)
      return [map, own]
    }),
  )
  const materialOf = (map: string) => materials.get(map)!
  const meshOf = (shape: BufferGeometry, name: string, own = material) => {
    const mesh = new Mesh(shape, own)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    shadeWindowLight(mesh)
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    return mesh
  }

  const rooms = new Map<string, Group>()
  const swings = createSwings()
  /** The light in the air of each room, which is gone while it is dark. */
  const airOf = new Map<string, Object3D[]>()
  /** What is left out of the plainest picture. */
  const inTheAir: Object3D[] = []
  let isPlain = false
  /** The maps of the rooms that the lights are in, in one. */
  let litRooms: string | undefined
  /**
   * The group of a room that something on its walls goes in: that of a wall it
   * shares with another room, if it is on one, which goes while the room beyond
   * draws that wall.
   */
  const groupFor = (map: string, thing: Parameters<typeof isOnShared>[1]) => {
    const group = rooms.get(map)!
    const shared = sharedWalls(world, map, config).find(({ areas }) =>
      isOnShared(areas, thing, config),
    )
    return shared ? group.getObjectByName(`side ${shared.id}`)! : group
  }
  for (const [map, room] of Object.entries(world.rooms)) {
    const shared = sharedWalls(world, map, config)
    const group = buildRoom(
      ...([room, materialOf(map), config, shared, shine.pane] as const),
      conditionIn(map),
    )
    rooms.set(map, group)
    const furniture = group.getObjectByName("furniture")
    if (furniture) shadeWindowLight(furniture)
    const { pane, shade } = shine
    const { apart, on } = partsByWall(room, shared, config)
    const parts = [
      { part: apart, into: group },
      ...shared.map(({ id }) => ({
        part: on[id],
        into: group.getObjectByName(`side ${id}`)!,
      })),
    ]
    for (const { part, into } of parts) {
      into.add(buildWallThings(part, { solid: materialOf(map), pane, shade }))
      const air = shine.inAir(part)
      into.add(air)
      airOf.set(map, [...(airOf.get(map) ?? []), air])
      inTheAir.push(...air.children)
    }
    const addShining = (
      name: string,
      shape: BufferGeometry,
      own: ShaderMaterial,
    ) => {
      const mesh = new Mesh(shape, own)
      mesh.name = name
      // So that the graphics card can take it in before it is in view.
      mesh.frustumCulled = false
      group.add(mesh)
      return mesh
    }
    for (const shape of screenShapes(room)) {
      screens.push(addShining("screen", shape, shine.screen))
    }
    for (const shape of fireShapes(room)) {
      addShining("fire", shape, shine.fire)
    }
    inn.add(group)
  }

  const shapesOfTools = toolShapes()
  const phoneShapes = phoneInHand()
  const laptopShapes = openLaptop()
  const shutShape = shutLaptop()
  const cupShape = cupInHand()
  const emptyShape = cupInHand(true)
  /** A laptop with its screen on. */
  const makeLaptop = (name: string, own = material) => {
    const laptop = meshOf(laptopShapes.laptop, name, own)
    const screen = new Mesh(laptopShapes.screen, shine.handScreen)
    screen.name = "laptop screen"
    screen.frustumCulled = false
    laptop.add(screen)
    return laptop
  }
  const smoked = cigaretteShapes()
  /** Makes one for a person: see `makeMaterial`. */
  const personMaterial = () => {
    const cloth = surfaces.makeMaterial()
    lights.light(cloth)
    return cloth
  }
  const crowd = createCrowd(
    world,
    {
      material: personMaterial,
      tools: () => toolMeshes(shapesOfTools, meshOf),
      phone() {
        const phone = meshOf(phoneShapes.phone, "phone")
        const screen = new Mesh(phoneShapes.screen, shine.handScreen)
        screen.name = "phone screen"
        screen.frustumCulled = false
        phone.add(screen)
        return phone
      },
      laptop: () => ({
        open: makeLaptop("laptop, open"),
        shut: meshOf(shutShape, "laptop, shut"),
      }),
      cup: () => meshOf(cupShape, "cup"),
      cigarette: () =>
        createCigarette(
          meshOf(smoked.stick, "cigarette"),
          Array.from({ length: CLOUDS }, () => meshOf(smoked.cloud, "smoke")),
        ),
    },
    config,
  )
  inn.add(crowd.group, crowd.spares)
  const children = createChildrenView(world, personMaterial, config)
  inn.add(children.group)

  /** Draws each fixture as it is now, and each thing on a floor. */
  const fixtures: ((state: GameState) => void)[] = []
  /**
   * What a bed is drawn with while people are in it, its quilt by how the one on
   * its left is, and the one on its right: see `quiltName`. It is made before
   * play, as it would be felt, and is from the corner of the bed, so that all beds
   * of a size share it.
   */
  const sleptInOf = new Map<
    string,
    Readonly<{
      bed: BufferGeometry
      quilts: ReadonlyMap<string, BufferGeometry>
    }>
  >()
  const sleptInFor = (
    { width, height }: Fixture,
    look: Readonly<{ lacking: boolean; condition: Condition }>,
  ) => {
    const size = `${width} x ${height}, ${look.lacking}, ${look.condition}`
    const known = sleptInOf.get(size)
    if (known) return known
    const bed = { x: 0, y: 0, width, height }
    const area = areaOf(bed, config)
    const moment = { seconds: 0, isCalm: true }
    const coverOf = (side: number, how: InQuilt) =>
      (how === "asleep"
        ? asleepAt(spotInBed(bed, side), moment, config)
        : sittingUpAt(spotInBed(bed, side), {}, moment, config)
      ).cover
    const plain = makeGuestQuilt(area, look.condition)
    const quilts = new Map(
      IN_QUILT.flatMap((left) =>
        IN_QUILT.flatMap((right) => {
          if (left === null && right === null) return []
          const both = [left, right]
          const covers = (how: InQuilt) =>
            both.flatMap((each, side) =>
              each === how ? [coverOf(side, how)] : [],
            )
          const quilt = quiltOver(
            area,
            covers("asleep"),
            covers("sittingUp"),
            plain,
          )
          return [[quiltName(both), quilt] as const]
        }),
      ),
    )
    const shapes = { bed: sleptInBed(area, look), quilts }
    // So that the graphics card can take in each before any is in use.
    for (const quilt of shapes.quilts.values())
      crowd.spares.add(meshOf(quilt, "spare"))
    sleptInOf.set(size, shapes)
    return shapes
  }
  /**
   * A bed, made or not. The first of its room goes without a pillow of its own
   * while that is anywhere else, as the pillow on its floor is from it. A room
   * with two beds would need to say which one the pillow is from.
   */
  const addBed = (map: string, fixture: Fixture, pillow?: string) => {
    const { id } = fixture
    const area = areaOf(fixture, config)
    const own = materialOf(map)
    const condition = conditionIn(map).furniture
    const look = { lacking: pillow !== undefined, condition }
    const made = meshOf(makeBed(area, look), `${id}: made`, own)
    const unmade = meshOf(unmakeBed(area, look), `${id}: unmade`, own)
    const bare = meshOf(stripBed(area, look), `${id}: stripped`, own)
    rooms.get(map)!.add(made, unmade, bare)
    const slept = sleptInFor(fixture, look)
    const sleptIn = {
      bed: meshOf(slept.bed, `${id}: with sleepers`, own),
      quilt: meshOf(
        slept.quilts.get(quiltName(["asleep", null]))!,
        ...([`${id}: slept in`, own] as const),
      ),
    }
    for (const mesh of Object.values(sleptIn)) {
      mesh.position.set(area.x, 0, area.z)
      rooms.get(map)!.add(mesh)
    }
    const middle = fixture.x + fixture.width / 2
    let isSleptIn = false
    fixtures.push(({ fixtures: states, guests }) => {
      const both: (InQuilt | null)[] = [null, null]
      for (const { id: guest, room, place } of guests) {
        const how = room === map ? crowd.underQuilt(guest) : null
        if (how) both[place.x < middle ? 0 : 1] = how
      }
      isSleptIn = both.some((how) => how !== null)
      if (isSleptIn) sleptIn.quilt.geometry = slept.quilts.get(quiltName(both))!
      sleptIn.bed.visible = sleptIn.quilt.visible = isSleptIn
      const { done, linen } = states[id]
      const isBare = linen === "none"
      made.visible = !isSleptIn && done
      unmade.visible = !isSleptIn && !done && !isBare
      bare.visible = !isSleptIn && isBare
    })
    if (pillow === undefined) return
    const pillows = {
      made: meshOf(madePillow(area), `${id}: pillow, made`, own),
      unmade: meshOf(unmadePillow(area), `${id}: pillow, unmade`, own),
    }
    rooms.get(map)!.add(pillows.made, pillows.unmade)
    fixtures.push(({ fixtures: states, litter }) => {
      const isBack = litter[pillow].kind === "putAway"
      const { done, linen } = states[id]
      const isStraight = isSleptIn || done || linen === "none"
      pillows.made.visible = isBack && isStraight
      pillows.unmade.visible = isBack && !isStraight
    })
  }
  const addCoffeeMachine = (map: string, fixture: Fixture) => {
    const { id } = fixture
    const area = areaOf(fixture, config)
    const own = materialOf(map)
    const isOld = conditionIn(map).furniture === "worn"
    const shapeOf = (isFull: boolean) => {
      const shapes = coffeeMachine(area, isFull)
      return join(isOld ? aged(shapes, seedOf(area), { isOdd: false }) : shapes)
    }
    const empty = meshOf(shapeOf(false), `${id}: empty`, own)
    const full = meshOf(shapeOf(true), `${id}: full`, own)
    rooms.get(map)!.add(empty, full)
    fixtures.push(({ fixtures: states }) => {
      empty.visible = !states[id].done
      full.visible = states[id].done
    })
  }
  for (const [map, room] of Object.entries(world.rooms)) {
    const pillow = room.litter.find(({ kind }) => kind === "pillow")?.id
    const beds = room.fixtures.filter(({ type }) => type === "bed")
    beds.forEach((bed, index) => {
      addBed(map, bed, index === 0 ? pillow : undefined)
    })
    room.fixtures
      .filter(({ type }) => type === "coffee")
      .forEach((machine) => addCoffeeMachine(map, machine))
  }

  /** The laptop on the desk of each guest room, while somebody works at it. */
  for (const map of Object.keys(world.guestRooms)) {
    const way = wayToDesk(world, map)
    if (!way) continue
    const laptop = makeLaptop(`${map}: laptop`, materialOf(map))
    const { hip } = atDeskAt(way.down, { seconds: 0, isCalm: true }, config)
    laptop.position.set(
      ...([hip.x - LAPTOP_AHEAD, TOPS["writing-desk"], hip.z] as const),
    )
    rooms.get(map)!.add(laptop)
    fixtures.push(({ guests }) => {
      laptop.visible = guests.some(
        ({ id, room }) => room === map && crowd.isWorking(id),
      )
    })
  }

  const mice = createMice(world, config, personMaterial)
  const geese = createGeese(world, config, personMaterial)
  inn.add(mice.group, geese.group)

  /** The phone at the front desk, and its handset. */
  const addPhone = (area: Rect) => {
    const middle = middleOf(area)
    const own = materialOf(roomAt(world, middle))
    const at = toSpace(middle, TOPS.desk, config)
    const body = meshOf(deskPhone(), "desk phone", own)
    const held = meshOf(handset(), "handset", own)
    body.position.copy(at)
    rooms.get(roomAt(world, middle))!.add(body, held)
    return ({ current, alpha }: Frame, isCalm: boolean) => {
      const { rings } = current.phone
      const steps = rings ? current.step + alpha - rings.since : 0
      const isShaking = rings !== undefined && !isCalm
      const { turn, up } = isShaking
        ? shakenAt(steps / config.stepsPerSecond)
        : { turn: 0, up: 0 }
      body.rotation.y = TURN + turn
      const user = current.players.find(isOnPhone)
      const taken = user && crowd.handsetOf(user.id)
      if (taken) {
        // Upright, with its ends to their head
        held.rotation.set(0, taken.heading, Math.PI / 2, "YXZ")
        held.position.copy(taken.at)
        return
      }
      held.rotation.set(0, TURN + turn, 0)
      held.position.set(at.x, at.y + CRADLE + up, at.z)
    }
  }
  const showPhone = world.phone && addPhone(world.phone)

  /** What is in each bin, drawn by how much there is, by its room's light. */
  for (const [map, { bin }] of Object.entries(world.rooms)) {
    if (!bin) continue
    const area = areaOf(bin, config)
    const own = materialOf(map)
    const levels = Array.from({ length: config.binHolds }, (_, index) => {
      const count = index + 1
      const shape = rubbishIn(area, count, config.binHolds)
      return meshOf(shape, `${map}: ${count} in the bin`, own)
    })
    rooms.get(map)!.add(...levels)
    fixtures.push(({ bins }) => {
      levels.forEach((level, index) => {
        level.visible = bins[map] === index + 1
      })
    })
  }

  /** The same for the bags in each big can. */
  for (const [map, { can }] of Object.entries(world.rooms)) {
    if (!can) continue
    const area = areaOf(can, config)
    const levels = Array.from({ length: config.canHolds }, (_, index) => {
      const count = index + 1
      const shape = bagsIn(area, count, config.canHolds)
      return meshOf(shape, `${map}: ${count} in the can`, materialOf(map))
    })
    rooms.get(map)!.add(...levels)
    fixtures.push(({ cans }) => {
      levels.forEach((level, index) => {
        level.visible = cans[map] === index + 1
      })
    })
  }

  /**
   * The towels on each guest room's rail, while they are nowhere else: clean, or used
   * and left by who has checked out.
   */
  for (const [map, { bathroom }] of Object.entries(world.guestRooms)) {
    const rail = bathroom === undefined ? undefined : world.rooms[bathroom].rail
    if (bathroom === undefined || !rail) continue
    const place = areaOf(rail, config)
    const name = `${bathroom}: towels on the rail`
    const clean = meshOf(towelsOnRail(place), name, materialOf(bathroom))
    const used = meshOf(
      ...([usedTowelsOnRail(place), `${name}, used`] as const),
      materialOf(bathroom),
    )
    rooms.get(bathroom)!.add(clean, used)
    const towels = world.rooms[map].litter.filter(
      ({ kind }) => kind === "towels",
    )
    const areAll = (
      { litter }: Pick<GameState, "litter">,
      wanted: Whereabouts["kind"],
    ) => towels.every(({ id }) => litter[id].kind === wanted)
    fixtures.push((state) => {
      clean.visible = areAll(state, "putAway")
      used.visible = areAll(state, "used")
    })
  }

  /** The sheets and the towels on their shelves in the supply closet, one by one. */
  for (const [map, { furniture }] of Object.entries(world.rooms))
    for (const [kind, name, countIn] of [
      ["linens", "sheets", ({ sheets }: Laundry) => sheets],
      ["towels", "towels", ({ towels }: Laundry) => towels],
    ] as const) {
      const shelves = furniture.find((piece) => piece.kind === kind)
      if (!shelves) continue
      const stock = stockOf(kind, areaOf(shelves, config)).map((shape, i) =>
        meshOf(shape, `${name} on the shelf, ${i + 1}`, materialOf(map)),
      )
      rooms.get(map)!.add(...stock)
      fixtures.push(({ laundry }) => {
        stock.forEach((mesh, i) => {
          mesh.visible = i < countIn(laundry)
        })
      })
    }

  /** What the washer and the dryer have in them, and their lamps. */
  const machines = Object.entries(world.rooms).flatMap(([map, { furniture }]) =>
    (["washer", "dryer"] as const).flatMap((kind) => {
      const piece = furniture.find((each) => each.kind === kind)
      if (!piece) return []
      const area = areaOf(piece, config)
      const own = materialOf(map)
      const load = meshOf(inWashing(), `${kind}: laundry`, own)
      const { x, y, z } = inDrum(area)
      load.position.set(x, y, z)
      const running = meshOf(
        ...([machineLamp(area, "running"), `${kind}: running`, own] as const),
      )
      const done = meshOf(machineLamp(area, "done"), `${kind}: done`, own)
      rooms.get(map)!.add(load, running, done)
      return [{ kind, load, running, done }]
    }),
  )
  const showMachines = ({ current, alpha }: Frame, isCalm: boolean) => {
    for (const { kind, load, running, done } of machines) {
      const isOn = isRunning(current, kind, config)
      const isOut = isPowerOut(current)
      load.visible = current.laundry[kind] !== null
      running.visible = isOn && !isOut
      done.visible = load.visible && !isOn && !isOut
      // Without power it stays as it was.
      const step = cutSince(current.power) ?? current.step + alpha
      const seconds = step / config.stepsPerSecond
      load.rotation.z =
        isOn && !isCalm ? -((seconds * TURNS_PER_SECOND) % 1) * 2 * Math.PI : 0
    }
  }

  const thingShapes = new Map<string, BufferGeometry>()
  /** One for all things of a kind, if they are of one size. */
  const thingShapeOf = (thing: Litter) => {
    const { width, depth } = areaOf(thing, config)
    const name = `${thing.kind}, ${width} x ${depth}`
    const around = { x: -width / 2, z: -depth / 2, width, depth }
    const shape = thingShapes.get(name) ?? litterShape(thing.kind, around)
    thingShapes.set(name, shape)
    return shape
  }
  /**
   * What can lie on a floor, wherever it is now: on a floor, in a room in view,
   * or in the hand of whoever carries it, below any key.
   */
  const things = Object.values(world.rooms).flatMap((room) =>
    room.litter.map((thing) => {
      const mesh = meshOf(thingShapeOf(thing), thing.id)
      inn.add(mesh)
      return { thing, mesh }
    }),
  )
  /**
   * The bags taken out of bins, and the big ones out of cans, by their ids. They are
   * made during play, so each has a mesh only from when it is first seen, of one of two
   * shapes made now.
   */
  const around = ({ width, height }: Config["bagSize"]) => {
    const size = areaOf({ x: 0, y: 0, width, height }, config)
    return { ...size, x: -size.width / 2, z: -size.depth / 2 }
  }
  const shapeOfBag = bagShape(around(config.bagSize))
  const shapeOfBigBag = bigBagShape(around(config.bigBagSize))
  const isBig = (id: string) => bagKindOf(id) === "bigBag"
  const bags = new Map<string, Mesh>()
  /** And for the cups of coffee that players bring up, and the empty ones. */
  const cups = new Map<string, Mesh>()
  /**
   * And for sheets and towels that are out of the closet, by what they are, which the
   * machines change.
   */
  const ofCloset = (
    size: Readonly<{ width: number; height: number }>,
    shapes: Readonly<Record<Linen["is"], BufferGeometry>>,
    fromHand: Vector3,
  ) =>
    (["used", "wet", "clean"] as const).map((is) => ({
      ...{ is, meshes: new Map<string, Mesh>() },
      kind: { shape: shapes[is], size, fromHand },
    }))
  const linens = ofCloset(
    config.linen.size,
    { used: usedLinen(), wet: wetLinen(), clean: cleanLinen() },
    BELOW_HAND,
  )
  const closetTowels = ofCloset(
    config.towel.size,
    { used: usedTowels(), wet: wetTowels(), clean: foldedTowel() },
    ON_LINEN,
  )

  /**
   * Shows one thing or bag where it is. On a floor, by its room's light,
   * casting a shadow only in the room one is in, as everything there does. In
   * hand, like a key: lit as one, and with no shadow, which beside whoever
   * carries it would look like mud.
   */
  const showThing = (
    mesh: Mesh,
    at: Whereabouts,
    { width, height }: Readonly<{ width: number; height: number }>,
    maps: readonly string[],
    own: string,
    /** Where it is from the hand it is in. */
    fromHand = BELOW_HAND,
  ) => {
    if (at.kind === "floor") {
      const middle = { x: at.x + width / 2, y: at.y + height / 2 }
      const room = roomAt(world, middle)
      mesh.visible = maps.includes(room)
      mesh.material = materialOf(room)
      mesh.castShadow = room === own
      mesh.position.copy(toSpace(middle, 0, config))
      return
    }
    const hand =
      at.kind === "carried" &&
      crowd.keyOf({ kind: at.by === SALLY ? "maid" : "player", id: at.by })
    mesh.visible = Boolean(hand)
    if (!hand) return
    mesh.material = material
    mesh.castShadow = false
    mesh.position.copy(hand).add(fromHand)
  }

  /** What there can be several of, all of one shape. */
  type LooseKind = Readonly<{
    shape: BufferGeometry
    size: Readonly<{ width: number; height: number }>
    fromHand?: Vector3
  }>
  type LooseThings = Readonly<{
    loose: Readonly<Record<string, Loose>>
    /** Their meshes by their ids */
    meshes: Map<string, Mesh>
    kindOf: (id: string) => LooseKind
  }>
  const bagKind: LooseKind = { shape: shapeOfBag, size: config.bagSize }
  const bigBagKind: LooseKind = {
    ...{ shape: shapeOfBigBag, size: config.bigBagSize },
    fromHand: BIG_BAG_FROM_HAND,
  }
  const cupKind: LooseKind = {
    ...{ shape: cupShape, size: config.coffee.cupSize },
    fromHand: CUP_FROM_HAND,
  }
  const usedCupKind: LooseKind = { ...cupKind, shape: emptyShape }
  /**
   * Shows bags or towels where they are. Each gets a mesh when it is first seen,
   * and loses it once it is gone.
   */
  const showLoose = (
    { loose, meshes, kindOf }: LooseThings,
    maps: readonly string[],
    own: string,
  ) => {
    for (const [id, mesh] of meshes) {
      if (Object.hasOwn(loose, id)) continue
      inn.remove(mesh)
      meshes.delete(id)
    }
    for (const id in loose) {
      const { shape, size, fromHand } = kindOf(id)
      let mesh = meshes.get(id)
      if (!mesh) {
        mesh = meshOf(shape, id)
        meshes.set(id, mesh)
        inn.add(mesh)
      }
      showThing(mesh, loose[id], size, maps, own, fromHand)
    }
  }

  /**
   * Everything that lay on a floor at first, every bag, and every towel from the
   * closet, where they are.
   */
  const showThings = (
    state: GameState,
    maps: readonly string[],
    own: string,
  ) => {
    for (const { thing, mesh } of things) {
      showThing(mesh, state.litter[thing.id], thing, maps, own)
    }
    const all: readonly LooseThings[] = [
      {
        ...{ loose: state.bags, meshes: bags },
        kindOf: (id) => (isBig(id) ? bigBagKind : bagKind),
      },
      {
        ...{ loose: state.cups, meshes: cups },
        kindOf: (id) => (isUsedCup(id) ? usedCupKind : cupKind),
      },
      ...(
        [
          [linens, state.linen],
          [closetTowels, state.towels],
        ] as const
      ).flatMap(([kinds, all]) =>
        kinds.map(({ is, meshes, kind }) => ({
          loose: Object.fromEntries(
            Object.entries<Linen>(all).filter(([, at]) => at.is === is),
          ),
          ...{ meshes, kindOf: () => kind },
        })),
      ),
    ]
    for (const each of all) showLoose(each, maps, own)
  }

  const clocks = Object.entries(world.rooms).flatMap(([map, room]) =>
    clocksIn(room).map((clock) => {
      const shapes = clockHands(clock.width / config.unitsPerTile)
      const add = (hand: "hour" | "minute") => {
        const mesh = meshOf(shapes[hand], `${hand} hand`, materialOf(map))
        // Right before the dial, it would hardly be seen.
        mesh.castShadow = false
        mesh.position.copy(clock[hand])
        groupFor(map, clock).add(mesh)
        return mesh
      }
      return { hour: add("hour"), minute: add("minute") }
    }),
  )
  const showTime = ({ current, alpha }: Frame) => {
    const { hour, minute } = handsAt(
      minuteOfDayAt(playStepAt(current, alpha), config),
    )
    for (const clock of clocks) {
      clock.hour.rotation.z = hour
      clock.minute.rotation.z = minute
    }
  }

  /** What people sleep under in the opening scene. */
  const bedding = bedsIn(world, config).map((bed) => {
    const { shape, lay } = createBedding(bed)
    const name = bed.kind === "bed" ? "quilt" : "blanket"
    rooms.get(bed.room)!.add(meshOf(shape, name, materialOf(bed.room)))
    return { bed, lay }
  })
  const showBedding = ({ current, alpha }: Frame, isCalm: boolean) => {
    for (const { bed, lay } of bedding) {
      lay(inBedAt(bed, current, alpha, isCalm, config)?.cover ?? null)
    }
  }

  /** The group of a room for what is on the wall of a door. */
  const sideOf = (room: Group, id: string) =>
    room.getObjectByName(`side ${id}`) ?? room

  /** Where each key hangs, by its room. */
  const hooks = Object.entries(world.guestRooms).map(
    ([room, { keySlot }], i) => ({
      room,
      ...{ inRoom: keySlot.room, label: keySlot.label },
      name: roomNames[room],
      color: KEY_COLORS[i % KEY_COLORS.length],
      ...hookOf(keySlot, config),
    }),
  )
  /** The group that the rack of each key is in, by its room. */
  const racks = new Map<string, Object3D>()
  for (const inRoom of new Set(hooks.map((hook) => hook.inRoom))) {
    const onWall = hooks.filter((hook) => hook.inRoom === inRoom)
    const { x, y, width, height } = world.guestRooms[onWall[0].room].keySlot
    const rack = groupFor(inRoom, {
      ...{ x: x + width / 2, y: y + height },
      facing: "south",
    })
    rack.add(meshOf(keyRack(onWall), "key rack", materialOf(inRoom)))
    for (const hook of onWall) racks.set(hook.room, rack)
  }
  /** The signs at the keys of rooms that are reserved, for as long as they are. */
  const reservedSigns = hooks
    .filter(({ room }) => world.guestRooms[room].reservedOn !== undefined)
    .map((hook) => {
      const shape = reservedSign(hook, doorCards.reserved)
      const mesh = meshOf(shape, "reserved sign", materialOf(hook.inRoom))
      racks.get(hook.room)!.add(mesh)
      return { room: hook.room, mesh }
    })
  /** Whether it is drawn, with everything it is in. */
  const isDrawn = (object: Object3D) => {
    for (let at: Object3D | null = object; at; at = at.parent) {
      if (!at.visible) return false
    }
    return true
  }
  /** The cards on the door of each guest room, of which one shows at most. */
  const cards: Readonly<{
    room: string
    card: DoorCard
    mesh: Object3D
  }>[] = []
  /** Hangs all of them on the leaf of a door, which they turn with. */
  const hangCards = (
    leaf: Object3D,
    door: Readonly<{ room: string; middle: number; wall: number }>,
    own: Material,
  ) => {
    const { x, z } = leaf.position
    const { doNotDisturb, makeUpRoom } = doorCards
    const shapes: Readonly<Record<DoorCard, BufferGeometry>> = {
      "do not disturb": doNotDisturbSign(door, doNotDisturb),
      "wants a towel": wantsTowelSign(door),
      "toilet is blocked": blockedToiletSign(door),
      "wants a coffee": wantsCoffeeSign(door),
      "make up room": makeUpRoomSign(door, makeUpRoom),
    }
    for (const card of DOOR_CARDS) {
      const mesh = meshOf(shapes[card].translate(-x, 0, -z), card, own)
      leaf.add(mesh)
      cards.push({ room: door.room, card, mesh })
    }
  }
  for (const [map, inside] of Object.entries(world.rooms)) {
    // In the same order, the front door among them
    const places = doorPlaces(inside, config)
    const signed = inside.doors.flatMap(({ to, id }, i) => {
      const hook = hooks.find(({ room }) => room === to.room)
      const { facing, middle, wall } = places[i]
      return hook ? [{ ...hook, middle, wall, id, facing }] : []
    })
    const room = rooms.get(map)!
    // Nothing is over a door in a wall at the front, as that wall is low: all is
    // on the side of its leaf that is seen.
    for (const door of signed.filter(({ facing }) => facing === "north")) {
      const leaf = room.getObjectByName(`door ${door.id}`)!
      const { x, z } = leaf.position
      const at = { ...door, wall: z }
      const own = materialOf(map)
      const sign = frontDoorSign(at).translate(-x, 0, -z)
      leaf.add(meshOf(sign, "door signs", own))
      hangCards(leaf, at, own)
    }
    const doors = signed.filter(({ facing }) => facing === "south")
    if (doors.length === 0) continue
    // Each with the wall it is on
    const walls = new Set(doors.map(({ id }) => sideOf(room, id)))
    for (const wall of walls) {
      const onIt = doors.filter(({ id }) => sideOf(room, id) === wall)
      wall.add(meshOf(doorSigns(onIt), "door signs", materialOf(map)))
    }
    for (const door of doors) {
      // On the leaf, which turns on its hinge
      const leaf = room.getObjectByName(`door ${door.id}`)!
      hangCards(leaf, door, materialOf(map))
      if (!door.name) continue
      const { x, z } = leaf.position
      const sign = doorName(door, door.name).translate(-x, 0, -z)
      leaf.add(meshOf(sign, "name sign", materialOf(map)))
    }
  }

  /** The doors in low walls, now that their signs are on them. */
  const seeThrough = createSeeThrough(
    [...rooms].flatMap(([map, group]) =>
      standingDoors(group).map((door) => ({
        ...door,
        room: map,
        makeMaterial() {
          const faint = surfaces.roomMaterial()
          lights.light(faint, world.rooms[map])
          return faint
        },
      })),
    ),
  )
  /** What no door may hide: this much of everyone, and what is on floors. */
  const spotsToSee = (state: GameState, person: typeof CHEST): Spot[] => {
    const lying = (corner: Place, size: Parameters<typeof showThing>[2]) => {
      const { width, height } = size
      const middle = { x: corner.x + width / 2, y: corner.y + height / 2 }
      const reach = Math.max(width, height) / 2 / config.unitsPerTile
      return { ...toSpace(middle, 0, config), reach }
    }
    return [
      ...[
        ...state.players,
        ...state.guests,
        ...(state.maid.here ? [state.maid.here] : []),
      ].map(({ place }) => ({
        ...toSpace(place, person.height, config),
        reach: person.reach,
      })),
      ...state.mud.map((mud) => lying(mud, mud)),
      ...things.flatMap(({ thing }) => {
        const at = state.litter[thing.id]
        return at.kind === "floor" ? [lying(at, thing)] : []
      }),
      ...Object.entries(state.bags).flatMap(([id, bag]) =>
        bag.kind === "floor" ? [lying(bag, bagSizeOf(id, config))] : [],
      ),
      ...Object.values(state.towels).flatMap((towel) =>
        towel.kind === "floor" ? [lying(towel, config.towel.size)] : [],
      ),
      ...Object.values(state.cups).flatMap((cup) =>
        cup.kind === "floor" ? [lying(cup, config.coffee.cupSize)] : [],
      ),
      ...Object.values(state.linen).flatMap((linen) =>
        linen.kind === "floor" ? [lying(linen, config.linen.size)] : [],
      ),
    ]
  }

  const keys = hooks.map((hook) => {
    const mesh = meshOf(keyShape(hook.color, hook.label), `key of ${hook.room}`)
    // Beside whoever carries it, its shadow would look like mud.
    mesh.castShadow = false
    inn.add(mesh)
    return { hook, mesh, flight: createFlight() }
  })
  const showKeys = ({ current, alpha }: Frame, map: string) => {
    const seconds = (current.step + alpha) / config.stepsPerSecond
    for (const { hook, mesh, flight } of keys) {
      /** Where it is with them, if that can be seen, and which way it faces. */
      const heldBy = (holder: KeyHolder) => {
        if (holder === "rack") {
          const at = { x: hook.x, y: hook.y, z: hook.z + 0.1 }
          return isDrawn(racks.get(hook.room)!) ? { at, turn: 0 } : null
        }
        const at = crowd.keyOf(holder)
        // Towards the camera
        return at && { at, turn: Math.PI / 4 }
      }
      const held = heldBy(current.keys[hook.room])
      mesh.visible = held !== null
      if (!held) {
        flight.stop()
        continue
      }
      const passing = crowd.passingOf(hook.room)
      const from = passing && heldBy(passing.from)
      const { at, turn } = flight.at(
        held,
        passing && {
          id: [passing.since, from !== null, ...passing.walking].join(),
          ...{ since: passing.since, from },
        },
        ...([seconds, map] as const),
      )
      mesh.position.copy(at)
      mesh.rotation.y = turn
    }
  }

  const mudShape = mudPatch(config.mudPatch, config.unitsPerTile)
  const waterShape = puddle(config.mudPatch, config.unitsPerTile)
  /** They are used again and again, for whatever mud there is. */
  const patches: Mesh[] = []
  const addPatch = () => {
    const mesh = meshOf(mudShape, "mud")
    mesh.castShadow = false
    patches.push(mesh)
    inn.add(mesh)
    return mesh
  }
  const showMud = (state: GameState, maps: readonly string[]) => {
    const here = state.mud.filter((mud) =>
      maps.includes(roomAt(world, middleOf(mud))),
    )
    here.forEach((patch, index) => {
      const { x, y, width, height } = patch
      const middle: SpacePoint = toSpace(
        { x: x + width / 2, y: y + height / 2 },
        0,
        config,
      )
      const mesh = patches[index] ?? addPatch()
      mesh.position.set(middle.x, 0, middle.z)
      const isWet = isWater(patch)
      mesh.geometry = isWet ? waterShape : mudShape
      mesh.name = isWet ? "water" : "mud"
    })
    patches.forEach((mesh, index) => {
      mesh.visible = index < here.length
    })
  }

  const leavesAt = createLeaves(world, config)
  const leaves = createLeavesShape()
  const leavesMesh = meshOf(leaves.shape, "leaves")
  leavesMesh.castShadow = false
  inn.add(leavesMesh)
  /** The leaves that the wind has blown in through the front door. */
  const showLeaves = (
    { current, alpha }: Frame,
    shown: readonly string[],
    isCalm: boolean,
  ) => {
    const all = shown.includes(roomAt(world, world.desk))
      ? leavesAt(gustsOf(current, config), current.step + alpha, isCalm)
      : []
    leavesMesh.visible = all.length > 0
    if (leavesMesh.visible) leaves.show(all)
  }

  // Those that nothing may be using yet.
  crowd.spares.add(
    meshOf(mudShape, "spare"),
    meshOf(waterShape, "spare"),
    ...[...linens, ...closetTowels].map(({ kind }) =>
      meshOf(kind.shape, "spare"),
    ),
  )

  /**
   * Each guest room with its bathroom, which are dark while all who stay there
   * sleep: whoever is awake puts the lamps on.
   */
  const suites = Object.entries(world.guestRooms).map(
    ([map, { bathroom }]) => ({
      map,
      maps: bathroom === undefined ? [map] : [map, bathroom],
    }),
  )
  /** The rooms that are dark, in one, and all that are in view. */
  let darkRooms = ""
  const showDark = (state: GameState, shown: readonly string[]) => {
    const { guests } = state
    const dark = suites
      .filter(({ map }) => {
        // Every room is as dark then, once the lamps have failed.
        if (isPowerOut(state) && blackoutOf(state, config) !== "failing")
          return false
        const staying = guests.filter(
          ({ plan, room }) => plan === "stay" && room === map,
        )
        return staying.length > 0 && staying.every(isAsleep)
      })
      .flatMap(({ maps }) => maps)
    const now = [...dark, "", ...shown].join()
    if (now === darkRooms) return
    darkRooms = now
    const inView = dark.filter((map) => shown.includes(map))
    lights.darken(inView.map((map) => world.rooms[map]))
    for (const map of suites.flatMap(({ maps }) => maps)) {
      const isDark = dark.includes(map)
      for (const air of airOf.get(map) ?? []) air.visible = !isDark
      rooms.get(map)!.traverse((object) => {
        if (!(object instanceof Mesh) || object.name !== "shades") return
        object.material = isDark ? shine.unlit : shine.shade
      })
    }
  }

  /** The fuse box and its lamp, and where that is, if the inn has one. */
  const hangFuseBox = () => {
    if (!world.fuseBox) return null
    const { x, y, width, height } = world.fuseBox
    const foot = { x: x + width / 2, y: y + height }
    const map = roomAt(world, foot)
    const group = groupFor(map, { ...foot, facing: "south" })
    const spot = toSpace(foot, 0, config)
    const lamp = meshOf(fuseLamp(spot), "fuse lamp", shine.fuseLamp)
    lamp.castShadow = false
    group.add(meshOf(fuseBox(spot), "fuse box", materialOf(map)), lamp)
    return { map, at: fuseLampAt(spot) }
  }
  const fuses = hangFuseBox()

  /** The doors of stoves, by which the fire in them lights the room. */
  const stoves = Object.entries(world.rooms).flatMap(([map, { furniture }]) =>
    furniture
      .filter(({ kind }) => kind === "stove")
      .map((stove) => {
        const { x, z } = stoveDoorOf(areaOf(stove, config))
        return { map, at: { x, y: 0.6, z: z + 0.35 } }
      }),
  )

  /**
   * What light there is in the rooms in view while the power is out, besides that of the
   * windows. The fuse box has the first, for whoever looks for it.
   */
  const showGlows = (
    { current, alpha }: Frame,
    maps: readonly string[],
    isCalm: boolean,
    { lamps, sight }: LightsNow,
  ) => {
    const seconds = isCalm ? 0 : (current.step + alpha) / config.stepsPerSecond
    const out = cutSince(current.power)
    const moment = blackoutOf(current, config)
    if (out === undefined || moment === "failing") {
      shine.lightFuses(...lampOfFuses(false, Math.min(1, lamps)))
      return lights.carry([])
    }
    // The first thing to be seen in the black, and so on from there
    const since = seconds - out / config.stepsPerSecond - BLACKOUT.over
    const blink = isCalm ? 1 : blinkAt(since)
    const red = moment === "black" ? 0 : blink
    shine.lightFuses(...lampOfFuses(true, red))
    const fires = isFireLow(current, config)
      ? []
      : stoves.map((each) => ({
          ...STOVE,
          ...each,
          level: sight * fireAt(seconds),
        }))
    const alarm = fuses ? [{ ...ALARM, ...fuses, level: red }] : []
    const glows = [...alarm, ...fires]
      .filter(({ map }) => maps.includes(map))
      .map(({ map, level, strength, ...glow }) => ({
        ...{ ...glow, room: world.rooms[map] },
        strength: strength * level,
      }))
    lights.carry(glows)
  }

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
        rooms.forEach((room, name) => castShadows(room, name === map))
      }
      // Before the lights, which are off there
      showDark(current, shown)
      const spot = viewer ? toSpace(viewer.place, 0, config) : null
      const now = showLight(frame, reducedMotion, spot, shown)
      inn.visible = viewer !== undefined
      if (!viewer || map === undefined) return undefined
      rooms.forEach((room, name) => {
        room.visible = shown.includes(name)
      })
      const ownDoors = world.rooms[map].doors.map(({ id }) => id)
      const seconds = (current.step + alpha) / config.stepsPerSecond
      const openOf = swings.at(current.doors, seconds, reducedMotion)
      for (const name of shown) {
        const sideOf = (id: string) => {
          if (name === map) return "own"
          return ownDoors.includes(id) ? "beyond" : "apart"
        }
        showDoors(rooms.get(name)!, current.doors, sideOf, openOf)
        showDisrepair(rooms.get(name)!, current)
      }
      seeThrough.show(
        spotsToSee(current, CHEST),
        spotsToSee(current, HEAD),
        shown,
        openOf,
        ...([seconds, reducedMotion] as const),
      )
      crowd.spares.visible = false
      showMud(current, shown)
      showLeaves(frame, shown, reducedMotion)
      showTime(frame)
      showBedding(frame, reducedMotion)
      const [drawnBefore, drawn] = [previous, current].map((state) =>
        withVisitorInBed(world, state, config),
      )
      const withAll = { ...frame, previous: drawnBefore, current: drawn }
      crowd.show(withAll, playerId, shown, reducedMotion)
      children.show(current, alpha, shown, reducedMotion ? null : seconds)
      // After the crowd, as it knows who has lain down
      fixtures.forEach((showFixture) => showFixture(drawn))
      mice.show(frame, shown, seconds, reducedMotion)
      geese.show(frame, shown, seconds, reducedMotion)
      showMachines(frame, reducedMotion)
      // After the crowd too, for whose hand it is in
      showPhone?.(frame, reducedMotion)
      showKeys(frame, map)
      showThings(current, shown, map)
      showGlows(frame, shown, reducedMotion, now)
      goalMarks.show(frame, playerId, seconds, reducedMotion)
      for (const { room, mesh } of reservedSigns)
        mesh.visible = isReserved(world, current, room, config)
      for (const { room, card, mesh } of cards)
        mesh.visible = doorCardOf(world, current, room) === card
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
      darkRooms = "all"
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
      })
      // Bags come and go, and their shape is kept for the next.
      shapes.add(shapeOfBag).add(shapeOfBigBag)
      shapes.forEach((shape) => shape.dispose())
      const all = [
        ...[surfaces, shine, lights, surroundings],
        ...[crowd, children, mice, geese, goalMarks, leaves],
      ]
      for (const each of all) {
        each.dispose()
      }
    },
  }
}
