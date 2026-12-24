import { Euler, Vector3, type Object3D } from "three"
import { playStepAt } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { SCENE_PARTS, sceneAt, type ScenePart } from "@/src/sim/scene"
import type { GameState, Player } from "@/src/sim/state"
import type { Seat } from "@/src/sim/seats"
import type { Place, World } from "@/src/sim/world"
import { mix } from "./acting"
import { areaOf } from "./areas"
import { smooth } from "./easing"
import { CUT_SECONDS } from "./opening"
import { armTowards, poseAt, SEATED, type Moment, type PoseName } from "./poses"
import type { Area } from "./shapes"
import { toSpace } from "./space"
import { BODY, HEAD, standing, type Leg, type OwnSpot } from "./stance"
import { strideOf, walkAt } from "./stride"
import type { Stance } from "./stance"

/*
 * The manager in bed in the opening scene, and a second player on the daybed:
 * asleep, woken, and getting up to just where play begins. It goes by the state
 * alone, so that any window shows the same at any moment.
 *
 * Guests who sleep in their rooms lie as the manager does. How they sit down at
 * their desks, and in the lobby, is here as well.
 */

/** Someone as they lie, sit or stand by their bed. */
export type Lying = Readonly<{
  /** The middle between their hips, in the room. */
  hip: OwnSpot
  /** The way they face, from south to the east, and how far they are tipped back. */
  turn: number
  tip: number
  stance: Stance
}>

/** How their quilt or blanket lies. Heights and places are in the room. */
export type Cover = Readonly<{
  /** How far south its end at the head is. */
  hem: number
  /** How much of the body is under it, from 0 to 1, and where that is. */
  under: number
  hip: OwnSpot
  /** How far the chest is bent up. */
  lean: number
  /** How far it is put away to where it lies in play, from 0 to 1. */
  away: number
}>

type Kind = "bed" | "daybed"
export type Bed = Readonly<{
  kind: Kind
  /** The room it is in, and where its sleeper stands in play. */
  room: string
  start: Place
  area: Area
}>

/**
 * Where hips are in each, from its north-west corner: lying, and sitting on its
 * edge. And where people land, from where they then stand in play.
 */
const SPOTS = {
  bed: {
    marker: "by-bed",
    lie: { x: 0.5, y: 0.69, z: 1.22 },
    sit: { x: 0.84, y: 0.66, z: 1.36 },
    land: { x: -0.4, z: -0.13 },
    /** The end of its cover as it is made, and pushed down. */
    hem: { made: 0.78, down: 1.65 },
  },
  daybed: {
    marker: "by-daybed",
    lie: { x: 0.6, y: 0.58, z: 1.24 },
    sit: { x: 0.88, y: 0.55, z: 1.18 },
    land: { x: -0.4, z: 0.14 },
    // Away from there it goes over the arm.
    hem: { made: 1.62, down: 1.62 },
  },
} as const

/** The beds that players start beside. */
export const bedsIn = (world: World, config: Config = CONFIG): Bed[] =>
  (["bed", "daybed"] as const).flatMap((kind) =>
    Object.entries(world.rooms).flatMap(([name, room]) => {
      const piece = room.furniture.find((each) => each.kind === kind)
      const start = room.markers[SPOTS[kind].marker]
      return piece && start
        ? [{ kind, room: name, start, area: areaOf(piece, config) }]
        : []
    }),
  )

/** Whose bed it is: that of the first who stands right where one gets up. */
export const sleeperOf = (
  { start }: Bed,
  { players }: Pick<GameState, "players">,
): Player | undefined =>
  players.find(({ place }) => place.x === start.x && place.y === start.y)

/** When each step of getting up is done, as shares of it. */
const UP = { swung: 0.36, sat: 0.42, landed: 0.64, stood: 0.94 } as const
const lerp = (from: number, to: number, share: number) =>
  from + (to - from) * share
const lerpSpot = (from: OwnSpot, to: OwnSpot, share: number): OwnSpot => ({
  x: lerp(from.x, to.x, share),
  y: lerp(from.y, to.y, share),
  z: lerp(from.z, to.z, share),
})
const mixLying = (from: Lying, to: Lying, share: number): Lying => ({
  hip: lerpSpot(from.hip, to.hip, share),
  turn: lerp(from.turn, to.turn, share),
  tip: lerp(from.tip, to.tip, share),
  stance: mix(from.stance, to.stance, share),
})

