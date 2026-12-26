import {
  Group,
  MeshPhongMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from "three"
import { childrenAt } from "@/src/sim/children"
import type { Config } from "@/src/sim/config"
import { childrenLeftAt, leavingOf } from "@/src/sim/morningAfter"
import type { GameState } from "@/src/sim/state"
import { findRoom } from "@/src/sim/world"
import { LOOKS, makeChild } from "./childShapes"
import { createFigure, type Figure } from "@/src/shared/render/figures"
import { blowsAt, breathAt, restAt, WHISTLES, type Rest } from "./morningScore"
import { makeReady, readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { lyingAt } from "./sleeping"
import { toSpace } from "@/src/shared/render/space"
import {
  signOf,
  type Arm,
  type Side,
  type Stance,
} from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"
import type { ChildLeft } from "@/src/sim/morningPlan"
import type { Here } from "./stage"

/*
 * The children who pour into the inn at the end of the first day, and sleep all over it
 * the morning after, as they are drawn. There are a few of each look, which share its
 * shape. Where they run is in src/sim/children.ts, and where they sleep in
 * src/sim/morningAfter.ts.
 */

/** They are so much smaller than a grown-up, but for their heads. */
const SIZE = 0.62
export const HEAD_SIZE = 1.22

/** Someone small who runs with their arms up, and waves them about. */
export const runningAt = (
  ran: number,
  pace: number,
  which: number,
  size = SIZE,
): Stance => {
  const steps = ran / (size * strideOf(pace / size))
  const stance = walkAt(steps, pace / size)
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
  here: Here,
  /** What one of them is drawn with. */
  makeMaterial: () => Material,
  config: Config,
): Children => {
  const group = new Group()
  let shapes: readonly BufferGeometry[] = []
  let figures: readonly Figure[] = []
  const bubble = readyMesh(
    new SphereGeometry(1, 20, 14),
    new MeshPhongMaterial({
      ...{ color: BUBBLE.color, emissive: 0x7fae6a, shininess: 140 },
      ...{ specular: 0xffffff, transparent: true, opacity: 0.72 },
      depthWrite: false,
    }),
    "snot bubble",
  )
  const prepare = () => {
    if (figures.length > 0) return
    shapes = LOOKS.map(makeChild)
    figures = Array.from({ length: config.children.count }, (_, i) => {
      const shape = shapes[i % shapes.length]
      const figure = createFigure(shape, makeMaterial(), HEAD_SIZE)
      const { mesh } = figure
      makeReady(mesh, `child ${i + 1}`, SHADED)
      // No two of a look are as tall.
      mesh.scale.setScalar(SIZE * (1 + 0.07 * ((i * 5) % 4) - 0.1))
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
      const left = childrenLeftAt(here.world, state, alpha, config)
      const there =
        left.length > 0 ? left : childrenAt(here.world, state, alpha, config)
      group.visible = there.length > 0
      if (!group.visible) return
      prepare()
      bubble.visible = false
      const past = alpha / config.stepsPerSecond
      const leaving = leavingOf(here.world, state, config)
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
        const room = findRoom(here.world, each.place)
        across.set(room, [...(across.get(room) ?? []), each])
      }
      figures.forEach((figure, i) => {
        const { mesh, hold } = figure
        const asleep = left.find(({ which }) => which === i)
        const child = left.length > 0 ? asleep : there[i]
        const room = child && findRoom(here.world, child.place)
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
