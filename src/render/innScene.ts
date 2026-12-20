import {
  Color,
  Group,
  Mesh,
  Scene,
  type ShaderMaterial,
  SkinnedMesh,
  type BufferGeometry,
  type Object3D,
} from "three"
import { minuteOfDayAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { sceneStrikes } from "@/src/sim/scene"
import type { GameState, KeyHolder } from "@/src/sim/state"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"
import type { Fixture, Place, RoomMap, World } from "@/src/sim/world"
import { areaOf, overlap } from "./areas"
import { clockHands, clocksIn, handsAt } from "./clocks"
import { createCrowd } from "./crowd"
import { daylightAt } from "./daylight"
import type { Frame } from "./frame"
import { createFlight, hookOf } from "./handing"
import { createBedding } from "./bedding"
import { makeBed, unmakeBed } from "./beds"
import { bedsIn, inBedAt } from "./inBed"
import { createLights, shadeWindowLight } from "./lights"
import { litterShape } from "./litter"
import { openingAt } from "./opening"
import { screenShapes } from "./ornaments"
import type { Quality } from "./quality"
import { buildRoom, FLOORS } from "./room"
import { createShine, fireShapes } from "./shine"
import { placeBetween } from "./smoothing"
import { toSpace, type SpacePoint } from "./space"
import { flashAt, inStorm } from "./storm"
import { createSurfaces } from "./surfaces"
import { createSurroundings } from "./surroundings"
import {
  bucket,
  BUCKET_WATER,
  bucketInHand,
  drop,
  KEY_COLORS,
  keyRack,
  keyShape,
  mop,
  mopHandle,
  mudPatch,
  puddle,
} from "./things"
import { buildWallThings } from "./wallThings"

export type InnScene = Readonly<{
  scene: Scene
  /**
   * Shows the room a player is in, with everyone and everything in it, and
   * says where that player is drawn. It shows only the background if they aren't
   * in the game. With reduced motion, water doesn't fall, nobody bobs and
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

/** A drop falls from this height until its middle is this far above the water. */
const DROP = { from: 2.1, above: 0.1 }

/** The whole inn in 3D. Everything is made here, and later only moved. */
export const createInnScene = (world: World, config = CONFIG): InnScene => {
  const scene = new Scene()
  const surfaces = createSurfaces()
  const { material } = surfaces

  const lights = createLights(Object.values(world.maps))
  lights.light(material)
  const shine = createShine()
  const surroundings = createSurroundings(Object.values(world.maps))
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
    const own = flashAt(strikes.play, played, isCalm, config)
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
  const showLight = (frame: Frame, isCalm: boolean) => {
    const { current, alpha } = frame
    const { lit, left, phone } = openingAt(current, alpha, config)
    const step = current.step + alpha
    const played = playStepAt(current, alpha)
    const daylight = inStorm(
      daylightAt(minuteOfDayAt(played, config)),
      stormStrengthAt(played, config),
      flashIn(frame, left, isCalm),
      lit,
    )
    lights.follow(daylight)
    outside.copy(daylight.outside)
    const seconds = isCalm ? 0 : step / config.stepsPerSecond
    shine.follow(daylight, seconds)
    shine.burn(seconds)
    surroundings.follow(daylight, seconds)
    shine.lightScreens(phone)
    screens.forEach((screen) => {
      screen.visible = phone > 0
    })
  }

  const meshOf = (shape: BufferGeometry, name: string) => {
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    shadeWindowLight(mesh)
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    return mesh
  }

  const rooms = new Map<string, Group>()
  /** What is left out of the plainest picture. */
  const inTheAir: Object3D[] = []
  let isPlain = false
  /** The map of the room that the lights are in. */
  let litMap: string | undefined
  for (const [map, room] of Object.entries(world.maps)) {
    const group = buildRoom(room, material, config)
    const furniture = group.getObjectByName("furniture")
    if (furniture) shadeWindowLight(furniture)
    const { pane, shade } = shine
    group.add(buildWallThings(room, { solid: material, pane, shade }))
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
    const air = shine.inAir(room)
    group.add(air)
    inTheAir.push(...air.children)
    rooms.set(map, group)
    inn.add(group)
  }

  const tools = { mop: mop(), handle: mopHandle(), bucket: bucketInHand() }
  const crowd = createCrowd(
    world,
    {
      material() {
        const cloth = surfaces.makeMaterial()
        lights.light(cloth)
        return cloth
      },
      tools: () => ({
        mop: meshOf(tools.mop, "mop"),
        handle: meshOf(tools.handle, "handle"),
        bucket: meshOf(tools.bucket, "bucket"),
      }),
    },
    config,
  )
  inn.add(crowd.group, crowd.spares)

  /** Draws each fixture as it is now, and each thing on a floor. */
  const fixtures: ((state: GameState, fallen: number) => void)[] = []
  const addFixture = (
    room: Group,
    fixture: Fixture,
    floors: RoomMap["floors"],
  ) => {
    const { id, type } = fixture
    const area = areaOf(fixture, config)
    /** What the floor under it is laid with. */
    const under = floors.find((floor) => overlap(areaOf(floor, config), area))
    const { pattern } = FLOORS[under?.kind ?? "bedroom"]
    const [done, undone] =
      type === "bed"
        ? [
            meshOf(makeBed(area), `${id}: made`),
            meshOf(unmakeBed(area), `${id}: unmade`),
          ]
        : [
            meshOf(bucket(area, pattern), `${id}: bucket`),
            meshOf(puddle(area, pattern), `${id}: puddle`),
          ]
    room.add(done, undone)
    fixtures.push(({ fixtures: states }) => {
      done.visible = states[id].done
      undone.visible = !states[id].done
    })
    if (type !== "leak") return
    const falling = meshOf(drop(), `${id}: drop`)
    // In the light from the side it would be a dark spot on the floor far away.
    falling.castShadow = false
    falling.position.set(area.x + area.width / 2, 0, area.z + area.depth / 2)
    room.add(falling)
    fixtures.push(({ fixtures: states }, fallen) => {
      const to = DROP.above + (states[id].done ? BUCKET_WATER : 0)
      falling.position.y = DROP.from + (to - DROP.from) * fallen ** 2
    })
  }
  for (const [map, room] of Object.entries(world.maps)) {
    for (const fixture of room.fixtures) {
      addFixture(rooms.get(map)!, fixture, room.floors)
    }
  }

  for (const [map, room] of Object.entries(world.maps)) {
    for (const thing of room.litter) {
      const { id, kind } = thing
      const mesh = meshOf(litterShape(kind, areaOf(thing, config)), id)
      rooms.get(map)!.add(mesh)
      fixtures.push(({ litter }) => {
        mesh.visible = litter[id]
      })
    }
  }

  const clocks = Object.entries(world.maps).flatMap(([map, room]) =>
    clocksIn(room).map((clock) => {
      const shapes = clockHands(clock.width / config.unitsPerTile)
      const add = (hand: "hour" | "minute") => {
        const mesh = meshOf(shapes[hand], `${hand} hand`)
        // Right before the dial, it would hardly be seen.
        mesh.castShadow = false
        mesh.position.copy(clock[hand])
        rooms.get(map)!.add(mesh)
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
    rooms.get(bed.start.map)!.add(meshOf(shape, name))
    return { bed, lay }
  })
  const showBedding = ({ current, alpha }: Frame, isCalm: boolean) => {
    for (const { bed, lay } of bedding) {
      lay(inBedAt(bed, current, alpha, isCalm, config)?.cover ?? null)
    }
  }

  /** Where each key hangs, by its room. */
  const hooks = Object.entries(world.guestRooms).map(
    ([room, { keySlot }], i) => ({
      room,
      ...{ map: keySlot.map, label: keySlot.label },
      color: KEY_COLORS[i % KEY_COLORS.length],
      ...hookOf(keySlot, config),
    }),
  )
  for (const map of new Set(hooks.map((hook) => hook.map))) {
    const onWall = hooks.filter((hook) => hook.map === map)
    rooms.get(map)!.add(meshOf(keyRack(onWall), "key rack"))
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
          return hook.map === map ? { at, turn: 0 } : null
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
  /** They are used again and again, for whatever mud there is. */
  const patches: Mesh[] = []
  const addPatch = () => {
    const mesh = meshOf(mudShape, "mud")
    mesh.castShadow = false
    patches.push(mesh)
    inn.add(mesh)
    return mesh
  }
  const showMud = (state: GameState, map: string) => {
    const here = state.mud.filter((mud) => mud.map === map)
    here.forEach(({ x, y, width, height }, index) => {
      const middle: SpacePoint = toSpace(
        { x: x + width / 2, y: y + height / 2 },
        0,
        config,
      )
      const mesh = patches[index] ?? addPatch()
      mesh.position.set(middle.x, 0, middle.z)
    })
    patches.forEach((mesh, index) => {
      mesh.visible = index < here.length
    })
  }

  // One that nothing may be using yet.
  crowd.spares.add(meshOf(mudShape, "spare"))

  return {
    scene,
    show(frame, playerId, reducedMotion = false) {
      const { previous, current, alpha, ownAlpha = alpha } = frame
      const viewer = current.players.find(({ id }) => id === playerId)
      if (viewer && viewer.place.map !== litMap) {
        litMap = viewer.place.map
        lights.moveTo(world.maps[litMap])
        surroundings.moveTo(world.maps[litMap])
      }
      showLight(frame, reducedMotion)
      inn.visible = viewer !== undefined
      if (!viewer) return undefined
      const { map } = viewer.place
      rooms.forEach((room, name) => {
        room.visible = name === map
      })
      crowd.spares.visible = false
      const drops = (current.step + alpha) / config.dripSteps
      const fallen = reducedMotion ? 0.7 : drops % 1
      fixtures.forEach((showFixture) => showFixture(current, fallen))
      showMud(current, map)
      showTime(frame)
      showBedding(frame, reducedMotion)
      crowd.show(frame, playerId, map, reducedMotion)
      showKeys(frame, map)
      const before = previous.players.find(({ id }) => id === playerId)
      return placeBetween(before?.place, viewer.place, ownAlpha)
    },
    setQuality(quality) {
      isPlain = quality.plain
      lights.setPlain(isPlain)
      for (const each of inTheAir) each.visible = !isPlain
    },
    showEverything() {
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
      shapes.forEach((shape) => shape.dispose())
      for (const each of [surfaces, shine, lights, surroundings, crowd]) {
        each.dispose()
      }
    },
  }
}
