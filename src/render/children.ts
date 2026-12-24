import {
  Group,
  Mesh,
  MeshPhongMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from "three"
import { childrenAt } from "@/src/sim/children"
import type { Config } from "@/src/sim/config"
import { childrenLeftAt, leavingOf } from "@/src/sim/morningAfter"
import type { GameState } from "@/src/sim/state"
import { findRoom, type World } from "@/src/sim/world"
import {
  ARM,
  bodice,
  cuff,
  hand,
  limbs,
  lump,
  onCut,
  piece,
  shade,
  shoes,
  sleeve,
  trouserLegs,
  withBody,
  withCoat,
  withHead,
  type Cut,
} from "./bodies"
import { lerp } from "./easing"
import { createFigure, type Figure } from "./figures"
import { brows, makeHead, wisps, type Head } from "./heads"
import { blowsAt, breathAt, restAt, WHISTLES, type Rest } from "./morningScore"
import { cover, join, rod, spindle, type Corner3 } from "./shapes"
import { lyingAt } from "./sleeping"
import { toSpace } from "./space"
import { SIDES, signOf, type Arm, type Side, type Stance } from "./stance"
import { strideOf, walkAt } from "./stride"
import type { ChildLeft } from "@/src/sim/morningPlan"

/*
 * The children who pour into the inn at the end of the first day, and sleep all over it
 * the morning after, as they are drawn. There are a few of each look, which share its
 * shape. Where they run is in src/sim/children.ts, and where they sleep in
 * src/sim/morningAfter.ts.
 */

/** They are so much smaller than a grown-up, but for their heads. */
const SIZE = 0.62
const HEAD_SIZE = 1.22

/** Round in the middle. */
const TUMMY: Cut = [
  [0, 0.3],
  [0.12, 0.3],
  [0.142, 0.33],
  [0.146, 0.42],
  [0.134, 0.52],
  [0.118, 0.62],
  [0.098, 0.69],
  [0.066, 0.735],
  [0.036, 0.76],
  [0.032, 0.8],
]
/** To the knees, and wide at its hem. */
const FLARED: Cut = [
  [0, 0.225],
  [0.2, 0.215],
  [0.215, 0.23],
  [0.176, 0.36],
  [0.14, 0.5],
  [0.118, 0.62],
  [0.09, 0.7],
  [0.06, 0.74],
  [0.036, 0.77],
  [0.032, 0.8],
]

type Look = Readonly<{
  skin: number
  hair: number
  /** What is on their head. */
  top: (head: Head, hair: number) => BufferGeometry[]
  wears: "jumper" | "raincoat" | "dress"
  cloth: number
  trousers: number
  shoes: number
  /** The colour of the one on their back. */
  backpack?: number
}>

/** Hair all over the back and the top, down to the ears. */
const mop = ({ on }: Head, hair: number) => {
  const [, top] = on([0, 1, 0])
  const [, , back] = on([0, 0, -1])
  return [
    lump([0, top - 0.185, back + 0.275], [0.372, 0.225, 0.315], hair, {
      ...{ sides: 16, rings: 10 },
    }),
  ]
}
/** Cut straight over the brow. */
const fringe = ({ on }: Head, hair: number) =>
  [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((x, i) =>
    rod(
      [
        on([0.6 * x, 1, -0.1], 0.004),
        on([0.9 * x, 0.95, 0.35], 0.014),
        on([x, 0.72, 0.62], 0.008),
      ],
      ...([0.046, i % 2 ? shade(hair, 1.1) : hair, 7] as const),
    ),
  )
const pigtails = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...fringe(head, hair),
  ...SIDES.flatMap((side) => {
    const sign = signOf(side)
    const [x, y, z] = head.on([sign, 0.35, -0.25], 0.05)
    return [
      lump([x, y, z], [0.045, 0.045, 0.045], 0xe0483e),
      lump([x + sign * 0.06, y - 0.08, z], [0.072, 0.125, 0.072], hair, {
        ...{ tilt: sign * 0.45, sides: 10, rings: 8 },
      }),
    ]
  }),
]
const curls = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...[-0.8, -0.45, -0.1, 0.25, 0.6, 0.85].map((x, i) =>
    lump(
      head.on([x, 1 - 0.4 * Math.abs(x), 0.32], 0.01),
      [0.084, 0.074, 0.08],
      i % 2 ? shade(hair, 1.14) : hair,
    ),
  ),
]
const spikes = (head: Head, hair: number) => [
  ...mop(head, hair),
  ...wisps(
    head,
    [
      [[-0.55, 0.85, 0.3], -0.08, 0.13],
      [[-0.3, 1, 0.3], -0.05, 0.16],
      [[0, 1, 0.35], 0.02, 0.17],
      [[0.3, 1, 0.3], 0.06, 0.16],
      [[0.55, 0.85, 0.3], 0.09, 0.13],
    ],
    hair,
  ),
]
/** A knitted hat with a bobble. */
const bobbleHat =
  (wool: number) =>
  (head: Head, hair: number): BufferGeometry[] => {
    const [x, y, z] = head.on([0, 1, -0.1])
    return [
      ...fringe(head, hair),
      spindle(
        { x: 0, z: 0 },
        [
          [0.3, -0.16],
          [0.352, -0.15],
          [0.35, -0.07],
          [0.318, -0.06],
          [0.26, 0.03],
          [0.15, 0.088],
          [0, 0.1],
        ],
        ...([wool, 20] as const),
      ).translate(x, y - 0.03, z),
      lump([x, y + 0.105, z], [0.075, 0.07, 0.075], 0xf6efe0),
    ]
  }
