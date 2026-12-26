import type { BufferGeometry } from "three"
import type { Ordered } from "./dishDrawings"
import { numberPlate, type Signed } from "./keys"
import { join } from "@/src/shared/render/shapes"
import {
  binSign,
  cupSign,
  dishSign,
  nameSign,
  plungerSign,
  sheetsSign,
  suitcaseSign,
  showerSign,
  shoeSign,
  towelSign,
  webSign,
} from "./signs"

/*
 * What is on the doors of guest rooms: their numbers and names, and the cards that guests
 * hang out.
 */

/** Where the number is over a door. */
export const OVER_DOOR = { height: 1.72, out: 0.14 }

/**
 * What tells guest rooms apart from the hallway, at doors that face south: the
 * number over each, as over its key.
 */
export const doorSigns = (
  doors: readonly (Signed & Readonly<{ middle: number; wall: number }>)[],
) =>
  join(
    doors.flatMap(({ middle: x, wall, color, label }) =>
      // In front of the frame
      numberPlate(label, [x, OVER_DOOR.height, wall + OVER_DOOR.out], color),
    ),
  )

/** The number over a door in a low wall, on the front of its frame, which is at `wall`. */
export const lowDoorSign = ({
  middle,
  wall,
  color,
  label,
}: Signed & Readonly<{ middle: number; wall: number }>) =>
  join(numberPlate(label, [middle, OVER_DOOR.height, wall], color))

/** The number of a guest room by itself, from the middle of its back, to hang on any door. */
export const hangingNumber = ({ color, label }: Signed) =>
  join(numberPlate(label, [0, 0, 0], color))

/** How much larger one is drawn that is off its door, to be read on the floor. */
const OFF_SCALE = 1.65
/** The same as it lies on a floor, face up. */
export const lyingNumber = (signed: Signed) =>
  hangingNumber(signed)
    .scale(OFF_SCALE, OFF_SCALE, OFF_SCALE)
    .rotateX(-Math.PI / 2)

/** The name of a guest room on its door, over the panels and clear of the knob. */
export const doorName = (
  {
    middle: x,
    wall,
    color,
  }: Readonly<{ middle: number; wall: number; color: number }>,
  name: string,
) =>
  join(
    nameSign(name, {
      ...{ x, top: 1.42, z: wall + 0.055 },
      ...{ width: 1.06, rim: color },
    }),
  )

/** How much smaller the cards that guests hang out are than a sign of a name. */
const CARD_SCALE = 0.7
/** Where one hangs, and how it is made there: see `doNotDisturbSign`. */
const cardOn = (
  { middle: x, wall }: Readonly<{ middle: number; wall: number }>,
  parts: BufferGeometry[],
) =>
  join(parts)
    .scale(CARD_SCALE, CARD_SCALE, CARD_SCALE)
    .translate(x - 0.1, 0.8, wall + 0.055)

/**
 * A card asking not to disturb, under the name on a door and clear of the knob,
 * a word to a line, with a red rim. It is a little to the side away from the
 * knob, which stands out towards whoever looks.
 */
export const doNotDisturbSign = (
  door: Readonly<{ middle: number; wall: number }>,
  words: string,
) =>
  cardOn(
    door,
    nameSign(words, { x: 0, top: 0, z: 0, width: 1.2, rim: 0xa8322a }),
  )

/** The card asking to make up the room of a guest who is out, with a yellow rim. */
export const makeUpRoomSign = (
  door: Readonly<{ middle: number; wall: number }>,
  words: string,
) =>
  cardOn(
    door,
    nameSign(words, { x: 0, top: 0, z: 0, width: 1.2, rim: 0xd9a02c }),
  )

/** The card of a room that is kept for somebody, with the red rim of the sign at its key. */
export const reservedCard = (
  door: Readonly<{ middle: number; wall: number }>,
  words: string,
) =>
  cardOn(
    door,
    nameSign(words, { x: 0, top: 0, z: 0, width: 1.2, rim: 0xa8322a }),
  )

/** The card that hangs there instead while they wait for a towel, with a blue rim. */
export const wantsTowelSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, towelSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while their toilet is blocked. */
export const blockedToiletSign = (
  door: Readonly<{ middle: number; wall: number }>,
) =>
  cardOn(door, plungerSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while they wait for a coffee. */
export const wantsCoffeeSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, cupSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same for who has the breakfast in hand that was ordered there. */
export const breakfastSign = (
  door: Readonly<{ middle: number; wall: number }>,
  what: Ordered,
) =>
  cardOn(
    door,
    dishSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }, what),
  )

/** The same while they wait for their luggage, up here or down in the lobby. */
export const wantsLuggageSign = (
  door: Readonly<{ middle: number; wall: number }>,
) =>
  cardOn(door, suitcaseSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while their bin is full. */
export const fullBinSign = (door: Readonly<{ middle: number; wall: number }>) =>
  cardOn(door, binSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while there is a cobweb over their bed. */
export const cobwebSign = (door: Readonly<{ middle: number; wall: number }>) =>
  cardOn(door, webSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while they wait for clean sheets. */
export const wantsSheetsSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, sheetsSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))

/** The same while they are in the shower, with a green rim, as nobody has to come. */
export const inShowerSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, showerSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x4f8a4c }))

/** The same while somebody who left wants a shoe back that is in there. */
export const wantedShoeSign = (
  door: Readonly<{ middle: number; wall: number }>,
) => cardOn(door, shoeSign({ x: 0, top: 0, z: 0, width: 1.2, rim: 0x2c6484 }))
