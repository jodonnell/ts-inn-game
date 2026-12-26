import {
  BufferGeometry,
  DynamicDrawUsage,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferAttribute,
} from "three"
import { randomFrom } from "@/src/shared/sim/random"
import { roomAt } from "@/src/sim/world"
import { lump } from "@/src/shared/render/bodies"
import type { Frame } from "./frame"
import { join } from "@/src/shared/render/shapes"
import { placeBetween } from "./smoothing"
import type { SpacePoint } from "@/src/shared/render/space"
import { toStanding } from "./stairs"
import type { Stage } from "./stage"

/*
 * The bees that are about: each flies round and round the middle of the swarm, by the time
 * alone. Where that middle is, the rules say. All of them are one shape, which is written
 * anew as they move.
 */

const BEES = 42
const SIZE = 1.5
const YELLOW = 0xf6b81f
const BLACK = 0x231a12
const WING = 0xe9f3f6

/** One bee, much larger than life so that it is seen, which looks along z. */
const beeShape = () => {
  const round = { sides: 6, rings: 4 }
  return join([
    lump([0, 0, 0.012], [0.036, 0.036, 0.034], YELLOW, round),
    lump([0, 0, -0.026], [0.037, 0.037, 0.018], BLACK, round),
    lump([0, 0, -0.052], [0.028, 0.028, 0.026], YELLOW, round),
    lump([0, 0.003, 0.052], [0.025, 0.025, 0.022], BLACK, round),
    lump([0.05, 0.036, -0.012], [0.042, 0.004, 0.02], WING, round),
    lump([-0.05, 0.036, -0.012], [0.042, 0.004, 0.02], WING, round),
  ])
}

/** How one of them flies: so far out and high, and how fast it does each. */
type Flight = Readonly<{
  out: number
  high: number
  bobs: number
  turns: number
  wavers: number
  phase: number
}>

const flightsOf = (): readonly Flight[] => {
  const random = randomFrom(7)
  return Array.from({ length: BEES }, () => ({
    // Most of them near the middle
    out: 0.12 + 0.72 * random() ** 1.3,
    high: 0.75 + 0.85 * random(),
    bobs: 0.08 + 0.17 * random(),
    turns: (random() < 0.5 ? -1 : 1) * (2 + 2.6 * random()),
    wavers: 2 + 3 * random(),
    phase: 2 * Math.PI * random(),
  }))
}

const spotOf = (
  { out, high, bobs, turns, wavers, phase }: Flight,
  seconds: number,
): SpacePoint => {
  const round = phase + turns * seconds
  const far = out * (1 + 0.35 * Math.sin(phase * 3 + wavers * seconds))
  return {
    x: far * Math.cos(round),
    y: high + bobs * Math.sin(phase * 5 + 1.7 * wavers * seconds),
    z: far * Math.sin(round),
  }
}

/** As many copies of a list of numbers for each corner. */
const copied = (attribute: BufferAttribute, times: number) => {
  const { array, itemSize, count } = attribute
  const all = new Float32Array(count * itemSize * times)
  for (let i = 0; i < times; i += 1) all.set(array, i * count * itemSize)
  return new (attribute.constructor as typeof BufferAttribute)(all, itemSize)
}

const createSwarmShape = () => {
  const one = beeShape()
  const shape = new BufferGeometry()
  for (const [name, attribute] of Object.entries(one.attributes))
    shape.setAttribute(name, copied(attribute as BufferAttribute, BEES))
  const [places, normals] = [
    one.getAttribute("position"),
    one.getAttribute("normal"),
  ]
  const [allPlaces, allNormals] = [
    shape.getAttribute("position") as BufferAttribute,
    shape.getAttribute("normal") as BufferAttribute,
  ]
  allPlaces.setUsage(DynamicDrawUsage)
  allNormals.setUsage(DynamicDrawUsage)
  const flights = flightsOf()
  const [corner, middle, size] = [
    new Vector3(),
    new Vector3(),
    new Vector3(SIZE, SIZE, SIZE),
  ]
  const [turn, angles, put] = [new Quaternion(), new Euler(), new Matrix4()]
  return {
    shape,
    /** Has each where it is after so many seconds. */
    fly(seconds: number) {
      flights.forEach((flight, i) => {
        const { x, y, z } = spotOf(flight, seconds)
        const next = spotOf(flight, seconds + 0.02)
        const heading = Math.atan2(next.x - x, next.z - z)
        turn.setFromEuler(angles.set(0, heading, 0))
        put.compose(middle.set(x, y, z), turn, size)
        for (let k = 0; k < places.count; k += 1) {
          const at = i * places.count + k
          corner.fromBufferAttribute(places, k).applyMatrix4(put)
          allPlaces.setXYZ(at, corner.x, corner.y, corner.z)
          corner.fromBufferAttribute(normals, k).applyQuaternion(turn)
          allNormals.setXYZ(at, corner.x, corner.y, corner.z)
        }
      })
      allPlaces.needsUpdate = true
      allNormals.needsUpdate = true
    },
    /** What only this needs. The shape itself goes with the scene. */
    dispose: () => one.dispose(),
  }
}

export const createSwarmView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
  const swarm = createSwarmShape()
  const mesh = meshOf(swarm.shape, "swarm")
  mesh.castShadow = false
  mesh.visible = false
  inn.add(mesh)
  return {
    show(
      { previous, current, alpha }: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { bees } = current
      mesh.visible =
        bees !== undefined && shown.includes(roomAt(stage.world, bees.place))
      if (!bees || !mesh.visible) return
      const place = placeBetween(previous.bees?.place, bees.place, alpha)
      mesh.position.copy(toStanding(stage.world, place, 0, config))
      swarm.fly(isCalm ? 0 : seconds)
    },
    dispose: swarm.dispose,
  }
}
