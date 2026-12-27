import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Material,
} from "three"
import type { Car } from "@/src/outside/town/sim/place"
import type { Night } from "@/src/outside/town/sim/state"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import {
  block,
  BRASS,
  join,
  paint,
  polished,
  post,
  rod,
} from "@/src/shared/render/shapes"

/*
 * What a car with fuel in it is known by: its filler stands open, and a hose hangs from there
 * into a small can on the ground, in a light as what was dropped has. All of that is gone with the fuel.
 */

const UNITS = 3200
const [RED, DARK, RUBBER] = [0xd8402f, 0x2a2c33, 0xd9a441]

/** At a filler whose car is on the side of -x. */
const hoseShape = () =>
  join([
    // The open flap, and what is behind it
    block({ x: -0.03, z: -0.09, width: 0.05, depth: 0.18 }, 0.42, 0.18, DARK),
    polished(
      block({ x: 0, z: 0.1, width: 0.17, depth: 0.03 }, 0.42, 0.18, BRASS),
    ),
    rod(
      [
        [0, 0.52, 0],
        [0.13, 0.62, 0],
        [0.27, 0.56, 0.02],
        [0.33, 0.4, 0.03],
        [0.33, 0.24, 0.03],
      ],
      ...([0.028, RUBBER, 18] as const),
    ),
    block({ x: 0.23, z: -0.13, width: 0.2, depth: 0.32 }, 0.01, 0.25, RED),
    rod(
      [
        [0.33, 0.25, -0.1],
        [0.33, 0.33, -0.08],
        [0.33, 0.33, -0.02],
      ],
      ...([0.018, DARK] as const),
    ),
    post({ x: 0.33, z: 0.03 }, 0.045, 0.045, 0.25, 0.04, DARK),
  ])

/** Which way it is out of the car there, as a turn about y. */
const turnOf = ({ x, y, width, height, cap }: Car) => {
  const [across, down] = [
    (cap.x - x - width / 2) / width,
    (cap.y - y - height / 2) / height,
  ]
  return Math.abs(across) > Math.abs(down)
    ? across > 0
      ? 0
      : Math.PI
    : down > 0
      ? -Math.PI / 2
      : Math.PI / 2
}

export const createFillers = (
  material: Material,
  cars: readonly Car[] = [],
) => {
  const group = new Group()
  const hose = hoseShape()
  const light = join([
    paint(
      new RingGeometry(0.36, 0.46, 28)
        .rotateX(-Math.PI / 2)
        .translate(0.33, 0.05, 0.03),
      0xffffff,
    ),
    // To be seen over a car that stands before it
    paint(
      new CylinderGeometry(0.05, 0.24, 1.9, 16, 1, true).translate(
        ...([0.33, 0.95, 0.03] as const),
      ),
      0x6a6a6a,
    ),
  ])
  const glow = new MeshBasicMaterial({
    ...{ transparent: true, depthWrite: false, blending: AdditiveBlending },
    vertexColors: true,
  })
  glow.color.setRGB(0.62, 0.4, 0.1)
  const all = cars.map((car) => {
    const at = new Group()
    at.add(readyMesh(hose, material, "hose", SHADED), new Mesh(light, glow))
    at.position.set(car.cap.x / UNITS, 0, car.cap.y / UNITS)
    at.rotation.y = turnOf(car)
    at.visible = false
    group.add(at)
    return { id: car.id, at }
  })
  return {
    group,
    show(cars: Night["cars"], now: number) {
      glow.opacity = 0.8 + 0.2 * Math.sin(now * 0.2)
      for (const { id, at } of all) at.visible = cars?.[id] !== undefined
    },
    showEverything() {
      for (const { at } of all) at.visible = true
    },
    dispose() {
      for (const each of [hose, light, glow]) each.dispose()
    },
  }
}
