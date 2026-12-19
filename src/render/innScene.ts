import {
  Color,
  Group,
  Mesh,
  Scene,
  type BufferGeometry,
  type Object3D,
} from "three"
import { minuteOfDayAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Guest, Player } from "@/src/sim/state"
import type { Fixture, Place, RoomMap, World } from "@/src/sim/world"
import { areaOf, overlap } from "./areas"
import { daylightAt } from "./daylight"
import type { Frame } from "./frame"
import { makeBed, unmakeBed } from "./beds"
import { createLights, shadeWindowLight } from "./lights"
import { makePeopleShapes } from "./people"
import type { Quality } from "./quality"
import { buildRoom, FLOORS } from "./room"
import { createShine } from "./shine"
import { placeBetween } from "./smoothing"
import { toSpace, type SpacePoint } from "./space"
import { createSurfaces } from "./surfaces"
import { createSurroundings } from "./surroundings"
import {
  bucket,
  BUCKET_WATER,
  drop,
  KEY_COLORS,
  keyRack,
  keyShape,
  mudPatch,
  puddle,
} from "./things"
import { buildWallThings } from "./wallThings"

export type InnScene = Readonly<{
  scene: Scene
  /**
   * Shows the room a player is in, with everyone and everything in it, and
   * says where that player is drawn. It shows only the background if they aren't
   * in the game. With reduced motion, water doesn't fall and nobody bobs.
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

/** How high someone bobs as they walk, in tiles, and how often in a second. */
const BOB = { height: 0.07, perSecond: 5 }

/** A drop falls from this height until its middle is this far above the water. */
const DROP = { from: 2.1, above: 0.1 }

/** How high the hooks on the wall are, in tiles. */
const HOOK_HEIGHT = 1.35

/**
 * Where a key is held, from the feet of whoever carries it: to the left on the
 * screen and a little nearer, so neither they nor the furniture ever hide it,
 * whichever way they face.
 */
const IN_HAND = { x: -0.36, y: 1, z: 0.5 }

/** Someone as they are drawn. */
type Figure = {
  mesh: Mesh
  drops: Mesh
  /** Where they were when last drawn, whether that was in sight or not. */
  seen: Place
}

/** The whole inn in 3D. Everything is made here, and later only moved. */
export const createInnScene = (world: World, config = CONFIG): InnScene => {
  const scene = new Scene()
  const surfaces = createSurfaces()
  const { material } = surfaces
  const people = makePeopleShapes()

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

  const showLight = ({ current, alpha }: Frame) => {
    const daylight = daylightAt(minuteOfDayAt(current.step + alpha, config))
    lights.follow(daylight)
    outside.copy(daylight.outside)
    shine.follow(daylight)
    surroundings.follow(daylight)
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
    const air = shine.inAir(room)
    group.add(air)
    inTheAir.push(...air.children)
    rooms.set(map, group)
    inn.add(group)
  }

  const figures = new Map<string, Figure>()

  /** Draws each fixture as it is now. */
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

  /** Where each key hangs, by its room. */
  const hooks = Object.entries(world.guestRooms).map(
    ([room, { keySlot }], i) => ({
      room,
      ...{ map: keySlot.map, label: keySlot.label },
      color: KEY_COLORS[i % KEY_COLORS.length],
      ...toSpace(
        { x: keySlot.x + keySlot.width / 2, y: keySlot.y + keySlot.height },
        HOOK_HEIGHT,
        config,
      ),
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
    return { hook, mesh }
  })
  const showKeys = (state: GameState, map: string) => {
    for (const { hook, mesh } of keys) {
      const holder = state.keys[hook.room]
      if (holder === "rack") {
        mesh.visible = hook.map === map
        mesh.position.set(hook.x, hook.y, hook.z + 0.1)
        mesh.rotation.y = 0
      } else {
        const carrier = figures.get(`${holder.kind} ${holder.id}`)?.mesh
        mesh.visible = carrier?.visible ?? false
        if (carrier) mesh.position.copy(carrier.position).add(IN_HAND)
        // Towards the camera
        mesh.rotation.y = Math.PI / 4
      }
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

  /**
   * The coat for a player who comes into the game, which they keep: the first
   * that nobody wears, or the fewest do.
   */
  const pickCoat = () => {
    const worn = [...figures.values()].map(({ mesh }) => mesh.geometry)
    const wearers = (coat: BufferGeometry) =>
      worn.filter((each) => each === coat).length
    return people.managers.toSorted((a, b) => wearers(a) - wearers(b))[0]
  }

  const showPerson = (
    name: string,
    pickLook: () => BufferGeometry,
    { id, place }: Player | Guest,
    before: Place | undefined,
    { alpha, current }: Frame,
    map: string,
    reducedMotion: boolean,
  ) => {
    let figure = figures.get(name)
    if (!figure) {
      const mesh = meshOf(pickLook(), id)
      const drops = meshOf(people.drops, `${id}: drops`)
      mesh.add(drops)
      inn.add(mesh)
      figure = { mesh, drops, seen: before ?? place }
      figures.set(name, figure)
    }
    const { mesh, seen } = figure
    // Everyone comes in through a door at the back, so they face away from it.
    if (seen.map !== place.map) mesh.rotation.y = 0
    else if (seen.x !== place.x || seen.y !== place.y) {
      mesh.rotation.y = Math.atan2(place.x - seen.x, place.y - seen.y)
    }
    figure.seen = place
    const isBobbing =
      !reducedMotion &&
      before?.map === place.map &&
      (before.x !== place.x || before.y !== place.y)
    const seconds = (current.step + alpha) / config.stepsPerSecond
    const height = isBobbing
      ? BOB.height * Math.abs(Math.sin(seconds * Math.PI * BOB.perSecond))
      : 0
    const { x, y, z } = toSpace(
      placeBetween(before, place, alpha),
      height,
      config,
    )
    mesh.position.set(x, y, z)
    mesh.visible = place.map === map
    return figure
  }

  const showPeople = (frame: Frame, map: string, reducedMotion: boolean) => {
    const { previous, current } = frame
    const here = new Set([
      ...current.players.map(({ id }) => `player ${id}`),
      ...current.guests.map(({ id }) => `guest ${id}`),
    ])
    // Before anyone comes in, who may then have their coat.
    for (const [name, { mesh }] of figures) {
      if (here.has(name)) continue
      mesh.removeFromParent()
      figures.delete(name)
    }
    const placeIn = (list: readonly (Player | Guest)[], id: string) =>
      list.find((each) => each.id === id)?.place
    for (const player of current.players) {
      const { drops } = showPerson(
        `player ${player.id}`,
        pickCoat,
        player,
        placeIn(previous.players, player.id),
        frame,
        map,
        reducedMotion,
      )
      drops.visible = false
    }
    for (const guest of current.guests) {
      const { drops } = showPerson(
        `guest ${guest.id}`,
        () => people.guest,
        guest,
        placeIn(previous.guests, guest.id),
        frame,
        map,
        reducedMotion,
      )
      drops.visible = guest.wet
    }
  }

  // One of each shape that nothing may be using yet.
  const spares = new Group()
  for (const shape of [
    ...people.managers,
    people.guest,
    people.drops,
    mudShape,
  ]) {
    spares.add(meshOf(shape, "spare"))
  }
  inn.add(spares)

  return {
    scene,
    show(frame, playerId, reducedMotion = false) {
      const { previous, current, alpha } = frame
      const viewer = current.players.find(({ id }) => id === playerId)
      if (viewer && viewer.place.map !== litMap) {
        litMap = viewer.place.map
        lights.moveTo(world.maps[litMap])
        surroundings.moveTo(world.maps[litMap])
      }
      showLight(frame)
      inn.visible = viewer !== undefined
      if (!viewer) return undefined
      const { map } = viewer.place
      rooms.forEach((room, name) => {
        room.visible = name === map
      })
      spares.visible = false
      const drops = (current.step + alpha) / config.dripSteps
      const fallen = reducedMotion ? 0.7 : drops % 1
      fixtures.forEach((showFixture) => showFixture(current, fallen))
      showMud(current, map)
      showPeople(frame, map, reducedMotion)
      showKeys(current, map)
      const before = previous.players.find(({ id }) => id === playerId)
      return placeBetween(before?.place, viewer.place, alpha)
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
        if (object instanceof Mesh) shapes.add(object.geometry)
      })
      shapes.forEach((shape) => shape.dispose())
      for (const each of [surfaces, shine, lights, surroundings]) each.dispose()
    },
  }
}
