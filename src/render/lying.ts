import { type Object3D } from "three"
import { mix } from "./acting"
import { lerp, lerpSpot } from "@/src/shared/render/easing"
import { turnBetween } from "./smoothing"
import {
  BODY,
  type Leg,
  type OwnSpot,
  type Stance,
} from "@/src/shared/render/stance"

/*
 * How people are placed who aren't on their feet: with their hips somewhere in the room,
 * turned and tipped back.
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
}>

export const mixLying = (from: Lying, to: Lying, share: number): Lying => ({
  hip: lerpSpot(from.hip, to.hip, share),
  turn: lerp(from.turn, to.turn, share),
  tip: lerp(from.tip, to.tip, share),
  stance: mix(from.stance, to.stance, share),
})

/** With the feet as they fall when nothing is under them. */
export const offFeet = (stance: Stance): Stance => {
  const leg: Leg = { ahead: 0, up: 0, toes: 0.9 }
  return { ...stance, legs: { left: leg, right: leg } }
}

/** Someone who is in bed or gets out of it, with what covers them. */
export type InBed = Readonly<{ lying: Lying; cover: Cover }>

/** The same way to face, so that it is the short way round to another. */
export const nearTurn = (turn: number, to: number) => to + turnBetween(to, turn)

/** Someone who stands here and faces this way. */
export const upright = (
  { x, z }: Readonly<{ x: number; z: number }>,
  turn: number,
  stance: Stance,
): Lying => ({
  hip: { x, y: BODY.hip.y + stance.body.rise, z },
  ...{ turn, tip: 0, stance },
})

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
