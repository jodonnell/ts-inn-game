import { CONFIG, type Config } from "@/src/sim/config"
import type { Seat } from "@/src/sim/seats"
import type { Place } from "@/src/sim/world"
import { mix } from "./acting"
import { lerp, smooth } from "@/src/shared/render/easing"
import type { Moment } from "./limbs"
import { mixLying, nearTurn, upright, type Lying } from "./lying"
import { sleepAtBar } from "./barPoses"
import { poseAt } from "./poses"
import { SEATED } from "./seatPoses"
import { STOOL } from "./barRoom"
import { toSpace } from "@/src/shared/render/space"
import { standing, type Leg, type Stance } from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"

/*
 * How guests sit at their desks and in the seats of the lobby, sit down there and get up.
 */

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
const TURNS = {
  ...{ south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 },
}
/**
 * Where the hips are of who sits in a seat, from the middle of it: so far ahead, to
 * be near its front, and towards the middle of the sofa, clear of its arms. And how
 * far before or beside their hips one is clear of it.
 */
const IN_SEAT = {
  settee: { ahead: 0.12, inwards: 0.115, clear: 0.6 },
  armchair: { ahead: 0.12, inwards: 0, clear: 0.6 },
  games: { ahead: 0.17, inwards: 0, clear: 0.55 },
  stool: { ahead: 0, inwards: 0, clear: 0.55 },
  barchair: { ahead: 0.12, inwards: 0, clear: 0.55 },
  // Nobody sits there: they stand.
  spot: { ahead: 0, inwards: 0, clear: 0 },
} as const

/** How somebody sits in the bar: whether they drum or sleep, and how near a glass is to their mouth. */
export type AtBar = Readonly<{ drums: boolean; sleeps: boolean; sips: number }>

/** How much higher one sits on a stool than anywhere else. */
const HIGHER = STOOL - SEATED

/** Up on a stool, with their feet on its ring, or on a low chair. */
const inBar = (
  { drums, sleeps, sips }: AtBar,
  isOnStool: boolean,
  moment: Moment,
): Stance => {
  const calm = sleeps
    ? sleepAtBar(moment)
    : poseAt(drums ? "drum" : "sitAtBar", moment)
  const stance = sips > 0 ? mix(calm, poseAt("sipAtBar", moment), sips) : calm
  if (!isOnStool) return stance
  const { body, legs } = stance
  const raised = (leg: Leg): Leg => ({ ...leg, up: leg.up + HIGHER })
  return {
    ...stance,
    body: { ...body, rise: body.rise + HIGHER },
    legs: { left: raised(legs.left), right: raised(legs.right) },
  }
}

/**
 * Someone who sits in this seat, and has taken up their phone so far, from 0 to 1,
 * or works on a laptop.
 */
export const inSeatAt = (
  { kind, down, facing, beside }: Seat,
  {
    reads,
    works,
    bar,
  }: Readonly<{ reads: number; works: boolean; bar?: AtBar }>,
  moment: Moment,
  config: Config = CONFIG,
): Lying => {
  const { x, z } = toSpace(down, 0, config)
  const turn = TURNS[facing]
  const { ahead, inwards } = IN_SEAT[kind]
  return {
    hip: {
      x: x + ahead * Math.sin(turn) + inwards * Math.sign(down.x - beside.x),
      y: kind === "stool" ? STOOL : SEATED,
      z: z + ahead * Math.cos(turn),
    },
    ...{ turn, tip: 0 },
    stance: bar
      ? inBar(bar, kind === "stool", moment)
      : works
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
  // What they look at stands right before these.
  if (kind === "stool") return { x: hip.x, z: hip.z + clear }
  if (kind === "barchair") return { x: hip.x, z: hip.z - clear }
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
