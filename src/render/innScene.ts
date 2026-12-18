import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  Scene,
  type BufferGeometry,
} from "three"
import { clockAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Guest, Player } from "@/src/sim/state"
import type { Fixture, Place, RoomMap, World } from "@/src/sim/world"
import type { Frame } from "./frame"
import { makePeopleShapes } from "./people"
import { areaOf, buildRoom } from "./room"
import { placeBetween } from "./smoothing"
import { toSpace, type SpacePoint } from "./space"
import {
  bucket,
  BUCKET_WATER,
  drop,
  KEY_COLORS,
  keyRack,
  keyShape,
  madeBed,
  mudPatch,
  puddle,
  unmadeBed,
} from "./things"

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
  /** Shows every shape there is, for the graphics card to take in. */
  showEverything: () => void
  /** Frees everything. The scene can't be drawn again. */
  dispose: () => void
}>

/** Light and the colour around the rooms, by day and in the middle of night. */
const DAY = {
  ...{ sun: 2.1, sunColor: 0xfff0dc, sky: 1.7, skyColor: 0xffffff },
  ...{ groundColor: 0xc9a994, outside: 0xb9a793 },
}
const NIGHT: typeof DAY = {
  ...{ sun: 1, sunColor: 0xb9c6ff, sky: 1.2, skyColor: 0xa9b2e0 },
  ...{ groundColor: 0x6a5c86, outside: 0x1d2036 },
}

/**
 * Where the sun is from the middle of a room: in the south-east, so the tall
 * walls throw no shadow into it. Its shadows reach over any room of the inn.
 */
const SUN = { x: 7, y: 20, z: 12, reach: 20, shadowPixels: 2048 }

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
  const material = new MeshLambertMaterial({ vertexColors: true })
  const people = makePeopleShapes()

  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(SUN.shadowPixels, SUN.shadowPixels)
  sun.shadow.normalBias = 0.03
  const { camera } = sun.shadow
  camera.left = camera.bottom = -SUN.reach
  camera.right = camera.top = SUN.reach
  camera.far = 60
  const sky = new HemisphereLight()
  const outside = new Color()
  scene.background = outside
  /** Everything but the light. */
  const inn = new Group()
  scene.add(sun, sun.target, sky, inn)

  const showLight = (state: GameState) => {
    const { night } = clockAt(state.step, config)
    const between = (day: number, dark: number) => day + (dark - day) * night
    const mix = (color: Color, day: number, dark: number) =>
      color.set(day).lerp(nightColor.set(dark), night)
    sun.intensity = between(DAY.sun, NIGHT.sun)
    sky.intensity = between(DAY.sky, NIGHT.sky)
    mix(sun.color, DAY.sunColor, NIGHT.sunColor)
    mix(sky.color, DAY.skyColor, NIGHT.skyColor)
    mix(sky.groundColor, DAY.groundColor, NIGHT.groundColor)
    mix(outside, DAY.outside, NIGHT.outside)
  }
  const aimSun = ({ width, height }: RoomMap) => {
    const { x, z } = toSpace({ x: width / 2, y: height / 2 }, 0, config)
    sun.target.position.set(x, 0, z)
    sun.position.set(x + SUN.x, SUN.y, z + SUN.z)
  }
  const nightColor = new Color()

  const meshOf = (shape: BufferGeometry, name: string) => {
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    return mesh
  }

  const rooms = new Map<string, Group>()
  for (const [map, room] of Object.entries(world.maps)) {
    const group = buildRoom(room, material, config)
    rooms.set(map, group)
    inn.add(group)
  }

  const figures = new Map<string, Figure>()

  /** Draws each fixture as it is now. */
  const fixtures: ((state: GameState, fallen: number) => void)[] = []
  const addFixture = (room: Group, fixture: Fixture) => {
    const { id, type } = fixture
    const area = areaOf(fixture, config)
    const [doneShape, undoneShape, doneName, undoneName] =
      type === "bed"
        ? ([madeBed, unmadeBed, "made", "unmade"] as const)
        : ([bucket, puddle, "bucket", "puddle"] as const)
    const done = meshOf(doneShape(area), `${id}: ${doneName}`)
    const undone = meshOf(undoneShape(area), `${id}: ${undoneName}`)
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
  for (const [map, { fixtures: list }] of Object.entries(world.maps)) {
    list.forEach((fixture) => addFixture(rooms.get(map)!, fixture))
  }

  /** Where each key hangs, by its room. */
  const hooks = Object.entries(world.guestRooms).map(
    ([room, { keySlot }], i) => ({
      room,
      map: keySlot.map,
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
    const mesh = meshOf(keyShape(hook.color), `key of ${hook.room}`)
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
      showLight(current)
      inn.visible = viewer !== undefined
      if (!viewer) return undefined
      const { map } = viewer.place
      rooms.forEach((room, name) => {
        room.visible = name === map
      })
      spares.visible = false
      aimSun(world.maps[map])
      const drops = (current.step + alpha) / config.dripSteps
      const fallen = reducedMotion ? 0.7 : drops % 1
      fixtures.forEach((showFixture) => showFixture(current, fallen))
      showMud(current, map)
      showPeople(frame, map, reducedMotion)
      showKeys(current, map)
      const before = previous.players.find(({ id }) => id === playerId)
      return placeBetween(before?.place, viewer.place, alpha)
    },
    showEverything() {
      scene.traverse((object) => {
        object.visible = true
      })
    },
    dispose() {
      const shapes = new Set<BufferGeometry>()
      scene.traverse((object) => {
        if (object instanceof Mesh) shapes.add(object.geometry)
      })
      shapes.forEach((shape) => shape.dispose())
      material.dispose()
      sun.dispose()
    },
  }
}