/** With the feet as they fall when nothing is under them. */
const offFeet = (stance: Stance): Stance => {
  const leg: Leg = { ahead: 0, up: 0, toes: 0.9 }
  return { ...stance, legs: { left: leg, right: leg } }
}

const spotsOf = ({ kind, area, start }: Bed, { unitsPerTile }: Config) => {
  const { lie, sit, land } = SPOTS[kind]
  const from = ({ x, y, z }: OwnSpot) => ({ x: area.x + x, y, z: area.z + z })
  const stand = {
    x: start.x / unitsPerTile,
    y: BODY.hip.y,
    z: start.y / unitsPerTile,
  }
  return {
    ...{ lie: from(lie), sit: from(sit), stand },
    land: { ...stand, x: stand.x + land.x, z: stand.z + land.z },
  }
}

/** How far they have woken. All but `up` is how much there is of it. */
type Waking = Readonly<{
  moment: Moment
  awake: number
  starts: number
  calls: number
  says: number
  props: number
  /** How far they have got up. */
  up: number
}>

const wakingAt = (
  { kind }: Bed,
  state: Pick<GameState, "step" | "playFrom">,
  alpha: number,
  isCalm: boolean,
  config: Config,
): Waking => {
  const { part, seconds, share } = sceneAt(state, alpha, config)!
  /** How many seconds ago a part started, or below 0 if it is to come. */
  const since = (other: ScenePart) => {
    const [now, then] = [part, other].map((each) => SCENE_PARTS.indexOf(each))
    const passed = SCENE_PARTS.slice(then, now).reduce(
      (sum, each) => sum + config.scene.steps[each] / config.stepsPerSecond,
      0,
    )
    return now < then ? -1 : passed + seconds
  }
  const thunder = since("secondThunder")
  const shout = since("shout")
  const isManager = kind === "bed"
  return {
    moment: { seconds: (state.step + alpha) / config.stepsPerSecond, isCalm },
    awake: (since("lightning") - 0.1) / 0.2,
    starts: isCalm
      ? 0
      : smooth(thunder / 0.14) * smooth((0.95 - thunder) / 0.7),
    calls: isManager ? smooth(shout / 0.35) : 0,
    says: smooth((shout - 0.15) / 0.15) * smooth((1.2 - shout) / 0.15),
    // The other follows the manager.
    props: smooth((since("texts") - (isManager ? 0 : 0.4)) / 0.9),
    up: part === "getUp" ? share : 0,
  }
}

/** In bed, before they get up. */
const inBed = (
  bed: Bed,
  { moment, awake, starts, calls, says, props }: Waking,
  config: Config,
): Lying => {
  const pose = (name: PoseName, share = 1) => poseAt(name, { ...moment, share })
  const calling = pose("callOut")
  const { face } = calling
  const quiet = { ...face, open: face.open * says }
  const woken = mix(pose("wake", 0.4 + 0.2 * awake), pose("startle"), starts)
  const called = mix(woken, { ...calling, face: quiet }, calls)
  return {
    hip: spotsOf(bed, config).lie,
    // Towards the nightstand, as they sit up
    ...{ turn: 0.25 * props, tip: -Math.PI / 2 },
    stance: offFeet(mix(called, pose("propUp"), props)),
  }
}

/** Two steps from where they land to where they stand, and a turn to the room. */
const stepOff = (
  land: OwnSpot,
  stand: OwnSpot,
  share: number,
  landed: Stance,
): Lying => {
  const gone = smooth(share)
  const length = Math.hypot(stand.x - land.x, stand.z - land.z)
  // One foot goes after the other, and the body in between.
  const foot = (from: number): Leg => {
    const swing = Math.min(1, Math.max(0, (share - from) / 0.5))
    return {
      ahead: length * (smooth(swing) - gone),
      up: 0.07 * Math.sin(Math.PI * swing),
      toes: 0.4 * Math.sin(Math.PI * swing) * (1 - swing),
    }
  }
  // Arms go against the legs.
  const swing = 0.45 * smooth(share / 0.3) * Math.sin(2 * Math.PI * share)
  const upright = mix(landed, standing(), smooth(share / 0.7))
  const { left, right } = upright.arms
  return {
    hip: lerpSpot(land, stand, gone),
    turn: (Math.PI / 2) * (1 - smooth((share - 0.35) / 0.65)),
    tip: 0,
    stance: {
      ...upright,
      arms: {
        left: { ...left, forward: left.forward + swing },
        right: { ...right, forward: right.forward - swing },
      },
      legs: { right: foot(0), left: foot(0.5) },
    },
  }
}

