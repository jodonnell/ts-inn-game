import {
  AdditiveBlending,
  RingGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
} from "three"
import type { WholeState } from "@/src/game/sim/state"
import { asleepAt } from "@/src/render/guestBed"
import type { MoreGlow, MoreView, Stage } from "@/src/render/stage"
import { readyMesh } from "@/src/shared/render/readyMesh"
import {
  ball,
  block,
  bothSides,
  BRASS,
  facingCamera,
  glazed,
  IRON,
  join,
  mixed,
  polished,
  post,
  rod,
  spindle,
  surface,
  varnished,
  WALNUT,
  type Corner3,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { BODY, HEAD } from "@/src/shared/render/stance"
import { isPowerOut } from "@/src/sim/power"
import { roomAt } from "@/src/sim/world"
import { HOME_LOOK } from "./home"

/*
 * What there is of a guest with a fever, besides themselves: a wet cloth on their forehead, a
 * bowl for it and an oil lamp, turned low, in place of the lamps of the room. And the light of the
 * car that comes for them if nobody has brought them medicine: that itself is out there, see home.ts.
 */

const [CLOTH, STRIPE, BOWL, WATER] = [0xe6ece6, 0x7fa3b8, 0xf0ead8, 0x7fb0c0]
const FLAME = { color: 0xff9d45, strength: 4, reach: 5 }

/**
 * Folded once, and laid over a forehead and the lids below that. The middle of the head is where
 * nothing is, and it has nodded, so that its brow is what is on top.
 */
const cloth = () => {
  const lay = (u: number, v: number): Corner3 => {
    // From one temple to the other, and from the lids to the crown, which is to the north
    const across = (u - 0.5) * (1.9 - 0.3 * v)
    const up = -0.42 + 1.12 * v + 0.05 * Math.sin(5 * u)
    const out =
      HEAD.radius + 0.07 + 0.12 * (1 - v ** 2) + 0.012 * Math.sin(u * 14)
    return [
      out * Math.sin(across) * Math.cos(0.4 * up),
      out * Math.cos(up) * Math.cos(across),
      -out * Math.sin(up),
    ]
  }
  return bothSides(
    surface(18, 8, lay, (_, v) =>
      v > 0.12 && v < 0.26 ? STRIPE : mixed(CLOTH, 0xffffff, 0.3 * v),
    ),
  )
}

/** Of enamel, with the other cloth over its rim. */
const bowl = (x: number, z: number, y: number) => [
  glazed(
    spindle(
      { x, z },
      [
        [0.09, y],
        [0.17, y + 0.09],
        [0.185, y + 0.1],
        [0.16, y + 0.09],
        [0.1, y + 0.03],
      ],
      ...([BOWL, 18] as const),
    ),
  ),
  glazed(post({ x, z }, 0.14, 0.14, y + 0.055, 0.01, WATER)),
  block(
    { x: x + 0.06, z: z + 0.08, width: 0.13, depth: 0.12 },
    ...([y + 0.07, 0.035, CLOTH, 0.012] as const),
  ),
]
/** A foot full of oil, with a wheel for the wick, under a chimney of glass */
const lampFoot = () =>
  join([
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.085, 0],
          [0.03, 0.035],
          [0.03, 0.05],
          [0.085, 0.09],
          [0.08, 0.13],
          [0.035, 0.155],
          [0.04, 0.17],
          [0, 0.17],
        ],
        ...([BRASS, 16] as const),
      ),
    ),
    polished(ball({ x: 0.055, z: 0.03 }, 0.16, 0.016, IRON)),
  ])
const chimney = () =>
  spindle(
    { x: 0, z: 0 },
    [
      [0.034, 0.17],
      [0.052, 0.22],
      [0.03, 0.29],
      [0.027, 0.33],
    ],
    ...([0xffffff, 14] as const),
  )
/** What the flame lights of the air: brightest in its middle, and nothing at its edge */
const halo = () => {
  const shape = new RingGeometry(0, 1, 28, 8)
  const places = shape.getAttribute("position")
  const colors = Array.from({ length: places.count }, (_, i) => {
    const level =
      (1 - Math.min(1, Math.hypot(places.getX(i), places.getY(i)))) ** 2.4
    return [level, level, level]
  })
  shape.setAttribute("color", new Float32BufferAttribute(colors.flat(), 3))
  return facingCamera(shape.rotateX(-0.75))
}

const HEADLIGHTS = 0xffe2a4
/** How far they fall into the room, and how much they widen on the way, in tiles. */
const FALLS = { far: 4.6, widens: 0.7, aside: -1.3 }
/** So far the light goes aside as the car drives off, in tiles. */
const SWEEPS = 5

