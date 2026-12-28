import { smooth } from "@/src/shared/render/easing"
import type { Stance } from "@/src/shared/render/stance"

/*
 * How somebody walks who comes home from a party: from side to side of their way,
 * leaning over as they go. As with their steps it goes by how far they have come. It
 * is only how they are drawn: by the rules they walk straight on. In bad air guests sway
 * where they stand or sit.
 */

/** From side to side and back in so many tiles, and a slower roll on top of it. */
const WEAVE = { tiles: 4.6, most: 0.3 }
const ROLL = { tiles: 2.9, body: 0.13, head: 0.2 }
/** Within so many tiles of a door they go straight and upright, and then sway more and more. */
const DOOR = { near: 0.8, far: 2 }

export type Sway = Readonly<{
  /** How many tiles to their left they are, and turned that way. */
  aside: number
  turn: number
  /** How far they lean over to their right. */
  roll: number
  /** How far on they are from one roll of the head to the next. */
  tilt: number
}>

/** Someone who has walked so far, in tiles, and is so far from the nearest door. */
export const swayAt = (walked: number, toDoor: number): Sway => {
  const share = smooth((toDoor - DOOR.near) / (DOOR.far - DOOR.near))
  const round = (2 * Math.PI) / WEAVE.tiles
  const rolls = (2 * Math.PI * walked) / ROLL.tiles
  return {
    aside: share * WEAVE.most * Math.sin(round * walked),
    // The way that they go then
    turn: Math.atan(share * WEAVE.most * round * Math.cos(round * walked)),
    roll: share * ROLL.body * Math.sin(rolls),
    tilt: share * ROLL.head * Math.sin(rolls - 0.9),
  }
}

/** Who is dizzy leans to one side and the other in so many seconds, and their head comes after. */
const DIZZY = { seconds: 3.4, body: 0.11, head: 0.16 }

/** Someone who is dizzy, wherever they stand. No two do it at the same time. */
export const dizzyAt = (seconds: number, id: string): Sway => {
  const apart = [...id].reduce((sum, each) => sum + each.charCodeAt(0), 0)
  const turn = (2 * Math.PI * seconds) / DIZZY.seconds + apart
  // Now more and now less, as nobody sways like a clock.
  const more = 0.8 + 0.2 * Math.sin(0.37 * turn)
  return {
    ...{ aside: 0, turn: 0 },
    roll: more * DIZZY.body * Math.sin(turn),
    tilt: more * DIZZY.head * Math.sin(turn - 0.9),
  }
}

export const swayed = (stance: Stance, { roll, tilt }: Sway): Stance => ({
  ...stance,
  body: { ...stance.body, roll: stance.body.roll + roll },
  head: { ...stance.head, tilt: stance.head.tilt + tilt },
})

/** How often the mouth opens in a second: about once a note. */
const NOTES = 3.4

/** Someone who sings out loud, with their head back and their eyes nearly shut. */
export const singing = (stance: Stance, seconds: number): Stance => {
  const opens = (1 + Math.sin(2 * Math.PI * NOTES * seconds)) / 2
  return {
    ...stance,
    head: { ...stance.head, nod: stance.head.nod - 0.16 },
    face: { ...stance.face, eyes: 0.35, brows: 0.7, open: 0.35 + 0.6 * opens },
  }
}