const gettingUp = (bed: Bed, waking: Waking, config: Config): Lying => {
  const { up, moment } = waking
  const { sit, land, stand } = spotsOf(bed, config)
  const sitting: Lying = {
    hip: sit,
    ...{ turn: Math.PI / 2, tip: 0 },
    stance: poseAt("perch", moment),
  }
  if (up < UP.sat) {
    const from = inBed(bed, { ...waking, props: 1 }, config)
    return mixLying(from, sitting, smooth(up / UP.swung))
  }
  const rest = standing()
  const landed: Stance = {
    ...rest,
    body: { ...rest.body, lean: 0.16, rise: -0.05 },
    // Back to the quilt, to draw it up behind them
    arms: {
      ...rest.arms,
      left: armTowards("left", { x: 0.34, y: 0.47, z: -0.15 }, 0.3),
    },
  }
  if (up < UP.landed) {
    const share = (up - UP.sat) / (UP.landed - UP.sat)
    const low = { ...land, y: land.y + landed.body.rise }
    const down = mixLying(
      sitting,
      { ...sitting, hip: low, stance: landed },
      smooth(share),
    )
    // Off the edge first, and then down.
    const { y } = lerpSpot(sit, low, smooth(share ** 1.5))
    return { ...down, hip: { ...down.hip, y } }
  }
  const share = Math.min(1, (up - UP.landed) / (UP.stood - UP.landed))
  const off = stepOff(land, stand, share, landed)
  const y = BODY.hip.y + off.stance.body.rise
  return { ...off, hip: { ...off.hip, y } }
}

/** How far south the chin is of who lies with their hips here, and bent so far. */
const chinOf = (hip: OwnSpot, lean: number) =>
  hip.z - (HEAD.y - HEAD.radius - BODY.hip.y) * Math.cos(lean)

const coverFor = (
  { kind, area }: Bed,
  { hip, stance }: Lying,
  { props, up }: Waking,
): Cover => {
  const { lean } = stance.body
  const { made, down } = SPOTS[kind].hem
  // Up to the chin, and then down to the lap
  const chin = chinOf(hip, lean)
  const lap = hip.z + 0.2
  const inUse = lerp(chin, lap, smooth(props * 1.6))
  const pushed = lerp(inUse, area.z + down, smooth(up / 0.14))
  const isBack = smooth((up - 0.48) / 0.44)
  return {
    hem: lerp(pushed, area.z + made, isBack),
    under: 1 - smooth((up - 0.04) / 0.2),
    ...{ hip, lean },
    away: kind === "bed" ? isBack : smooth((up - 0.2) / 0.6),
  }
}

/** Someone who is in bed or gets out of it, with what covers them. */
export type InBed = Readonly<{ lying: Lying; cover: Cover }>

const at = (bed: Bed, waking: Waking, config: Config): InBed => {
  const isUp = waking.up > 0
  const lying = (isUp ? gettingUp : inBed)(bed, waking, config)
  const { lie } = spotsOf(bed, config)
  // Their cover stays where they were, whatever they do.
  const under = isUp ? inBed(bed, { ...waking, props: 1 }, config) : lying
  const cover = coverFor(
    bed,
    { ...under, hip: lie },
    { ...waking, props: isUp ? 1 : waking.props },
  )
  return { lying, cover }
}

/**
 * How someone in this bed is now, or null once they are up in play. Where the
 * scene was cut, they get up in no time. `alpha` is how far the picture is past
 * the state, in steps.
 */
