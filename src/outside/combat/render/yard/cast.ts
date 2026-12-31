import {
  Group,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  InstancedMesh,
  DynamicDrawUsage,
  BufferGeometry,
  type Mesh,
  type Material,
} from "three"
import {
  inHand,
  stepsOf,
  weaponOf,
  type Held,
} from "@/src/outside/combat/sim/raid/kit"
import type { Mind } from "@/src/outside/combat/sim/raid/state"
import type {
  Fighter,
  Foe,
  GuestKind,
} from "@/src/outside/combat/sim/yard/state"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { armShape } from "../raid/armShapes"
import { createClay, type ClayPace } from "../raid/clay"
import { glazedShape, heldByGlazed } from "../raid/glazed"
import { withHead } from "@/src/shared/render/bodies"
import { dressingGown } from "@/src/shared/render/clothes"
import { createFigure, type Figure } from "@/src/shared/render/figures"
import { makeHead } from "@/src/shared/render/heads"
import { twitchOf } from "./sleeping"
import type { Folk, Look, Looks } from "./looks"
import { makeFading } from "../raid/dither"
import { makeReady, readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { join } from "@/src/shared/render/shapes"
import { standing, type Arm, type Stance } from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"
import type { Surfaces } from "@/src/shared/render/surfaces"

/*
 * Everybody in the yard: the players, each with a pistol, and the guests who never checked
 * out, in their dressing gowns and with their luggage. The figures are there from the start
 * and lent to whoever comes, so that none is made in the middle of a fight.
 */

/** Some more than have ever been there at once. */
const MOST_FOES = 44

/** What each kind has on: a warm colour for those who run, and a sickly one for the others. */
const GOWNS: Readonly<
  Record<GuestKind, readonly (readonly [number, number])[]>
> = {
  runner: [
    [0x8d3630, 0xc9b28a],
    [0x7a4a2c, 0x9a8f7c],
    [0xa0522f, 0x7d94ae],
    [0x6e2f45, 0xc8bda2],
  ],
  spitter: [
    [0x3f7355, 0xb9c39a],
    [0x2f6b68, 0xa8a37e],
    [0x5d7a35, 0xc2bfa0],
    [0x4a6f74, 0x8f9c7b],
  ],
  // Behind all they have, in the brown of it
  hider: [
    [0x5b4636, 0xd0bd98],
    [0x4a4f3a, 0xbfae8e],
  ],
  // One sees from afar who calls: they are in pink.
  caller: [
    [0xc2437a, 0xf0d9a8],
    [0xb8405c, 0xe6d3b8],
  ],
  last: [[0x4b2d6e, 0xd8b04a]],
}

/** Which of all lodgers is the first of each kind. */
const FIRST = { runner: 0, spitter: 1, last: 0, hider: 8, caller: 9 }

const guestShape = (guests: Looks["guests"], kind: GuestKind, i: number) => {
  const { head: look, top } = guests[(i * 2 + FIRST[kind]) % guests.length]
  const [cloth, night] = GOWNS[kind][i]
  const head = makeHead(look)
  return join([
    ...dressingGown(cloth, night)(look.skin),
    ...withHead([...head.shapes, ...top(head)]),
  ])
}

const freedShape = ({ head: look, top, day }: Look) => {
  const head = makeHead(look)
  return join([...day(look.skin), ...withHead([...head.shapes, ...top(head)])])
}

/** So long a stab is seen, in steps, and at what share of that it is out furthest. */
const STAB = { lasts: 6, out: 0.3 }
/** How far they go with it, in tiles. */
const LUNGE = 0.28
/** How far out a knife is, from 0 to 1: it goes out at once, and comes back slowly. */
const stabAt = (share: number) =>
  share < STAB.out
    ? Math.sin(((share / STAB.out) * Math.PI) / 2)
    : (1 + Math.cos(((share - STAB.out) / (1 - STAB.out)) * Math.PI)) / 2

const HANGS: Arm = { forward: 0.15, out: 0.35, reach: 0.9, elbow: 0.5 }
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const turnOf = (way: number) => {
  const angle = (way / TURN) * 2 * Math.PI
  // Figures look south, and turn to their left.
  return Math.PI / 2 - angle
}
/** The short way round from one angle to another. */
const nearTurn = (from: number, to: number) => {
  const off = (to - from) % (2 * Math.PI)
  if (off > Math.PI) return off - 2 * Math.PI
  return off < -Math.PI ? off + 2 * Math.PI : off
}

/** So high somebody lies on a cot, and so far their feet are from their middle. */
const LIES = { up: 0.5, half: 0.7 }

type Actor = {
  figure: Figure
  material: MeshLambertMaterial
  /** Turns head over heels about its middle, for a roll. */
  tumble: Group
  id: string | null
  x: number
  z: number
  /** How many strides they have come. */
  strides: number
  turned: number
  /** For how long they are lit up, in seconds. */
  flash: number
  /** Sets how much of them is drawn. */
  fade?: (shown: number) => void
}

/** A guest of the inn out there, and which look they have. */
/** Who of those whom one can free. */
type Captive = Freed & Readonly<{ who: string }>
type Stray = Freed & Readonly<{ look: number }>

/** Somebody whom one can free: they wait, follow, or make themselves small. */
type Freed = Readonly<{
  way: number
  does: "waits" | "follows" | "ducks" | "flees" | "hides"
}>

export type Seen = Readonly<{ x: number; y: number; z: number }>

const NONE = new Matrix4().makeScale(0, 0, 0)

/** Their hips are so much higher than on their feet, with those before them. */
const ON_SEAT = 0.1
/** On a seat at a table: as if waiting to order, or with their head on it. */
const seated = (
  sits: NonNullable<Mind["sits"]>,
  { face }: Stance,
  now: number,
  sway: number,
  who: number,
): Partial<Stance> => {
  const leg = (ahead: number) => ({ ahead, up: 0, toes: 0 })
  const legs = { left: leg(0.27), right: leg(0.23) }
  const isAsleep = sits === "asleep"
  const breath = Math.sin(now * 0.09 + sway * 0.2) * 0.02
  const onTable: Arm = isAsleep
    ? { forward: 1.75, out: 0.12, reach: 0.8, elbow: 0.8 }
    : { forward: 1.15, out: 0.02, reach: 0.82, elbow: 0.5 }
  const jerk = isAsleep ? twitchOf(now, who) : 0
  const body = { twist: 0, roll: jerk * 0.3, rise: ON_SEAT }
  return {
    legs,
    arms: {
      left: onTable,
      right: { ...onTable, out: onTable.out + Math.abs(jerk) },
    },
    ...(isAsleep
      ? {
          body: { ...body, lean: 0.62 + breath },
          head: { turn: 0.35 + jerk, nod: 0.75 + breath, tilt: 0.3 },
          face: { ...face, eyes: 0, worry: 0, open: 0.2, smile: 0 },
        }
      : {
          body: { ...body, lean: 0.06 + breath },
          head: { turn: sway * 0.12, nod: 0.12, tilt: 0.1 + breath },
          face: { ...face, eyes: 0.7, worry: 0, open: 0.05, smile: 0.35 },
        }),
  }
}

/** On the ground, with their legs before them. */
const ON_GROUND = {
  legs: {
    left: { ahead: 0.34, up: 0, toes: 0.5 },
    right: { ahead: 0.28, up: 0, toes: 0.4 },
  },
  body: { lean: 0.12, twist: 0, roll: 0.05, rise: -0.24 },
}

/** On their feet, with their hands at something before them that has long been done. */
const busy = (
  { body, face }: Stance,
  now: number,
  sway: number,
): Partial<Stance> => {
  const stirs = now * 0.12
  return {
    arms: {
      left: { forward: 1.05, out: 0.05, reach: 0.8, elbow: 0.7 },
      right: {
        ...{ forward: 1.15 + 0.12 * Math.sin(stirs), reach: 0.85 },
        ...{ out: 0.05 + 0.18 * Math.cos(stirs), elbow: 0.6 },
      },
    },
    body: { ...body, lean: 0.12, roll: sway * 0.03 },
    head: { turn: sway * 0.08, nod: 0.32, tilt: 0.06 },
    face: { ...face, eyes: 0.6, worry: 0, open: 0.05, smile: 0.2 },
  }
}

/** How somebody holds themselves out there, by what they know of anybody: see raid/minds.ts. */
const atEase = (
  { mood, there, sits }: Mind,
  stance: Stance,
  now: number,
  sway: number,
  /** Any number of theirs, for no two to do the same at once */
  who: number,
): Partial<Stance> => {
  const both = (arm: Arm) => ({ left: arm, right: arm })
  const { body, face } = stance
  if (sits === "busy" && mood === "dozes") return busy(stance, now, sway)
  if (sits && mood === "dozes") return seated(sits, stance, now, sway, who)
  if (mood === "dozes") {
    // Asleep on their feet: the chin sinks, and comes up again with a start.
    const sinks = 0.5 + 0.5 * Math.sin(now * 0.11 + sway * 0.2)
    return {
      arms: both(HANGS),
      body: { ...body, lean: 0.14 + 0.1 * sinks, roll: sway * 0.05 },
      head: { turn: 0, nod: 0.35 + 0.3 * sinks, tilt: 0.16 },
      face: { ...face, eyes: 0.08, worry: 0, open: 0.25 * sinks, smile: -0.2 },
    }
  }
  if (mood === "wanders")
    return {
      arms: both(HANGS),
      body: { ...body, roll: body.roll * 0.7, lean: 0.08 },
      face: { ...face, eyes: 0.5, worry: 0.1, open: 0.15 },
    }
  if (mood === "listens")
    return {
      // A hand at the ear
      arms: {
        left: HANGS,
        right: { forward: 2.2, out: 0.35, reach: 0.62, elbow: 0.9 },
      },
      body: { ...body, lean: 0.02, roll: 0.06, rise: 0.02 },
      head: { turn: 0.25, nod: -0.12, tilt: 0.28 },
      face: { ...face, eyes: 1.2, worry: 0.2, brows: 1, open: 0.2, smile: 0 },
    }
  if (mood === "chases") return {}
  const isEager = mood === "seeks"
  // The hand over the eyes, and the head goes from one side to the other.
  const looks = there === undefined ? 0.25 : 0.7
  return {
    arms: {
      left: { forward: 2.35, out: -0.25, reach: 0.68, elbow: 0.8 },
      right: HANGS,
    },
    body: { ...body, lean: isEager ? 0.3 : 0.18, roll: body.roll * 0.5 },
    head: { turn: Math.sin(now * 0.22) * looks, nod: 0, tilt: 0 },
    face: {
      ...face,
      eyes: isEager ? 1.3 : 1.05,
      worry: isEager ? -0.8 : 0.2,
      open: 0.2,
    },
  }
}

/** What somebody pushes along before them: how far aside, up and ahead each is, and how big. */
const LOAD = [
  [0, 0, 0.5, 1.35],
  [-0.05, 0.62, 0.48, 1.1],
] as const

/** Both hands on their luggage, and the head down behind it. */
const behind = (stance: Stance, { does }: Foe): Partial<Stance> => {
  const isSpent = does === "rests"
  const pushes: Arm = { forward: 1.35, out: 0.12, reach: 0.72, elbow: 0.5 }
  return {
    arms: { left: pushes, right: pushes },
    body: { ...stance.body, lean: does === "runs" ? 0.45 : 0.22, twist: 0 },
    head: { turn: 0, nod: isSpent ? 0.4 : 0.05, tilt: 0 },
    face: { ...stance.face, eyes: isSpent ? 0.4 : 1.15, worry: 0.7, open: 0.2 },
  }
}

/** They call at the top of their voice, with both hands at their mouth. */
const calling = (base: Stance, now: number): Partial<Stance> => {
  const shakes = Math.sin(now * 4.2) * 0.06
  const cups: Arm = { forward: 2.05, out: -0.12, reach: 0.6, elbow: 0.9 }
  return {
    arms: { left: cups, right: cups },
    body: { lean: 0.2, twist: shakes, roll: shakes, rise: 0.05 },
    head: { turn: 0, nod: -0.3, tilt: shakes * 2 },
    face: { ...base.face, eyes: 1.4, brows: -0.6, worry: -1, open: 1.25 },
  }
}

export const createCast = (
  { makeMaterial, material }: Pick<Surfaces, "makeMaterial" | "material">,
  looks: Looks,
  players: readonly string[],
  /** They go out: guests fade as they get out of sight, and players find weapons. */
  isOut = false,
  /** Somebody may be with them whom they have freed. */
) => {
  const group = new Group()
  const managers = looks.managers()
  const shapes: Readonly<
    Record<GuestKind | "glazed", readonly BufferGeometry[]>
  > = {
    glazed: isOut ? [0, 1, 2].map(glazedShape) : [],
    runner: GOWNS.runner.map((_, i) => guestShape(looks.guests, "runner", i)),
    spitter: GOWNS.spitter.map((_, i) =>
      guestShape(looks.guests, "spitter", i),
    ),
    last: [guestShape(looks.guests, "last", 0)],
    hider: isOut
      ? GOWNS.hider.map((_, i) => guestShape(looks.guests, "hider", i))
      : [],
    caller: isOut
      ? GOWNS.caller.map((_, i) => guestShape(looks.guests, "caller", i))
      : [],
  }
  /** Each weapon as it is after so many steps, made once somebody has it in hand. */
  const arms = new Map<string, BufferGeometry>()
  const armOf = (kind: Held, steps = 0) => {
    const name = `${kind}${steps}`
    const shape = arms.get(name) ?? armShape(kind, steps)
    arms.set(name, shape)
    return shape
  }
  const held: readonly Held[] = isOut
    ? ["pistol", "shotgun", "nailer", "knife"]
    : ["pistol"]
  const suitcase = looks.luggage(
    ...(["suitcase", { x: 0, z: 0, width: 0.72, depth: 0.32 }] as const),
  )
  const holdall = looks.luggage(
    ...(["holdall", { x: 0, z: 0, width: 0.5, depth: 0.28 }] as const),
  )
  const bagsOf = (shape: BufferGeometry, by: Material, most: number) => {
    const mesh = makeReady(
      new InstancedMesh(shape, by, most),
      "luggage",
      SHADED,
    )
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    group.add(mesh)
    return mesh
  }
  const bags = {
    suitcase: bagsOf(suitcase, material, (isOut ? 3 : 1) * MOST_FOES + 6),
    holdall: bagsOf(holdall, material, MOST_FOES),
  }

  const makeActor = (shape: BufferGeometry, fades = false): Actor => {
    const own = makeMaterial() as MeshLambertMaterial
    const fade = fades ? makeFading(own) : undefined
    const figure = createFigure(shape, own)
    const tumble = new Group()
    makeReady(figure.mesh, "somebody", SHADED)
    tumble.add(figure.mesh)
    group.add(tumble)
    tumble.visible = false
    return {
      ...{ figure, material: own, tumble, id: null },
      ...{ x: 0, z: 0, strides: 0, turned: 0, flash: 0, fade },
    }
  }
  const own = new Map(
    players.map((id, i) => {
      const actor = makeActor(managers[i % managers.length])
      const inHands = (kind: Held) => {
        const gun = readyMesh(armOf(kind), material, kind, SHADED)
        gun.position.set(0, -0.2, 0.02)
        gun.rotation.x = Math.PI / 2
        actor.figure.forearms.right.add(gun)
        return gun
      }
      const guns = new Map<Held, Mesh>(
        held.map((kind) => [kind, inHands(kind)] as const),
      )
      return [id, { actor, kick: 0, guns }]
    }),
  )
  const freed = new Map(
    isOut
      ? Object.entries(looks.freed).map(([who, look]) => [
          who,
          makeActor(freedShape(look)),
        ])
      : [],
  )
  /** Built once one of them is out there, as they may be anybody. */
  const strays = new Map<number, Actor>()
  const foes = Array.from({ length: MOST_FOES }, () =>
    makeActor(shapes.runner[0], isOut),
  )

  const clay = isOut ? createClay(makeMaterial) : null
  if (clay) group.add(clay.group)

  const goTo = (actor: Actor, { x, z }: Seen, passed: number, back = false) => {
    const far = Math.hypot(x - actor.x, z - actor.z)
    const pace = passed > 0 && far < 2 ? far / passed : 0
    const share = pace > 0.05 ? far / strideOf(pace) : 0
    actor.strides += back ? -share : share
    actor.x = x
    actor.z = z
    return pace
  }
  const light = (actor: Actor, passed: number, red = false) => {
    actor.flash = Math.max(0, actor.flash - passed)
    const by = actor.flash > 0 ? 0.95 : 0
    actor.material.emissive.setRGB(
      by,
      red ? by * 0.25 : by,
      red ? by * 0.2 : by,
    )
  }

  /** The poses of a player, from what is so of them. */
  const showFighter = (
    id: string,
    fighter: Fighter,
    { x, y, z }: Seen,
    aim: number,
    now: number,
    passed: number,
    /** Nobody is to be fought where they are: their hands are empty. */
    isCalm = false,
  ) => {
    const one = own.get(id)
    if (!one) return
    const { actor } = one
    const { figure, tumble } = actor
    tumble.visible = !fighter.away
    const { rolls, down, loads, hurt } = fighter
    const arm = inHand(fighter)
    for (const [kind, gun] of one.guns) {
      gun.visible = kind === arm && !isCalm
      if (gun.visible) gun.geometry = armOf(arm, stepsOf(fighter))
    }
    const facing = turnOf(aim)
    const walks = turnOf(fighter.way)
    const isBack = Math.abs(nearTurn(facing, walks)) > 1.8
    const pace = goTo(actor, { x, y, z }, passed, isBack)
    one.kick = Math.max(0, one.kick - passed * 9)
    light(actor, passed, true)
    tumble.position.set(x, y, z)
    tumble.rotation.set(0, 0, 0)
    tumble.scale.setScalar(1)
    figure.mesh.position.set(0, 0, 0)
    // They blink for as long as nothing can hurt them.
    const isSpared =
      hurt !== undefined && !down && now - hurt < YARD.fighter.spared
    if (isSpared && Math.floor(now * 0.7) % 2 === 1) tumble.visible = false
    if (down) {
      const fell = clamp((now - down.since) / 6)
      const at = Math.sin(now * 0.25) * 0.5 + 0.5
      tumble.rotation.set(0, facing, 0, "YXZ")
      tumble.rotation.x = (-Math.PI / 2) * fell * fell
      tumble.position.y = y + 0.16 * fell
      const base = standing()
      figure.hold({
        ...base,
        arms: {
          left: { forward: 0.6 + at * 0.8, out: 0.9, reach: 0.95, elbow: 0.2 },
          right: { forward: 0.3, out: 1.2, reach: 0.95, elbow: 0.2 },
        },
        face: { ...base.face, eyes: 0.15, worry: 1, smile: -1, open: 0.6 },
      })
      return
    }
    if (rolls !== undefined) {
      const share = clamp((now - rolls + 1) / YARD.roll.steps.length)
      const eased = share * share * (3 - 2 * share) * 0.6 + share * 0.4
      // Round their middle, which is low while they are curled up
      const small = Math.sin(Math.PI * Math.min(1, share * 1.15))
      tumble.rotation.set(0, walks, 0, "YXZ")
      tumble.rotation.x = eased * 2 * Math.PI
      const middle = 0.62 - 0.14 * small
      figure.mesh.position.y = -middle
      tumble.position.y = y + middle + 0.24 * Math.sin(Math.PI * share)
      tumble.scale.setScalar(1 - 0.16 * small)
      const base = standing()
      const hug: Arm = { forward: 1.2, out: 0.1, reach: 0.6, elbow: 0.4 }
      figure.hold({
        ...base,
        arms: { left: hug, right: hug },
        legs: {
          left: { ahead: 0.16 * small, up: 0.2 * small, toes: 0.4 },
          right: { ahead: 0.12 * small, up: 0.17 * small, toes: 0.4 },
        },
        body: { lean: 1.1 * small, twist: 0, roll: 0, rise: -0.05 * small },
        head: { turn: 0, nod: 0.5 * small, tilt: 0 },
        face: { ...base.face, eyes: 0.2 },
      })
      actor.turned = walks
      return
    }
    actor.turned += nearTurn(actor.turned, facing) * (1 - 0.0000001 ** passed)
    const isKnife = arm === "knife"
    const stab =
      isKnife && fighter.swings !== undefined
        ? stabAt(clamp((now - fighter.swings) / STAB.lasts))
        : 0
    tumble.rotation.set(0, actor.turned, 0)
    // They go with it a little.
    tumble.position.x += Math.sin(actor.turned) * LUNGE * stab
    tumble.position.z += Math.cos(actor.turned) * LUNGE * stab
    const stance =
      pace > 0.3 ? walkAt(actor.strides, Math.min(pace, 5)) : standing()
    if (isCalm) return figure.hold(stance)
    const { kick } = one
    const aims: Arm = {
      ...{ forward: Math.PI / 2 + kick * 0.45, out: -0.12 },
      ...{ reach: 0.97 - kick * 0.28, elbow: 0.1 },
    }
    const steadies: Arm = {
      ...{ forward: Math.PI / 2 - 0.05 + kick * 0.4, out: -0.42 },
      ...{ reach: 0.94 - kick * 0.2, elbow: 0.3 },
    }
    // The knife is held back, ready, with the other hand before the chest.
    const stabs: Arm = {
      ...{ forward: 1 + 0.57 * stab, out: 0.2 - 0.34 * stab },
      ...{ reach: 0.72 + 0.3 * stab, elbow: 0.6 - 0.6 * stab },
    }
    const guards: Arm = {
      ...{ forward: 1.2 - 0.9 * stab, out: -0.1 + 0.5 * stab },
      ...{ reach: 0.66 + 0.2 * stab, elbow: 0.7 },
    }
    const loading =
      loads === undefined ? 0 : clamp((now - loads) / weaponOf(fighter).reload)
    const isLoading = loads !== undefined
    const shakes = Math.sin(loading * 25) * 0.12
    const loadsArm: Arm = { forward: 1.05, out: -0.2, reach: 0.72, elbow: 0.5 }
    if (fighter.binds !== undefined) {
      // Round and round the arm
      const winds = now * 0.9
      const wound: Arm = { forward: 1.35, out: -0.25, reach: 0.85, elbow: 0.4 }
      figure.hold({
        ...stance,
        arms: {
          left: wound,
          right: {
            forward: 1.35 + Math.sin(winds) * 0.22,
            out: -0.45 + Math.cos(winds) * 0.12,
            ...{ reach: 0.72, elbow: 0.7 },
          },
        },
        body: { ...stance.body, twist: 0, lean: 0.25 },
        head: { turn: 0.2, nod: 0.4, tilt: 0.1 },
        face: { ...stance.face, eyes: 0.7, worry: 0.9, smile: -0.4 },
      })
      return
    }
    figure.hold({
      ...stance,
      arms: isLoading
        ? {
            right: loadsArm,
            left: { ...loadsArm, forward: 0.95 + shakes, out: -0.35 },
          }
        : isKnife
          ? { right: stabs, left: guards }
          : { right: aims, left: steadies },
      body: {
        ...stance.body,
        twist: 0.4 * stab,
        lean:
          stance.body.lean * (isBack ? -0.5 : 0.6) - kick * 0.1 + 0.3 * stab,
      },
      head: { turn: 0, nod: isLoading ? 0.35 : 0, tilt: 0 },
      face: {
        ...stance.face,
        ...{ worry: isLoading ? 0.6 : -0.7, eyes: isLoading ? 0.8 : 0.9 },
        open: Math.max(kick, stab) * 0.4,
      },
    })
  }

  /** Somebody who goes with one, as they wait, walk, or make themselves small. */
  const holdFreed = (
    actor: Actor,
    freed: Freed,
    at: Seen,
    now: number,
    passed: number,
    /** They sit on the ground as they wait. */
    sits = false,
  ) => {
    const { figure, tumble } = actor
    tumble.visible = true
    const pace = goTo(actor, at, passed)
    actor.turned +=
      nearTurn(actor.turned, turnOf(freed.way)) * (1 - Math.exp(-9 * passed))
    const base =
      pace > 0.15 ? walkAt(actor.strides, Math.min(pace, 5)) : standing()
    const shakes = Math.sin(now * 1.7) * 0.03
    const isSmall = freed.does === "ducks" || freed.does === "hides"
    const isAfraid = isSmall || freed.does === "flees"
    const over: Arm = { forward: 2.5, out: -0.1, reach: 0.7, elbow: 0.7 }
    const hug: Arm = { forward: 0.9, out: -0.3, reach: 0.65, elbow: 0.7 }
    const waits = freed.does === "waits"
    figure.hold({
      ...base,
      ...(isSmall && { arms: { left: over, right: over } }),
      ...(waits && { arms: { left: hug, right: hug } }),
      ...(waits && sits && ON_GROUND),
      body: isSmall
        ? { lean: 0.95, twist: 0, roll: shakes, rise: -0.16 }
        : waits && sits
          ? ON_GROUND.body
          : base.body,
      face: {
        ...base.face,
        ...{ worry: isAfraid || waits ? 1 : 0.1, eyes: isAfraid ? 1.3 : 1 },
        open: isAfraid ? 0.7 : 0.05,
      },
    })
    tumble.position.set(at.x, at.y, at.z)
    tumble.rotation.set(0, actor.turned, 0)
  }

  /** Each is built as they are first told of. */
  const folks = new Map<string, Actor>()
  const showFolk = (
    all: readonly (Folk & Readonly<{ at: Seen }>)[],
    now: number,
    passed: number,
  ) => {
    for (const { tumble } of folks.values()) tumble.visible = false
    all.forEach(({ id, look, way, does, size = 1, mood = 0.5, at }, i) => {
      const actor =
        folks.get(id) ??
        makeActor(look instanceof BufferGeometry ? look : freedShape(look))
      folks.set(id, actor)
      const { figure, tumble } = actor
      tumble.visible = true
      const pace = goTo(actor, at, passed)
      actor.turned +=
        nearTurn(actor.turned, turnOf(way)) * (1 - Math.exp(-9 * passed))
      tumble.scale.setScalar(size)
      tumble.rotation.set(0, actor.turned, 0, "YXZ")
      tumble.position.set(at.x, at.y, at.z)
      const base =
        pace > 0.15 ? walkAt(actor.strides, Math.min(pace, 5)) : standing()
      const breath = Math.sin(now * 0.09 + i * 2)
      const face = {
        ...{ ...base.face, worry: 1 - mood, smile: mood - 0.6 },
        eyes: 0.75 + 0.25 * mood,
      }
      if (does === "lies") {
        // On their back, with the middle of them where they are
        tumble.rotation.x = -Math.PI / 2
        tumble.position.x += Math.sin(actor.turned) * LIES.half * size
        tumble.position.z += Math.cos(actor.turned) * LIES.half * size
        tumble.position.y += LIES.up
        const hands: Arm = { forward: 0.5, out: -0.2, reach: 0.75, elbow: 0.8 }
        return figure.hold({
          ...base,
          arms: { left: hands, right: hands },
          body: { ...base.body, lean: 0.03 * breath },
          head: { turn: 0.25 * Math.sin(now * 0.03), nod: 0.25, tilt: 0.1 },
          face: {
            ...face,
            eyes: 0.25 + 0.4 * mood,
            open: 0.12 + 0.05 * breath,
          },
        })
      }
      const isStill = pace <= 0.15
      const hands: Arm = { forward: 1.25, out: -0.05, reach: 0.78, elbow: 0.6 }
      const isSitting = isStill && does === "sits"
      // Both hands round something warm
      const cup: Arm = { forward: 0.95, out: -0.25, reach: 0.6, elbow: 0.8 }
      const tight: Arm = { forward: 0.95, out: -0.42, reach: 0.66, elbow: 1.1 }
      const foot = { ahead: 0.34, up: 0, toes: 0 }
      const stirs = Math.sin(now * 0.35 + i)
      const arms =
        isStill && does === "works"
          ? {
              left: { ...hands, forward: 1.2 + 0.15 * stirs },
              right: { ...hands, forward: 1.3 - 0.2 * stirs },
            }
          : isSitting
            ? { left: cup, right: cup }
            : isStill && does === "frets"
              ? { left: tight, right: tight }
              : base.arms
      figure.hold({
        ...{ ...base, arms, face },
        ...(isSitting && { legs: { left: foot, right: foot } }),
        body: {
          ...base.body,
          lean: base.body.lean + (isStill && does === "works" ? 0.16 : 0),
          rise:
            base.body.rise +
            (isStill ? 0.005 * breath : 0) -
            (isSitting ? 0.08 : 0),
        },
      })
    })
  }

  const showFreed = (
    captive: Captive | undefined,
    ...how: [at: Seen, now: number, passed: number]
  ) => {
    for (const { tumble } of freed.values()) tumble.visible = false
    const actor = captive && freed.get(captive.who)
    if (actor) holdFreed(actor, captive, ...how)
  }

  const showStray = (
    stray: Stray | undefined,
    ...how: [at: Seen, now: number, passed: number]
  ) => {
    for (const { tumble } of strays.values()) tumble.visible = false
    if (!stray || looks.strays.length === 0) return
    const which = (stray.look - 1) % looks.strays.length
    const actor =
      strays.get(which) ?? makeActor(freedShape(looks.strays[which]))
    strays.set(which, actor)
    holdFreed(actor, stray, ...how, true)
  }

  const place = new Vector3()
  const size = new Vector3()
  const quaternion = new Quaternion()
  const tip = new Quaternion()
  const matrix = new Matrix4()
  const UP = new Vector3(0, 1, 0)
  const RIGHT = new Vector3(1, 0, 0)
  /** Puts a bag so far ahead of and beside somebody, tipped over by so much. */
  const bagAt = (
    { x, z }: Seen,
    turn: number,
    [side, up, ahead]: readonly [number, number, number],
    lean: number,
    scale: number,
    across = false,
  ) => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    place.set(
      x + (ahead * sin + side * cos) * scale,
      up * scale,
      z + (ahead * cos - side * sin) * scale,
    )
    quaternion.setFromAxisAngle(UP, turn + (across ? Math.PI / 2 : 0))
    quaternion.multiply(tip.setFromAxisAngle(RIGHT, lean))
    return matrix.compose(place, quaternion, size.setScalar(scale))
  }

  const counts = { suitcase: 0, holdall: 0 }
  const giveBag = (kind: "suitcase" | "holdall", at: Matrix4) => {
    bags[kind].setMatrixAt(counts[kind], at)
    counts[kind] += 1
  }

  const lookOf = (id: string, many: number) => {
    let sum = 7
    for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 9973
    return sum % many
  }
  const lent = new Map<string, Actor>()
  const giveBack = (id: string, actor: Actor) => {
    actor.id = null
    actor.tumble.visible = false
    lent.delete(id)
  }
  const actorOf = (id: string, { kind, way }: Foe, at: Seen): Actor | null => {
    const known = lent.get(id)
    if (known) return known
    const free = foes.find((each) => each.id === null)
    if (!free) return null
    const looks = shapes[kind === "clay" ? "runner" : kind]
    free.id = id
    free.figure.mesh.geometry = looks[lookOf(id, looks.length)]
    Object.assign(free, { x: at.x, z: at.z, strides: lookOf(id, 10) / 10 })
    // Who comes into sight looks where they look already.
    Object.assign(free, { flash: 0, turned: isOut ? turnOf(way) : 0 })
    lent.set(id, free)
    return free
  }

  const showFoe = (
    id: string,
    foe: Foe,
    at: Seen,
    now: number,
    passed: number,
    wide: number,
    deep: number,
    /** How much of them is to be seen, from 0 to 1. */
    shown = 1,
    /** By what numbers one of clay moves, if not by the usual ones. */
    ofClay?: ClayPace,
  ) => {
    if (foe.kind === "clay" && clay)
      return clay.show(id, foe, at, turnOf(foe.way), now, passed, shown, ofClay)
    const actor = actorOf(id, foe, at)
    if (!actor) return
    actor.fade?.(shown)
    actor.figure.mesh.castShadow = shown > 0.5
    const { figure, tumble } = actor
    const isLast = foe.kind === "last"
    const isSpitter =
      foe.kind === "spitter" || foe.trick === "fan" || foe.trick === "ring"
    const scale = isLast ? 1.85 : 1
    tumble.visible = true
    const pace = goTo(actor, at, passed)
    light(actor, passed)
    const facing = turnOf(foe.way)
    const quick = foe.does === "runs" || foe.does === "warns" ? 14 : 7
    actor.turned +=
      nearTurn(actor.turned, facing) * (1 - Math.exp(-quick * passed))
    const took = now - foe.since
    const sway = Math.sin(now * 0.32 + actor.strides)
    let { x, z } = at
    let y = 0
    const base = standing()
    const stance: { -readonly [K in keyof Stance]: Stance[K] } =
      pace > 0.15
        ? { ...walkAt(actor.strides, Math.min(pace / scale, 6)) }
        : base
    let squash = 1
    let suitcaseAt: Matrix4 | null = null
    const drags = () =>
      bagAt({ x, y, z }, actor.turned, [-0.3, 0, -0.42], 0.35, scale)
    if (foe.kind === "glazed")
      Object.assign(stance, heldByGlazed(foe, stance, now, foe.x % 7))
    else if (foe.does === "comes") {
      // Over the fence, with a leap
      const share = clamp(took / YARD.foes.comes)
      const out = (1 - share) * 1.5
      if (at.x < 1) x -= out
      else if (at.x > wide - 1) x += out
      else if (at.z < 1) z -= out * 0.4
      else if (at.z > deep - 1) z += out
      y = Math.sin(Math.PI * share) * 1.1
      const flung: Arm = { forward: 2.6, out: 0.5, reach: 0.95, elbow: 0.2 }
      stance.arms = { left: flung, right: flung }
      stance.face = { ...base.face, eyes: 1.25, open: 0.8 }
      suitcaseAt = isSpitter
        ? null
        : bagAt({ x, y, z }, actor.turned, [0, 1.35 + y, 0.1], 0, scale)
    } else if (foe.does === "warns" && !isSpitter && foe.kind !== "caller") {
      // The case goes up over the head, and they paw the ground.
      const share = clamp(took / YARD.foes[foe.kind].warns)
      const shakes = Math.sin(now * 5) * 0.05 * share
      const up: Arm = {
        forward: 1.2 + 1.7 * share,
        out: 0.25,
        reach: 0.95,
        elbow: 0.2,
      }
      stance.arms = { left: up, right: up }
      stance.body = {
        lean: -0.3 * share,
        twist: shakes * 3,
        roll: shakes,
        rise: -0.04,
      }
      stance.face = { ...base.face, eyes: 1.4, worry: -1, open: 1, brows: -0.4 }
      squash = 1 - 0.1 * Math.sin(share * Math.PI)
      suitcaseAt = bagAt(
        { x: x + shakes, y, z },
        actor.turned,
        [0, 0.9 + 0.62 * share, 0.05],
        -0.2 * share,
        scale,
      )
    } else if (foe.does === "runs") {
      const ahead: Arm = { forward: 1.5, out: 0.1, reach: 0.95, elbow: 0.2 }
      stance.arms = { left: ahead, right: ahead }
      stance.body = { ...stance.body, lean: 0.42 }
      stance.face = { ...base.face, eyes: 1.3, worry: -1, open: 1 }
      suitcaseAt = bagAt({ x, y, z }, actor.turned, [0, 0.4, 0.55], 0.15, scale)
    } else if (foe.does === "warns") {
      // They draw a deep breath, and their cheeks swell.
      const { warns } = YARD.foes[foe.kind]
      const share = clamp(took / warns)
      stance.body = { lean: -0.35 * share, twist: 0, roll: 0, rise: 0.02 }
      stance.head = { turn: 0, nod: -0.35 * share, tilt: 0 }
      const belly: Arm = { forward: 0.8, out: -0.2, reach: 0.7, elbow: 0.7 }
      stance.arms = { left: belly, right: belly }
      stance.face = { ...base.face, eyes: 1.35, brows: 1, open: 0.15 }
      squash = 1 + 0.09 * share + Math.sin(now * 4) * 0.02 * share
    } else if (foe.does === "rests") {
      const share = clamp(took / 3)
      const pants = Math.sin(now * 0.9) * 0.06
      stance.body = {
        lean:
          (isSpitter ? 0.45 * (1 - clamp((took - 3) / 4)) : 0.55) * share +
          pants,
        twist: 0,
        roll: 0,
        rise: -0.03,
      }
      stance.head = { turn: 0, nod: 0.2, tilt: sway * 0.2 }
      stance.arms = { left: HANGS, right: HANGS }
      stance.face = {
        ...base.face,
        eyes: isSpitter ? 0.8 : 0.45,
        worry: 0.8,
        open: 0.7,
        smile: -0.6,
      }
      if (!isSpitter) suitcaseAt = drags()
    } else {
      // They shamble: half asleep, with a hand out for somebody to complain to.
      stance.body = {
        ...stance.body,
        roll: stance.body.roll + sway * 0.13,
        lean: 0.16,
      }
      stance.head = { turn: 0, nod: 0.05, tilt: sway * 0.24 }
      const asks: Arm = {
        forward: 1.25 + sway * 0.1,
        out: 0.02,
        reach: 0.9,
        elbow: 0.3,
      }
      stance.arms = {
        left: asks,
        right: isSpitter ? HANGS : { ...HANGS, forward: -0.5 },
      }
      stance.face = {
        ...base.face,
        eyes: 0.62,
        worry: 0.3,
        open: 0.3 + 0.3 * sway,
        smile: -0.5,
      }
      if (!isSpitter) suitcaseAt = drags()
      if (foe.mind?.sits) suitcaseAt = null
      if (foe.mind)
        Object.assign(
          stance,
          atEase(foe.mind, stance, now, sway, foe.x + foe.y),
        )
    }
    if (foe.kind === "caller" && foe.mind) {
      suitcaseAt = null
      if (foe.does === "runs") Object.assign(stance, calling(base, now))
    }
    if (foe.kind === "hider") {
      suitcaseAt = null
      if (foe.mind?.mood !== "dozes") Object.assign(stance, behind(stance, foe))
    }
    const hasBags = shown > 0.5
    if (foe.kind === "hider" && hasBags) {
      // All they have in front of them, up to their nose
      const jolts = foe.does === "runs" ? 0.14 : 0
      const tips = foe.does === "warns" ? -0.16 : 0
      for (const [side, up, ahead, size] of LOAD)
        giveBag(
          "suitcase",
          bagAt(
            { x, y, z },
            actor.turned,
            [side / size, up / size, (ahead + jolts) / size],
            tips,
            size,
          ),
        )
    }
    if (suitcaseAt && hasBags) giveBag("suitcase", suitcaseAt)
    if (foe.kind === "spitter" && hasBags)
      giveBag(
        "holdall",
        bagAt({ x, y, z }, actor.turned, [-0.27, 0.12 + y, 0.02], 0, 1, true),
      )
    if (isLast && hasBags) {
      // What they have gathered in all the years
      giveBag(
        "suitcase",
        bagAt({ x, y, z }, actor.turned, [0, 0.42, -0.34], -0.12, scale),
      )
      giveBag(
        "suitcase",
        bagAt({ x, y, z }, actor.turned, [0, 0.86, -0.36], -0.12, scale * 0.86),
      )
    }
    figure.hold(stance)
    tumble.position.set(x, y, z)
    tumble.rotation.set(0, actor.turned, 0)
    tumble.scale.set(scale * (2 - squash), scale * squash, scale * (2 - squash))
  }

  return {
    group,
    showFighter,
    showFoe,
    /** They are there, but nobody sees them. */
    hide(id: string) {
      clay?.hide(id)
      const actor = lent.get(id)
      if (actor) giveBack(id, actor)
    },
    showFreed,
    showStray,
    showFolk,
    /** Call it before all of them are shown, and `end` after that. */
    begin(ids: Readonly<Record<string, unknown>>) {
      counts.suitcase = counts.holdall = 0
      // Whoever isn't in the fight now isn't shown after this.
      for (const { actor } of own.values()) actor.tumble.visible = false
      clay?.keep(ids)
      for (const [id, actor] of lent) {
        if (!(id in ids)) giveBack(id, actor)
      }
      // Also those who were only shown to the graphics card
      for (const { id, tumble } of foes) if (id === null) tumble.visible = false
    },
    end() {
      for (const kind of ["suitcase", "holdall"] as const) {
        const mesh = bags[kind]
        mesh.count = counts[kind]
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = true
      }
    },
    flash(id: string) {
      const actor = lent.get(id) ?? own.get(id)?.actor
      if (actor) actor.flash = own.has(id) ? 0.12 : 0.07
    },
    kick(id: string) {
      const one = own.get(id)
      if (one) one.kick = 1
    },
    /** For the graphics card to take in all of it before it is needed. */
    showEverything() {
      clay?.showEverything()
      for (const { tumble } of [
        ...foes,
        ...[...own.values()].map((each) => each.actor),
        ...freed.values(),
      ])
        tumble.visible = true
      for (const { guns } of own.values())
        for (const gun of guns.values()) gun.visible = true
      for (const mesh of Object.values(bags)) {
        mesh.setMatrixAt(0, NONE)
        mesh.count = 1
        mesh.visible = true
      }
    },
    dispose() {
      for (const { figure } of [
        ...foes,
        ...[...own.values()].map((each) => each.actor),
        ...freed.values(),
      ])
        figure.dispose()
      for (const { figure } of freed.values()) figure.mesh.geometry.dispose()
      for (const { figure } of [...strays.values(), ...folks.values()]) {
        figure.dispose()
        figure.mesh.geometry.dispose()
      }
      clay?.dispose()
      for (const mesh of Object.values(bags)) mesh.dispose()
      const all = [managers, ...Object.values(shapes)]
      for (const shape of [...all.flat(), ...arms.values(), suitcase, holdall])
        shape.dispose()
    },
  }
}
export type Cast = ReturnType<typeof createCast>