/** The hood of a raincoat, up, with its peak over the brow. */
const hood =
  (coat: number) =>
  ({ on }: Head, hair: number): BufferGeometry[] => {
    const [, top] = on([0, 1, 0])
    const [, , back] = on([0, 0, -1])
    const rim: readonly Corner3[] = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(
      (x) => on([x, 0.95 - 0.75 * x * x, 0.42 - 0.12 * Math.abs(x)], 0.03),
    )
    return [
      ...[-0.3, 0, 0.3].map((x) =>
        rod(
          [on([x, 1, 0.3], 0.004), on([1.2 * x, 0.68, 0.64], 0.006)],
          ...([0.045, hair, 6] as const),
        ),
      ),
      cover(
        lump([0, top - 0.24, back + 0.26], [0.412, 0.31, 0.335], coat, {
          ...{ sides: 18, rings: 12 },
        }),
        ...(["plain", 0.6] as const),
      ),
      cover(rod(rim, 0.034, shade(coat, 0.85), 10), "plain", 0.6),
    ]
  }

const LOOKS: readonly Look[] = [
  {
    ...{ skin: 0xf2bd98, hair: 0x7a4a2c, top: hood(0xf2c230) },
    ...{ wears: "raincoat", cloth: 0xf2c230, trousers: 0x3f5f8a },
    shoes: 0xd8463a,
  },
  {
    ...{ skin: 0x8d5a3c, hair: 0x2b1d1a, top: pigtails, wears: "dress" },
    ...{ cloth: 0xe2574c, trousers: 0xf3e6cf, shoes: 0x3f7fb0 },
    backpack: 0x4fae9a,
  },
  {
    ...{ skin: 0xf4c9a8, hair: 0xc8622c, top: curls, wears: "jumper" },
    ...{ cloth: 0x4c9a5b, trousers: 0x4a5d86, shoes: 0xf0ead8 },
  },
  {
    ...{ skin: 0xc98a5e, hair: 0x33231f, top: spikes, wears: "jumper" },
    ...{ cloth: 0xf08a35, trousers: 0x5a4a78, shoes: 0x4fae9a },
    backpack: 0x3f6fc0,
  },
  {
    ...{ skin: 0xf0b9a0, hair: 0xe4bc5c, top: bobbleHat(0x8a5bb0) },
    ...{ wears: "jumper", cloth: 0x59b3c9, trousers: 0x7a4a3a },
    shoes: 0xe2574c,
  },
  {
    ...{ skin: 0x6b4430, hair: 0x231917, top: hood(0x3f8fd0) },
    ...{ wears: "raincoat", cloth: 0x3f8fd0, trousers: 0x3a3a48 },
    shoes: 0xf2c230,
  },
  {
    ...{ skin: 0xe0a87c, hair: 0x40281f, wears: "dress", cloth: 0xa56cc4 },
    top: (head, hair) => [...mop(head, hair), ...fringe(head, hair)],
    ...{ trousers: 0x5fae6a, shoes: 0xe58ab0 },
  },
]