export const inBedAt = (
  bed: Bed,
  state: Pick<GameState, "step" | "playFrom" | "players">,
  alpha: number,
  isCalm: boolean,
  config: Config = CONFIG,
): InBed | null => {
  const { playFrom } = state
  if (playFrom === 0 || !sleeperOf(bed, state)) return null
  if (playFrom === null) {
    return at(bed, wakingAt(bed, state, alpha, isCalm, config), config)
  }
  const share = playStepAt(state, alpha) / config.stepsPerSecond / CUT_SECONDS
  const cut = { step: playFrom, playFrom: null }
  if (share >= 1) return null
  const waking = wakingAt(bed, cut, 0, isCalm, config)
  // It ended by itself.
  if (waking.up >= 1) return null
  const before = at(bed, waking, config)
  const up = lerp(waking.up, 1, share)
  const after = at(bed, { ...waking, props: 1, up }, config)
  // From further back in the scene, they join those who get up on their way.
  const joined = waking.up > 0 ? 1 : smooth(share * 2)
  const [one, other] = [before.cover, after.cover]
  return {
    lying: mixLying(before.lying, after.lying, joined),
    cover: {
      hem: lerp(one.hem, other.hem, joined),
      under: lerp(one.under, other.under, joined),
      hip: other.hip,
      lean: lerp(one.lean, other.lean, joined),
      away: lerp(one.away, other.away, joined),
    },
  }
}

/** How far south of the middle of a guest's bed the hips of who sleeps in it are. */
const GUEST_HIPS = 0.22

/** How a guest lies who is asleep in bed, with their place in the middle of it. */
export const asleepAt = (
  place: Place,
  moment: Moment,
  config: Config = CONFIG,
): InBed => {
  const { x, z } = toSpace(place, 0, config)
  const hip = { x, y: SPOTS.bed.lie.y, z: z + GUEST_HIPS }
  const stance = offFeet(poseAt("wake", { ...moment, share: 0 }))
  const { lean } = stance.body
  return {
    lying: { hip, turn: 0, tip: -Math.PI / 2, stance },
    cover: { hem: chinOf(hip, lean), under: 1, hip, lean, away: 0 },
  }
}

/** How long someone who was woken shouts, in seconds, while they shake a fist. */
const SHOUTS = 1.6

/**
 * How a guest sits up in bed who is awake, where `asleepAt` would have them lie.
 * `since` is how many seconds ago they last shouted, if they were woken, and
 * `reads` how far they have taken up their phone instead, from 0 to 1.
 */
export const sittingUpAt = (
  place: Place,
  { since = Infinity, reads = 0 }: Readonly<{ since?: number; reads?: number }>,
  moment: Moment,
  config: Config = CONFIG,
): InBed => {
  const { lying, cover } = asleepAt(place, moment, config)
  const { hip } = lying
  const share = smooth(since / 0.15) * smooth((SHOUTS - since) / 0.3)
  const upset = poseAt("sitUp", { ...moment, share })
  const reading = poseAt("readInBed", moment)
  const stance = offFeet(mix(upset, reading, smooth(reads)))
  const { lean } = stance.body
  return {
    lying: { ...lying, stance },
    // Down to the lap
    cover: { ...cover, hem: hip.z + 0.2, lean },
  }
}

/** How a guest is who has sat up so far, from 0 to 1. */
export const risingTo = (from: Lying, to: Lying, share: number): Lying =>
  mixLying(from, to, smooth(share))

/** The same way to face, so that it is the short way round to another. */
const nearTurn = (turn: number, to: number) => {
  const round = 2 * Math.PI
  return turn - round * Math.round((turn - to) / round)
}

/** How long a guest takes to get into bed. */
export const TO_BED_SECONDS = 1.2
/** When they sit on its edge, as a share of that. */
const SAT_DOWN = 0.45
/** When they have lain down so far that the quilt is over them. */
export const COVERED = 0.82

/** Someone who stands here and faces this way. */
export const upright = (
  { x, z }: Readonly<{ x: number; z: number }>,
  turn: number,
  stance: Stance,
): Lying => ({
  hip: { x, y: BODY.hip.y + stance.body.rise, z },
  ...{ turn, tip: 0, stance },
})

