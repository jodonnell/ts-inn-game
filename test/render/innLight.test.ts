import { describe, expect, it } from "vitest"
import {
  Box3,
  Color,
  Layers,
  Light,
  Material,
  Mesh,
  PointLight,
  type ShaderMaterial,
  ShaderLib,
  SkinnedMesh,
  Vector3,
  type DirectionalLight,
  type Scene,
  type Vector4,
} from "three"
import { PLAINEST, QUALITY_STEPS } from "@/src/render/quality"
import { toSpace } from "@/src/render/space"
import { openingOf, lampSpots } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { stepsIn } from "@/src/sim/clock"
import { roomsInView } from "@/src/sim/doors"
import { quietInn as innWorld } from "../quietInn"
import type { GameState } from "@/src/sim/state"
import { sceneStrikes } from "@/src/sim/scene"
import { strikesOf } from "@/src/sim/storm"
import { roomAt, type Place } from "@/src/sim/world"
import { shownIn } from "./looking"
import {
  game,
  hall,
  room3,
  room1,
  ownRoom,
  sceneOf,
  ownSceneOf,
  find,
  LENGTH,
  GET_UP,
} from "./shownInn"
import { still } from "./still"

describe("the light", () => {
  /** The step so many hours after 5:32 AM. */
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

  it("goes on between the steps of the game", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const levelAt = (step: number, alpha: number) => {
      show({ ...still(game({ ann: hall }, { step })), alpha }, "ann")
      return lampsIn(scene)[0].intensity
    }
    const step = hoursIn(24 + 2)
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

  it("has rain fall on a later day on which it rains, under darker clouds", () => {
    const { fromDay, rain } = CONFIG.troubles
    const noon = (fromDay * 24 + 12) * 60
    const step = stepsIn(noon - CONFIG.startMinute, CONFIG)
    const { scene, show } = sceneOf(game({ ann: hall }))
    const [, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    const lookWith = (of: GameState["troubles"]["rain"]) => {
      const troubles = { random: 0, day: fromDay, ...(of && { rain: of }) }
      show(still(game({ ann: hall }, { step, troubles })), "ann")
      const street = scene.getObjectByName("rain on the street") as Mesh
      const { uRain } = (street.material as ShaderMaterial).uniforms
      return { rain: uRain.value as number, sun: sun.intensity }
    }
    const dry = lookWith(undefined)
    const wet = lookWith({ from: noon - 180, until: noon + 180 })
    expect(dry.rain).toBe(0)
    expect(wet.rain).toBeCloseTo(rain.strength)
    expect(wet.sun).toBeLessThan(dry.sun)
  })

  it("has snow fall on a freezing evening, and only then", () => {
    const { fromDay } = CONFIG.troubles
    const now = (fromDay * 24 + 17) * 60
    const step = stepsIn(now - CONFIG.startMinute, CONFIG)
    const { scene, show } = sceneOf(game({ ann: hall }))
    const snowWith = (cold: GameState["troubles"]["cold"]) => {
      const troubles = { random: 0, day: fromDay, ...(cold && { cold }) }
      show(still(game({ ann: hall }, { step, troubles })), "ann")
      const street = scene.getObjectByName("rain on the street") as Mesh
      const { uSnow } = (street.material as ShaderMaterial).uniforms
      return uSnow.value as number
    }
    expect(snowWith(undefined)).toBe(0)
    expect(snowWith({ from: now - 120, until: now + 120 })).toBe(1)
  })

  it("has the lightning of the opening scene, and then the storm's own", () => {
    const { scene, show } = sceneOf(game({ ann: hall }))
    const [, sun] = lightsIn(scene).filter(({ castShadow }) => castShadow)
    const sunAt = (step: number, playFrom: number | null) => {
      show(still(game({ ann: hall }, { step, playFrom })), "ann")
      return sun.intensity
    }
    const inScene = sceneStrikes()[1].step + 3
    const inPlay = strikesOf()[0].step + 3
    expect(sunAt(inScene - 4, null)).toBe(0)
    expect(sunAt(inScene, null)).toBeGreaterThan(10)
    expect(sunAt(inPlay, null)).toBe(0)
    // Skipping it in a flash has that fade, quickly.
    const soon = (seconds: number) =>
      sunAt(inScene + seconds * CONFIG.stepsPerSecond, inScene)
    expect(soon(0)).toBeCloseTo(sunAt(inScene, null))
    expect(soon(0.15)).toBeLessThan(soon(0))
    expect(soon(0.15)).toBeGreaterThan(1)
    expect(soon(0.35)).toBe(0)
    // And skipping it just before brings none.
    const before = sceneStrikes()[1].step - 1
    expect(sunAt(before + 3, before)).toBe(0)
    expect(sunAt(LENGTH + inPlay, LENGTH)).toBeGreaterThan(10)
    expect(sunAt(LENGTH + inScene, LENGTH)).toBe(0)
  })

  /** The light of each lamp and all others, and the ground around the room. */
  const lookOf = (step: number, playFrom: number | null, place = ownRoom) => {
    const { scene } = sceneOf(game({ ann: place }, { step, playFrom }))
    const lamps = lampsIn(scene).map(({ intensity }) => intensity)
    const others = lightsIn(scene)
      .filter((light) => !(light instanceof PointLight))
      .map(({ intensity }) => intensity)
    return { lamps, others, outside: (scene.background as Color).clone() }
  }

  it("keeps the hour it was at the start through the opening scene", () => {
    const start = lookOf(0, 0)
    expect(lookOf(NOON, NOON)).toEqual(start)
    expect(lookOf(NOON, 0)).not.toEqual(start)
  })

  it("is dark in the opening scene, with the lamps off until they get up", () => {
    const play = lookOf(LENGTH, LENGTH)
    expect(play).toEqual(lookOf(0, 0))
    for (const step of [120, 200, GET_UP]) {
      const dark = lookOf(step, null)
      expect(Math.max(...dark.lamps)).toBe(0)
      const [key, , , sky] = dark.others
      expect(key).toBeLessThan(0.6 * play.others[0])
      expect(sky).toBeGreaterThan(0)
    }
    const halfway = lookOf(GET_UP + 10, null)
    expect(halfway.lamps[0]).toBeCloseTo(play.lamps[0] / 2)
    // All of it is as in play before that begins.
    const last = lookOf(LENGTH - 1, null)
    expect(last).toEqual(play)
  })

  it("has its lamps come on quickly when the scene is skipped", () => {
    const lampAt = (step: number) => lookOf(step, 200).lamps[0]
    const full = lookOf(LENGTH, LENGTH).lamps[0]
    expect(lampAt(200)).toBe(0)
    expect(lampAt(203)).toBeGreaterThan(0.1 * full)
    expect(lampAt(203)).toBeLessThan(0.9 * full)
    expect(lampAt(207)).toBe(full)
  })

  it("goes by the steps of play at dusk, when no storm hides the hour", () => {
    const [dusk, scene] = [hoursIn(24 + 14.75), LENGTH]
    const lightAt = (step: number, playFrom: number) => {
      const inn = sceneOf(game({ ann: hall }, { step, playFrom }))
      const outside = (inn.scene.background as Color).getHex()
      return [outside, ...lightsIn(inn.scene).map((each) => each.intensity)]
    }
    const now = lightAt(dusk + scene, scene)
    expect(now).toEqual(lightAt(dusk, 0))
    expect(now).not.toEqual(lightAt(dusk + scene, 0))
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