const backpackOf = (color: number) => {
  const strap = shade(color, 0.7)
  return [
    lump([0, 0.55, -0.17], [0.125, 0.155, 0.085], color, {
      ...{ sides: 12, rings: 9 },
    }),
    lump([0, 0.49, -0.235], [0.078, 0.07, 0.04], shade(color, 1.25), {
      ...{ sides: 10, rings: 7 },
    }),
    ...SIDES.map((side) => {
      const round = signOf(side) * 0.55
      return rod(
        [
          onCut(TUMMY, round * 3.2, 0.7, 0.012),
          onCut(TUMMY, round * 1.1, 0.68, 0.014),
          onCut(TUMMY, round, 0.56, 0.012),
          onCut(TUMMY, round * 2.4, 0.42, 0.012),
        ],
        ...([0.016, strap, 10] as const),
      )
    }),
  ]
}

const makeChild = (look: Look) => {
  const { skin, hair, cloth, wears, trousers, backpack } = look
  const head = makeHead({
    ...{ skin, size: [0.365, 0.325, 0.325], pear: 0.1 },
    lumps: [
      // Cheeks
      [1, -0.45, 0.5, 0.06, 0.05],
      [-1, -0.45, 0.5, 0.06, 0.05],
      [0, 0.2, -1, 0.05, 0.1],
    ],
    ...{ eye: 0.168, pupil: 0.27 },
    mouth: { wide: 0.165, open: 0.17, hang: 0.02 },
    // A gap, as they lose them
    teeth: [[-0.045, 0.056, 0.05, 0.03]],
  })
  const isCoat = wears === "raincoat"
  const cut = wears === "jumper" ? TUMMY : FLARED
  const gloss = isCoat ? 0.7 : 0
  const put = wears === "jumper" ? withBody : withCoat
  return join([
    ...put([
      cover(bodice(cut, cloth), "plain", gloss),
      piece(
        cut,
        [18, 1],
        (u, v) => [
          (2 * u - 1) * Math.PI,
          wears === "jumper" ? lerp(0.46, 0.54, v) : lerp(0.23, 0.265, v),
        ],
        ...([0.005, shade(cloth, isCoat ? 0.8 : 1.35)] as const),
      ),
    ]),
    ...withBody(backpack === undefined ? [] : backpackOf(backpack)),
    ...limbs(ARM, (x, sign) => [
      sleeve(x, 0.05, cloth),
      cuff(x, 0.053, shade(cloth, 0.8)),
      ...hand(x, sign, skin),
    ]),
    ...trouserLegs(trousers, 0.05),
    ...shoes(look.shoes, isCoat ? 0.9 : 0.3, 1.12),
    ...withHead([
      ...head.shapes,
      ...brows(
        head,
        [
          [
            [0.08, 0.232],
            [0.14, 0.25],
            [0.2, 0.232],
          ],
        ],
        ...([0.011, shade(hair, 0.8)] as const),
      ),
      ...look.top(head, hair),
    ]),
  ])
}