/**
 * A guest who gets into bed: from beside it to its edge, where they sit with
 * their back to it, and from there to how they lie.
 */
export const goingToBed = (
  from: Lying,
  to: Lying,
  share: number,
  moment: Moment,
): Lying => {
  const { lie, sit } = SPOTS.bed
  /** The side of the bed that they come from: -1 for its left. */
  const side = from.hip.x < to.hip.x ? -1 : 1
  const turn = (side * Math.PI) / 2
  const sitting: Lying = {
    hip: {
      x: to.hip.x + side * (sit.x - lie.x),
      y: sit.y,
      z: to.hip.z + sit.z - lie.z,
    },
    ...{ turn, tip: 0, stance: poseAt("perch", moment) },
  }
  if (share >= SAT_DOWN) {
    const laid = smooth((share - SAT_DOWN) / (1 - SAT_DOWN))
    return mixLying(sitting, to, laid)
  }
  const near = nearTurn(from.turn, turn)
  return mixLying({ ...from, turn: near }, sitting, smooth(share / SAT_DOWN))
}

/** A guest who gets out of bed to stand beside it, with their back to it. */
export const gettingOutOfBed = (
  from: Lying,
  beside: Readonly<{ x: number; z: number }>,
  share: number,
  moment: Moment,
): Lying => {
  const turn = beside.x < from.hip.x ? -Math.PI / 2 : Math.PI / 2
  const stand = upright(beside, turn, standing())
  return goingToBed(stand, from, 1 - share, moment)
}

/** Where someone's hips are on a chair, from its middle, and how high. */
const ON_CHAIR = { x: -0.28, y: 0.57 }

/** Someone who works at a desk to the west, on the chair with this middle. */
export const atDeskAt = (
  place: Place,
  moment: Moment,
  config: Config = CONFIG,
): Lying => {
  const { x, z } = toSpace(place, 0, config)
  return {
    hip: { x: x + ON_CHAIR.x, y: ON_CHAIR.y, z },
    ...{ turn: -Math.PI / 2, tip: 0, stance: poseAt("work", moment) },
  }
}

/** The way to look for who sits facing there. */
const TURNS = { south: 0, east: Math.PI / 2, north: Math.PI }
/**
 * Where the hips are of who sits in a seat, from the middle of it: so far ahead, to
 * be near its front, and towards the middle of the sofa, clear of its arms. And how
 * far before or beside their hips one is clear of it.
 */
const IN_SEAT = {
  settee: { ahead: 0.12, inwards: 0.115, clear: 0.6 },
  armchair: { ahead: 0.12, inwards: 0, clear: 0.6 },
  games: { ahead: 0.17, inwards: 0, clear: 0.55 },
} as const

/**
 * Someone who sits in this seat, and has taken up their phone so far, from 0 to 1,
 * or works on a laptop.
 */
export const inSeatAt = (
  { kind, down, facing, beside }: Seat,
  { reads, works }: Readonly<{ reads: number; works: boolean }>,
  moment: Moment,
  config: Config = CONFIG,
): Lying => {
  const { x, z } = toSpace(down, 0, config)
  const turn = TURNS[facing]
  const { ahead, inwards } = IN_SEAT[kind]
  return {
    hip: {
      x: x + ahead * Math.sin(turn) + inwards * Math.sign(down.x - beside.x),
      y: SEATED,
      z: z + ahead * Math.cos(turn),
    },
    ...{ turn, tip: 0 },
    stance: works
      ? poseAt("workInSeat", moment)
      : mix(
          poseAt("sitBack", moment),
          poseAt("readInSeat", moment),
          smooth(reads),
        ),
  }
}

type Spot = Readonly<{ x: number; z: number }>

/** Where one stands to sit down in a seat: before it, or beside a chair at a table. */
const beforeSeat = ({ kind, facing }: Seat, { hip }: Lying): Spot => {
  const { clear } = IN_SEAT[kind]
  if (kind === "games") return { x: hip.x - clear, z: hip.z }
  const turn = TURNS[facing]
  return {
    x: hip.x + clear * Math.sin(turn),
    z: hip.z + clear * Math.cos(turn),
  }
}