/** What the headlights of a car light of the floor, through the front door and the windows beside it */
const headlights = ({ world, config }: Stage) => {
  const { rooms } = world
  const room = roomAt(world, world.desk)
  const door = rooms[room].frontDoor
  if (!door) return null
  const wall = toSpace({ x: door.x, y: door.y + door.height }, 0, config)
  const unit = config.unitsPerTile
  const openings = [
    { middle: (door.x + door.width / 2) / unit, wide: 1.1 },
    ...rooms[room].windows
      .filter(({ facing }) => facing === "south")
      .map(({ x, width }) => ({ middle: x / unit, wide: width / unit })),
  ].filter(({ middle }) => Math.abs(middle - wall.x) < 5)
  const beams = openings.map(({ middle, wide }) =>
    surface(
      ...([10, 14] as const),
      (u, v) => {
        const far = 1 - v
        const half = wide / 2 + FALLS.widens * far
        return [
          middle + (2 * u - 1) * half + FALLS.aside * far,
          0.035,
          wall.z + FALLS.far * far,
        ]
      },
      (u, v) => {
        const part = Math.round(255 * Math.sin(Math.PI * u) * v ** 1.5)
        return (part << 16) | (part << 8) | part
      },
    ),
  )
  return { room, shape: join(beams) }
}

/** What both stand on, brought there for it: beside the bed, by their shoulder. */
const STOOL = { high: 0.46, aside: 1.36, down: 0.62 }
const stool = () =>
  varnished(
    join([
      post({ x: 0, z: 0 }, 0.3, 0.31, STOOL.high - 0.05, 0.05, WALNUT.front),
      ...[-1, 1].flatMap((x) =>
        [-1, 1].map((z) =>
          rod(
            [
              [x * 0.23, 0, z * 0.23],
              [x * 0.15, STOOL.high - 0.04, z * 0.15],
            ],
            ...([0.026, WALNUT.body] as const),
          ),
        ),
      ),
    ]),
  )

const flickerAt = (seconds: number) =>
  0.9 + 0.06 * Math.sin(seconds * 6.1) + 0.04 * Math.sin(seconds * 10.7)

export const createFeverView = (stage: Stage): MoreView => {
  const { world, config, meshOf } = stage
  const group = new Group()
  const glowing = (color: number, much: number) =>
    new MeshBasicMaterial({ color: new Color(color).multiplyScalar(much) })
  const shining = (color: number, much: number) =>
    new MeshBasicMaterial({
      ...{ vertexColors: true, blending: AdditiveBlending },
      ...{ transparent: true, depthWrite: false, toneMapped: false },
      color: new Color(color).multiplyScalar(much),
    })
  const wet = meshOf(cloth(), "wet cloth")
  const aura = readyMesh(
    halo(),
    shining(FLAME.color, 0.5),
    "air by the lamp of who is ill",
  )
  aura.position.y = 0.24
  // It is the air before all that is there, rather than something that stands in it.
  aura.material.depthTest = false
  const lamp = new Group().add(
    meshOf(lampFoot(), "lamp of who is ill"),
    readyMesh(chimney(), glowing(FLAME.color, 2), "its chimney"),
    aura,
  )
  const water = meshOf(join(bowl(0, 0, 0)), "bowl of water")
  lamp.position.set(-0.1, STOOL.high, -0.1)
  water.position.set(0.12, STOOL.high, 0.08)
  const beside = new Group().add(
    meshOf(stool(), "stool by the bed"),
    ...[lamp, water],
  )

  const found = headlights(stage)
  const light = shining(HEADLIGHTS, 1)
  const falls = found && readyMesh(found.shape, light, "headlights")
  group.add(wet, beside)
  if (falls) group.add(falls)

  /** Who lies ill now, with their room, if that is in view. */
  const illIn = ({ guests }: WholeState, shown: readonly string[]) =>
    guests.find(
      ({ ill, room, place }) =>
        ill &&
        room !== null &&
        shown.includes(room) &&
        roomAt(stage.world, place) === room,
    )
  let glows: readonly MoreGlow[] = []
  return {
    mesh: group,
    show(state: WholeState, shown, { frame, seconds, isCalm }) {
      const ill = illIn(state, shown)
      wet.visible = beside.visible = ill !== undefined
      glows = []
      if (ill) {
        const moment = { seconds, isCalm }
        const { hip, stance } = asleepAt(ill.place, moment, config).lying
        const [far, { lean }] = [HEAD.y - BODY.hip.y, stance.body]
        const head = {
          x: hip.x,
          y: hip.y + far * Math.sin(lean),
          z: hip.z - far * Math.cos(lean),
        }
        wet.position.set(head.x, head.y, head.z)
        const at = { x: head.x - STOOL.aside, z: head.z + STOOL.down }
        beside.position.set(at.x, 0, at.z)
        const level = isCalm ? 0.95 : flickerAt(seconds)
        aura.scale.setScalar(1.9 * level)
        glows = [
          {
            ...{ ...FLAME, map: ill.room! },
            at: { x: at.x, y: STOOL.high + 0.5, z: at.z + 0.2 },
            strength: FLAME.strength * level,
          },
        ]
      }
      if (!falls) return
      const gone = HOME_LOOK.fetches(state, isCalm ? 0 : frame.alpha)
      falls.visible = gone !== null && shown.includes(found.room)
      if (gone === null) return
      falls.position.x = -SWEEPS * gone ** 2
      light.color.set(HEADLIGHTS).multiplyScalar(0.5 * (1 - gone))
    },
    dark: (state: WholeState, shown) => {
      const ill = isPowerOut(state) ? undefined : illIn(state, shown)
      return ill?.room ? [ill.room] : []
    },
    glows: () => glows,
  }
}