/** Someone small who runs with their arms up, and waves them about. */
const runningAt = (ran: number, pace: number, which: number): Stance => {
  const steps = ran / (SIZE * strideOf(pace / SIZE))
  const stance = walkAt(steps, pace / SIZE)
  const armAt = (side: Side): Arm => {
    const waves = Math.sin(2 * Math.PI * steps + which + signOf(side))
    return {
      forward: 2.55 + 0.35 * waves,
      // Clear of their head
      out: 1.05 + 0.22 * waves,
      ...{ reach: 1, elbow: 0.3 },
    }
  }
  const { lean, twist, roll, rise } = stance.body
  return {
    ...stance,
    arms: { left: armAt("left"), right: armAt("right") },
    body: { lean: 0.7 * lean, twist, roll: 1.5 * roll, rise },
    head: { ...stance.head, tilt: 0.12 * Math.sin(Math.PI * steps + which) },
    face: { eyes: 1, brows: 1, worry: 0, smile: 1, open: 1 },
  }
}

/** Someone small who has only just got up, and trots off after the others. */
const trottingAt = (ran: number, pace: number): Stance => {
  const steps = ran / (SIZE * strideOf(pace / SIZE))
  const stance = walkAt(steps, pace / SIZE)
  return { ...stance, face: { ...stance.face, eyes: 0.55, open: 0.2 } }
}

/** How far to the right of the picture a place is, which is seen from a corner. */
const alongOf = ({ x, y }: ChildLeft["place"]) => x - y

/** The one of them who whistles in their sleep is the star of the lobby. */
const isWhistler = ({ on }: Pick<ChildLeft, "on">) => on === "desk"

/** What comes out of a nose with each whistle: how big, where, and how it bursts. */
const BUBBLE = {
  ...{ most: 0.2, alone: 0.36, color: 0xd9ffc4 },
  /** From the middle of the neck. */
  nose: { x: 0.03, y: 0.24, z: 0.32 },
  bursts: 0.94,
}
/** How big it is once so much of a breath is out. */
const bubbleAt = (blows: number, isAlone: boolean) =>
  blows === 0 || blows > BUBBLE.bursts
    ? 0
    : (isAlone ? BUBBLE.alone : BUBBLE.most) *
      Math.sin((Math.PI / 2) * Math.min(1, blows / 0.7)) *
      (1 + 0.04 * Math.sin(40 * blows))

export type Children = Readonly<{
  group: Group
  /**
   * Makes them, if they aren't yet: before play, as it would be felt. A test that
   * shows none goes without.
   */
  prepare: () => void
  /**
   * Shows those who are in these rooms `alpha` steps after a state. Who sleeps breathes,
   * but not with reduced motion.
   */
  show: (
    state: GameState,
    alpha: number,
    maps: readonly string[],
    isCalm: boolean,
  ) => void
  dispose: () => void
}>

