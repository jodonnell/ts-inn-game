import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Material,
} from "three"
import { NIGHT } from "@/src/outside/town/sim/numbers"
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
 * What a car with fuel in it is known by: its filler stands open, in a light as what was dropped
 * has. Whoever gets it out has a siphon: a hose from the filler to a hand pump, which goes up and
 * down on a small can.
 */

const UNITS = 3200
const [RED, DARK, RUBBER] = [0xd8402f, 0x2a2c33, 0xd9a441]
/** Where the can stands, for a car on the side of -x: beside whoever pumps, to be seen. */
const CAN = { x: 0.34, z: 0.62 }
/** Where the light is that shows it from afar. */
const LIT = { x: 0.33, z: 0.03 }
/** How far the handle of the pump goes up. */
const LIFTS = 0.13
/** A siphon that has stood still for so many steps is put away. */
const PUT_AWAY = 5

/** What all of them are at a filler whose car is on the side of -x. */
const shapesOf = () => ({
  filler: join([
    block({ x: -0.03, z: -0.09, width: 0.05, depth: 0.18 }, 0.42, 0.18, DARK),
    polished(
      block({ x: 0, z: 0.1, width: 0.17, depth: 0.03 }, 0.42, 0.18, BRASS),
    ),
  ]),
  hose: join([
    rod(
      [
        [0, 0.52, 0],
        [0.14, 0.58, 0.05],
        [0.24, 0.36, 0.2],
        [0.3, 0.27, 0.38],
        [CAN.x, 0.33, CAN.z],
      ],
      ...([0.028, RUBBER, 18] as const),
    ),
    // The pump, which stands in the mouth of the can
    post(CAN, 0.05, 0.05, 0.22, 0.24, BRASS),
    post(CAN, 0.062, 0.062, 0.24, 0.03, DARK),
  ]),
  handle: join([
    post(CAN, 0.014, 0.014, 0.4, 0.14, DARK),
    rod(
      [
        [CAN.x, 0.54, CAN.z - 0.11],
        [CAN.x, 0.54, CAN.z],
        [CAN.x, 0.54, CAN.z + 0.11],
      ],
      ...([0.022, DARK] as const),
    ),
  ]),
  can: join([
    block(
      { x: CAN.x - 0.1, z: CAN.z - 0.16, width: 0.2, depth: 0.32 },
      0.01,
      0.25,
      RED,
    ),
    rod(
      [
        [CAN.x, 0.25, CAN.z - 0.14],
        [CAN.x, 0.33, CAN.z - 0.13],
        [CAN.x, 0.33, CAN.z - 0.09],
      ],
      ...([0.018, DARK] as const),
    ),
  ]),
})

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
  const shapes = shapesOf()
  const light = join([
    paint(
      new RingGeometry(0.36, 0.46, 28)
        .rotateX(-Math.PI / 2)
        .translate(LIT.x, 0.05, LIT.z),
      0xffffff,
    ),
    // To be seen over a car that stands before it
    paint(
      new CylinderGeometry(0.05, 0.24, 1.9, 16, 1, true).translate(
        ...([LIT.x, 0.95, LIT.z] as const),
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
    const [at, siphon] = [new Group(), new Group()]
    const meshOf = (what: keyof typeof shapes) =>
      readyMesh(shapes[what], material, what, SHADED)
    const handle = meshOf("handle")
    siphon.add(meshOf("hose"), handle, meshOf("can"))
    at.add(meshOf("filler"), new Mesh(light, glow), siphon)
    at.position.set(car.cap.x / UNITS, 0, car.cap.y / UNITS)
    at.rotation.y = turnOf(car)
    at.visible = false
    group.add(at)
    return { id: car.id, at, siphon, handle }
  })
  /** How much had run out of each, and when that was last more than before. */
  const known = new Map<string, Readonly<{ ran: number; since: number }>>()
  const runsNow = (id: string, ran: number, now: number) => {
    const was = known.get(id)
    if (was?.ran === ran) return now - was.since < PUT_AWAY
    const isMore = was !== undefined && ran > was.ran
    known.set(id, { ran, since: isMore ? now : -Infinity })
    return isMore
  }
  return {
    group,
    show(cars: Night["cars"], now: number) {
      glow.opacity = 0.8 + 0.2 * Math.sin(now * 0.2)
      for (const { id, at, siphon, handle } of all) {
        const ran = cars?.[id]
        at.visible = ran !== undefined
        if (ran === undefined) continue
        siphon.visible = runsNow(id, ran, now)
        const share = (ran + (now % 1)) / NIGHT.siphon.stroke
        handle.position.y = LIFTS * (0.5 - 0.5 * Math.cos(share * 2 * Math.PI))
      }
    },
    showEverything() {
      for (const { at, siphon } of all) at.visible = siphon.visible = true
    },
    dispose() {
      for (const each of [...Object.values(shapes), light, glow]) each.dispose()
    },
  }
}
