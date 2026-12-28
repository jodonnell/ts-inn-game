import { describe, expect, it } from "vitest"
import {
  Box3,
  Color,
  Layers,
  Light,
  Material,
  Mesh,
  PointLight,
  ShaderLib,
  type ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type DirectionalLight,
  type Scene,
  type Vector4,
} from "three"
import { PLAINEST, QUALITY_STEPS } from "@/src/shared/render/quality"
import { toSpace } from "@/src/shared/render/space"
import { openingOf, lampSpots } from "@/src/render/windowsAndLamps"
import { asked } from "@/src/shared/sim/weather"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { COLD } from "@/src/sim/cold"
import { CONFIG } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { quietInn as innWorld } from "../quietInn"
import type { GameState } from "@/src/sim/state"
import { strikesOf } from "@/src/sim/storm"
import { roomAt, type Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"
import {
  game,
  hall,
  room3,
  room1,
  ownRoom,
  sceneOf,
  ownSceneOf,
  find,
} from "./shownInn"
import { still } from "./still"

describe("the light", () => {
  /** The step so many hours after the game starts. */
  const hoursIn = (hours: number) =>
    Math.round((CONFIG.stepsPerDay * hours) / 24)
  const START = 0
  /** In the storm of the first day, and on the clear day after it. */
  const [STORMY_NOON, STORMY_NIGHT] = [7, 18].map(hoursIn)
  const [NOON, NIGHT] = [24 + 7, 24 + 18].map(hoursIn)

  const lightsIn = (scene: Scene) => {
    const found: Light[] = []
    scene.traverseVisible((object) => {
      if (object instanceof Light) found.push(object)
    })
    return found
  }
  const lampsIn = (scene: Scene) =>
    lightsIn(scene).filter((light) => light instanceof PointLight)

  it("comes from every lamp in the room", () => {
    for (const place of [hall, room3, room1, ownRoom]) {
      const { scene } = sceneOf(game({ ann: place }))
      const lit = lampsIn(scene).filter(({ intensity }) => intensity > 0)
      const bulbs = lampSpots(innWorld.rooms[roomAt(innWorld, place)])
      expect(lit).toHaveLength(bulbs.length)
      lit.forEach(({ position }, index) => {
        // Not at the bulb itself, or the wall beside it would burn out.
        const away = position.distanceTo(bulbs[index] as Vector3)
        expect(away).toBeGreaterThan(0.1)
        expect(away).toBeLessThan(0.5)
      })
    }
  })

  const everyDoor = (state: GameState) => ({
    ...state,
    doors: Object.fromEntries(Object.keys(state.doors).map((id) => [id, true])),
  })

  /** Every room beside the hallway, as one sees them with every door open. */
  const SEEN_FROM_HALLWAY = roomsInView(
    innWorld,
    everyDoor(game({ ann: hall })).doors,
    "hallway",
  )

  it("comes from every lamp of every room in view", () => {
    const { scene } = sceneOf(everyDoor(game({ ann: hall })))
    const lit = lampsIn(scene).filter(({ intensity }) => intensity > 0)
    const bulbs = SEEN_FROM_HALLWAY.flatMap((map) =>
      lampSpots(innWorld.rooms[map]),
    )
    expect(lit).toHaveLength(bulbs.length)
    lit.forEach(({ position }, index) => {
      expect(position.distanceTo(bulbs[index] as Vector3)).toBeLessThan(0.5)
    })
  })

  it("has each lamp and window light only its own room", () => {
    const { scene, setQuality, show } = ownSceneOf(
      everyDoor(game({ ann: hall })),
    )
    const { material } = find(scene, "floor") as Mesh
    type Rooms = {
      value: readonly { x: number; y: number; z: number; w: number }[]
    }
    const shaderOf = () => {
      const { vertexShader, fragmentShader } = ShaderLib.standard
      const shader = {
        uniforms: {} as Record<string, Rooms>,
        vertexShader,
        fragmentShader,
      }
      ;(material as Material).onBeforeCompile(
        shader as never,
        undefined as never,
      )
      return shader
    }
    const middles = SEEN_FROM_HALLWAY.map((map) => {
      const [floor] = innWorld.rooms[map].floors
      return toSpace({
        x: floor.x + floor.width / 2,
        y: floor.y + floor.height / 2,
      })
    })
    const isIn = (
      { x, y, z, w }: Rooms["value"][number],
      at: { x: number; z: number },
    ) => at.x >= x && at.x <= z && at.z >= y && at.z <= w
    for (const plain of [false, true]) {
      setQuality(QUALITY_STEPS[plain ? PLAINEST : 0])
      show(still(everyDoor(game({ ann: hall }))), "ann")
      const { uniforms } = shaderOf()
      const counts = SEEN_FROM_HALLWAY.map(
        (map) => innWorld.rooms[map].lamps.length,
      )
      let lamp = 0
      counts.forEach((count, room) => {
        for (let i = 0; i < count; i += 1, lamp += 1) {
          const own = uniforms.uLampRooms.value[lamp]
          middles.forEach((middle, other) => {
            expect(isIn(own, middle), `lamp ${lamp} in ${other}`).toBe(
              other === room,
            )
          })
        }
      })
    }
    setQuality(QUALITY_STEPS[0])
    // The things of each room go through only its own windows.
    const opened = (each: Material) => {
      const { vertexShader, fragmentShader } = ShaderLib.lambert
      const shader = {
        uniforms: {} as Record<string, { value: readonly Vector4[] }>,
        ...{ vertexShader, fragmentShader },
      }
      each.onBeforeCompile(shader as never, undefined as never)
      return shader.uniforms.uOpenings.value
        .filter(({ x, y }) => x < y)
        .map(({ x, y }) => [x, y].map((value) => value.toFixed(2)).join())
    }
    const floors: Mesh[] = []
    scene.traverseVisible((object) => {
      if (object.name === "floor" && object instanceof Mesh) floors.push(object)
    })
    for (const map of SEEN_FROM_HALLWAY) {
      const [middle] = innWorld.rooms[map].floors.map((floor) =>
        toSpace({
          x: floor.x + floor.width / 2,
          y: floor.y + floor.height / 2,
        }),
      )
      const floor = floors.find((each) => {
        const box = new Box3().setFromObject(each)
        return box.containsPoint(new Vector3(middle.x, 0, middle.z))
      })!
      const own = innWorld.rooms[map].windows
        .map(openingOf)
        .map(({ from, to }) =>
          [from, to].map((value) => value.toFixed(2)).join(),
        )
      expect(opened(floor.material as Material), map).toEqual(own)
    }
  })

  it("has shadows cast only in the room one is in", () => {
    const casters = (place: Place) => {
      const { scene } = sceneOf(everyDoor(game({ ann: place })))
      const found = new Set<string>()
      scene.traverseVisible((object) => {
        if (!(object instanceof Mesh) || !object.castShadow) return
        if (object instanceof SkinnedMesh) return
        const box = new Box3().setFromObject(object)
        const middle = box.getCenter(new Vector3())
        const room = Object.entries(innWorld.rooms).find(([, { floors }]) =>
          floors.some((floor) => {
            const { x, z } = toSpace(floor)
            const end = toSpace({
              x: floor.x + floor.width,
              y: floor.y + floor.height,
            })
            return (
              middle.x >= x &&
              middle.x <= end.x &&
              middle.z >= z &&
              middle.z <= end.z
            )
          }),
        )
        if (room) found.add(room[0])
      })
      return found
    }
    expect([...casters(room3)]).toEqual(["room-3"])
    expect([...casters(hall)]).not.toContain("room-3")
  })

  it("has glossy things show only the lamps of their own room", () => {
    const { scene } = sceneOf(game({ ann: hall }))
    const { material } = find(scene, "floor") as Mesh
    const { vertexShader, fragmentShader } = ShaderLib.lambert
    const shader = { uniforms: {}, vertexShader, fragmentShader }
    ;(material as Material).onBeforeCompile(shader as never, undefined as never)
    const all = shader.fragmentShader.match(/shine \+= pointLights/g) ?? []
    const own =
      shader.fragmentShader.match(
        /isInLampRoom\( uLampRooms\[ i \] \) \) shine \+= pointLights/g,
      ) ?? []
    expect(all.length).toBeGreaterThan(0)
    expect(own).toHaveLength(all.length)
  })

  it("has as many lights in every room and at every hour", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    for (const place of [room3, room1, ownRoom, hall]) {
      for (const step of [START, STORMY_NIGHT, NOON, NIGHT]) {
        show(still(game({ ann: place }, { step })), "ann")
        // With one more or less, every shader would be made again.
        expect(lightsIn(scene)).toEqual(before)
        expect(
          lightsIn(scene).filter(({ castShadow }) => castShadow),
        ).toHaveLength(2)
      }
    }
  })

  it("comes through windows onto people too, but not in the plainest", () => {
    const { scene, setQuality } = ownSceneOf(game({ ann: hall }))
    const { material } = find(scene, "ann") as SkinnedMesh
    const shaderOf = (each: Material) => {
      const { vertexShader, fragmentShader } = ShaderLib.lambert
      const shader = { uniforms: {}, vertexShader, fragmentShader }
      each.onBeforeCompile(shader as never, undefined as never)
      return shader.fragmentShader
    }
    expect(shaderOf(material as Material)).toContain("#define WINDOW_LIGHT")
    setQuality(QUALITY_STEPS[PLAINEST])
    expect(shaderOf(material as Material)).not.toContain("#define WINDOW_LIGHT")
  })

  it("is simple in the plainest picture, with no light through windows", () => {
    const { scene, setQuality } = ownSceneOf(game({ ann: hall }))
    const before = lightsIn(scene)
    setQuality(QUALITY_STEPS[PLAINEST])
    const plain = lightsIn(scene)
    expect(plain.filter(({ castShadow }) => castShadow)).toEqual([])
    expect(plain.length).toBeLessThan(before.length)
    expect(shownIn(scene)).not.toContain("beams")
    setQuality(QUALITY_STEPS[0])
    expect(lightsIn(scene)).toEqual(before)
    expect(shownIn(scene)).toContain("beams")
  })

  it("is mostly lamps as the game starts, and not by day", () => {
    const { scene, show } = sceneOf(game({ ann: hall }, { step: START }))
    const brightest = () =>
      Math.max(...lampsIn(scene).map(({ intensity }) => intensity))
    const early = brightest()
    show(still(game({ ann: hall }, { step: NOON })), "ann")
    expect(brightest()).toBeLessThan(early / 2)
    show(still(game({ ann: hall }, { step: NIGHT })), "ann")
    expect(brightest()).toBeCloseTo(early)
  })

  it("is the same in the rain of a game with its own weather on the first day as later", () => {
    const [first, later] = [7, 24 + 7].map((hours) => {
      const step = hoursIn(hours)
      const weather = asked(1, "rain", minutesAt(step, CONFIG))
      const { scene } = sceneOf(game({ ann: ownRoom }, { step, weather }))
      return lightsIn(scene).map(({ intensity, color }) => [
        intensity,
        color.getHex(),
      ])
    })
    expect(first).toEqual(later)
  })

  it("goes on between the steps of the game", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const levelAt = (step: number, alpha: number) => {
      show({ ...still(game({ ann: hall }, { step })), alpha }, "ann")
      return lampsIn(scene)[0].intensity
    }
    // While it still gets lighter in the morning
    const step = hoursIn(24 + 1)
    expect(levelAt(step, 0.5)).toBeLessThan(levelAt(step, 0))
    expect(levelAt(step, 0.5)).toBeGreaterThan(levelAt(step + 1, 0))
  })

  it("comes through windows, where walls cast no shadow but people do", () => {
    const { scene } = sceneOf(game({ ann: hall }))
    const casters = (light: Light) => {
      const { camera } = (light as DirectionalLight).shadow
      const names: string[] = []
      // As three.js goes by: only with another layer than the first one are
      // they the camera's own.
      const layers = camera.layers.mask > 1 ? camera.layers : new Layers()
      scene.traverseVisible((object) => {
        if (object.castShadow && object.layers.test(layers)) {
          names.push(object.name)
        }
      })
      return names
    }
    const [key, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    expect(casters(key)).toEqual(expect.arrayContaining(["walls", "ann"]))
    expect(casters(sun)).toEqual(expect.arrayContaining(["furniture", "ann"]))
    expect(casters(sun)).not.toContain("walls")
  })

  it("flashes through the windows when lightning strikes near", () => {
    const strike = strikesOf()[0].step
    const { scene, show } = sceneOf(game({ ann: hall }))
    const lights = lightsIn(scene)
    const [, sun] = lights.filter(({ castShadow }) => castShadow)
    const sunAt = (step: number, isCalm = false) => {
      show(still(game({ ann: hall }, { step })), "ann", isCalm)
      expect(lightsIn(scene)).toEqual(lights)
      return sun.intensity
    }
    expect(sunAt(strike - 1)).toBe(0)
    const flash = sunAt(strike + 3)
    expect(flash).toBeGreaterThan(10)
    // Before the storm clears and lets the sun through
    expect(sunAt(strike + 2.5 * CONFIG.stepsPerSecond)).toBe(0)

    const calm = sunAt(strike + 18, true)
    expect(calm).toBeGreaterThan(1)
    expect(calm).toBeLessThan(flash / 2)
  })

  it("has snow fall on a freezing evening, and only then", () => {
    const { fromDay } = CONFIG.troubles
    const now = (fromDay * 24 + 17) * 60
    const step = stepsIn(now - CONFIG.startMinute, CONFIG)
    const { scene, show } = sceneOf(game({ ann: hall }))
    const snowWith = (due: GameState["troubles"]["due"]) => {
      const troubles = { random: 0, day: fromDay, due, seen: [] }
      show(still(game({ ann: hall }, { step, troubles })), "ann")
      const street = scene.getObjectByName("rain on the street") as Mesh
      const { uSnow } = (street.material as ShaderMaterial).uniforms
      return uSnow.value as number
    }
    expect(snowWith([])).toBe(0)
    expect(snowWith([{ id: COLD, at: now - 120 }])).toBe(1)
  })

  it("has the lightning of the storm", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const [, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    const sunAt = (step: number) => {
      show(still(game({ ann: hall }, { step })), "ann")
      return sun.intensity
    }
    const struck = strikesOf()[0].step + 3
    expect(sunAt(struck - 4)).toBe(0)
    expect(sunAt(struck)).toBeGreaterThan(10)
  })

  it("darkens what is around the rooms at night, in the storm too", () => {
    const outsideAt = (step: number) => {
      const { scene } = sceneOf(game({ ann: hall }, { step }))
      return (scene.background as Color).getHSL({} as never).l
    }
    expect(outsideAt(NIGHT)).toBeLessThan(outsideAt(NOON))
    expect(outsideAt(STORMY_NIGHT)).toBeLessThan(outsideAt(STORMY_NOON) / 1.5)
    expect(outsideAt(NOON)).toBeLessThan(0.3)
  })
})