export const createChildrenView = (
  world: World,
  /** What one of them is drawn with. */
  makeMaterial: () => Material,
  config: Config,
): Children => {
  const group = new Group()
  let shapes: readonly BufferGeometry[] = []
  let figures: readonly Figure[] = []
  const bubble = new Mesh(
    new SphereGeometry(1, 20, 14),
    new MeshPhongMaterial({
      ...{ color: BUBBLE.color, emissive: 0x7fae6a, shininess: 140 },
      ...{ specular: 0xffffff, transparent: true, opacity: 0.72 },
      depthWrite: false,
    }),
  )
  bubble.name = "snot bubble"
  bubble.frustumCulled = false
  const prepare = () => {
    if (figures.length > 0) return
    shapes = LOOKS.map(makeChild)
    figures = Array.from({ length: config.children.count }, (_, i) => {
      const shape = shapes[i % shapes.length]
      const figure = createFigure(shape, makeMaterial(), HEAD_SIZE)
      const { mesh } = figure
      mesh.name = `child ${i + 1}`
      // No two of a look are as tall.
      mesh.scale.setScalar(SIZE * (1 + 0.07 * ((i * 5) % 4) - 0.1))
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      // So that they are tipped over the way they are headed
      mesh.rotation.order = "YXZ"
      group.add(mesh)
      return figure
    })
    group.add(bubble)
  }
  /** One who sleeps, gets up or leaves. */
  const showLeft = (
    { mesh, hold, head }: Figure,
    child: ChildLeft,
    /** How many children in their room come before them. */
    rank: number,
    /** Which of how many they are there, across the picture. */
    [nth, count]: readonly [nth: number, count: number],
    { snored, isAlone, stirs, twitches, bounce }: Rest,
    isCalm: boolean,
  ) => {
    const { heading, up, ran, pace, which } = child
    const whistles = isWhistler(child)
    const since = snored[whistles ? WHISTLES : which % WHISTLES]
    const lying = lyingAt(child, {
      breath: isCalm ? 0 : breathAt(since),
      // Who whistles sleeps through it all.
      stirs: whistles ? [0, 0] : stirs(rank),
      twitch: isCalm ? 0 : twitches(nth, count),
      bounce: isCalm ? 0 : bounce,
    })
    const { stance, lift, ahead, tip, swells, winks } = lying
    if (whistles) {
      const blown = up > 0 || isCalm ? 0 : bubbleAt(blowsAt(since), isAlone)
      const { x, y, z } = BUBBLE.nose
      head.add(bubble)
      bubble.visible = blown > 0
      bubble.scale.setScalar(Math.max(blown, 0.001))
      bubble.position.set(x, y, z + blown)
    }
    const { x, z } = toSpace(child.place, 0, config)
    const size = mesh.scale.x
    mesh.position.set(
      x + size * ahead * Math.sin(heading),
      size * lift,
      z + size * ahead * Math.cos(heading),
    )
    // Who lies on their front has their feet where they are headed too.
    mesh.rotation.set(tip, tip > 0 ? heading + Math.PI * (1 - up) : heading, 0)
    hold(up === 1 && pace > 0 ? trottingAt(ran, pace) : stance, {
      swells,
      winks,
    })
  }
  return {
    ...{ group, prepare },
    show(state, alpha, maps, isCalm) {
      const left = childrenLeftAt(world, state, alpha, config)
      const there =
        left.length > 0 ? left : childrenAt(world, state, alpha, config)
      group.visible = there.length > 0
      if (!group.visible) return
      prepare()
      bubble.visible = false
      const past = alpha / config.stepsPerSecond
      const leaving = leavingOf(world, state, config)
      const rest = restAt(
        leaving && { since: leaving.since + past, left: leaving.left - past },
        state.step / config.stepsPerSecond + past,
      )
      /** How many are awake to it in each room so far. */
      const listening = new Map<string, number>()
      /** Who is in each room, from the left of the picture to its right. */
      const across = new Map<string | undefined, ChildLeft[]>()
      for (const each of left.toSorted(
        (one, other) => alongOf(one.place) - alongOf(other.place),
      )) {
        const room = findRoom(world, each.place)
        across.set(room, [...(across.get(room) ?? []), each])
      }
      figures.forEach((figure, i) => {
        const { mesh, hold } = figure
        const asleep = left.find(({ which }) => which === i)
        const child = left.length > 0 ? asleep : there[i]
        const room = child && findRoom(world, child.place)
        mesh.visible = room !== undefined && maps.includes(room)
        if (!child || room === undefined || !mesh.visible) return
        if (asleep) {
          const rank = listening.get(room) ?? 0
          if (!isWhistler(asleep)) listening.set(room, rank + 1)
          const all = across.get(room)!
          const turn = [all.indexOf(asleep), all.length] as const
          return showLeft(figure, asleep, rank, turn, rest, isCalm)
        }
        const { x, z } = toSpace(child.place, 0, config)
        mesh.position.set(x, 0, z)
        mesh.rotation.set(0, child.heading, 0)
        hold(runningAt(child.ran, child.pace, i))
      })
    },
    dispose() {
      const { geometry, material } = bubble
      for (const each of [...shapes, ...figures, geometry, material])
        each.dispose()
    },
  }
}