/** How long a guest takes to sit down at their desk, or in the lobby. */
export const TO_DESK_SECONDS = 1.4
/** How far north of a chair one is clear of it, to sit down from the side. */
const BESIDE_CHAIR = 0.72
/** How much of the time they walk round the chair, and are then on their way onto it. */
const WALKS = 0.6

/** From behind a desk's chair round its back, by the north. */
const besideChair = ({ hip }: Lying): Spot => ({
  x: hip.x,
  z: hip.z - BESIDE_CHAIR,
})

/**
 * A guest between where they stand near their seat and how they sit on it: 0 is
 * there, and 1 on it. They walk by the corner, from where they sit down.
 */
const byCorner = (
  stand: Lying,
  corner: Spot,
  sit: Lying,
  share: number,
  isGettingUp: boolean,
): Lying => {
  const [east, south] = [stand.hip.x - corner.x, stand.hip.z - corner.z]
  const far = Math.hypot(east, south)
  const ahead = isGettingUp
    ? Math.atan2(east, south)
    : Math.atan2(-east, -south)
  const pace = far / (WALKS * TO_DESK_SECONDS)
  const at = (gone: number, stance: Stance, turn: number) =>
    upright(
      { x: stand.hip.x - east * gone, z: stand.hip.z - south * gone },
      turn,
      stance,
    )
  const strides = (gone: number) =>
    ((isGettingUp ? 1 - gone : gone) * far) / strideOf(pace)
  if (share < WALKS) {
    const gone = share / WALKS
    const walking = walkAt(strides(gone), pace)
    // It begins as they stood, and they have turned by the first step.
    const begun = isGettingUp ? 1 : smooth(gone / 0.25)
    const from = nearTurn(stand.turn, ahead)
    return at(gone, mix(stand.stance, walking, begun), lerp(from, ahead, begun))
  }
  const seated = smooth((share - WALKS) / (1 - WALKS))
  const beside = at(1, standing(), nearTurn(ahead, sit.turn))
  return mixLying(beside, sit, seated)
}

/** A guest who sits down at their desk from where they stood behind the chair. */
export const sittingDown = (from: Lying, to: Lying, share: number): Lying =>
  byCorner(from, besideChair(to), to, share, false)

/** A guest who gets up from their desk, to stand behind the chair. */
export const standingUp = (
  from: Lying,
  beside: Readonly<{ x: number; z: number }>,
  share: number,
): Lying => {
  const stand = upright(beside, 0, standing())
  return byCorner(stand, besideChair(from), from, 1 - share, true)
}

/** A guest who sits down in a seat of the lobby from where they stood beside it. */
export const sittingInSeat = (
  seat: Seat,
  from: Lying,
  to: Lying,
  share: number,
): Lying => byCorner(from, beforeSeat(seat, to), to, share, false)

/** A guest who gets up from there, to stand beside it. */
export const leavingSeat = (
  seat: Seat,
  from: Lying,
  share: number,
  config: Config = CONFIG,
): Lying => {
  const stand = upright(toSpace(seat.beside, 0, config), 0, standing())
  return byCorner(stand, beforeSeat(seat, from), from, 1 - share, true)
}

/** Puts something that stands at its feet as someone in bed is. */
export const layDown = (
  object: Pick<Object3D, "position" | "rotation">,
  { hip, turn, tip, stance }: Lying,
) => {
  object.rotation.set(tip, turn, 0, "YXZ")
  object.position
    .set(0, -(BODY.hip.y + stance.body.rise), 0)
    .applyEuler(object.rotation)
    .add(hip)
}

/** Where the middle of their head is, in the room. */
export const headOf = ({ hip, turn, tip, stance }: Lying): OwnSpot => {
  const { body, head } = stance
  const { x, y, z } = new Vector3(0, HEAD.y - BODY.neck, 0)
    .applyEuler(new Euler(head.nod, head.turn, head.tilt, "YXZ"))
    .add({ x: 0, y: BODY.neck - BODY.hip.y, z: 0 })
    .applyEuler(new Euler(body.lean, body.twist, body.roll, "YXZ"))
    .applyEuler(new Euler(tip, turn, 0, "YXZ"))
    .add(hip)
  return { x, y, z }
}
