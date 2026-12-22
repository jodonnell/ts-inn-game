import type { Config } from "./config"
import { isStuck } from "./walking"
import type { Furniture, Place, RoomMap, World } from "./world"

/*
 * Where guests can sit down in the lobby: worked out from the furniture that is
 * there, once, as the world is built.
 */

type Facing = "south" | "east" | "north"

export type Seat = Readonly<{
  /** Its kind, and which of that kind it is. */
  id: string
  kind: "settee" | "armchair" | "games"
  /** Where who sits there is, and which way they look. */
  down: Place
  facing: Facing
  /** Where they sit down from, and stand once they have got up. */
  beside: Place
}>

type Sat = Pick<Seat, "down" | "facing" | "beside">

/** The seats of a piece of furniture, if it has any. */
const seatsOf = (
  { kind, x, y, width, height }: Furniture,
  off: number,
  { unitsPerTile: tile }: Config,
): readonly Sat[] => {
  const middle = y + height / 2
  switch (kind) {
    // A bit off the middle of its front, as it may stand along a wall
    case "armchair":
      return [
        {
          ...{ down: { x: x + width / 2, y: middle }, facing: "east" },
          beside: { x: x + width + off, y: middle - 1 },
        },
      ]
    // From its two ends, as a table stands close in front of it
    case "settee":
      return [
        { across: x + width / 4, side: x - off },
        { across: x + (3 * width) / 4, side: x + width + off },
      ].map(({ across, side }) => ({
        ...{ down: { x: across, y: middle }, facing: "south" },
        beside: { x: side, y: middle },
      }))
    // A chair at both ends, with the table before it: so from the open side
    case "games":
      return ([y + tile / 2, y + height - tile / 2] as const).map(
        (at, index) => ({
          down: { x: x + width / 2, y: at },
          facing: index === 0 ? "south" : "north",
          beside: { x: x - off, y: at },
        }),
      )
    default:
      return []
  }
}

/** The seat with this id, if there is one. */
export const seatWith = (
  { seats }: World,
  id: string | undefined,
): Seat | undefined => seats.find((seat) => seat.id === id)

/** All seats of a room that one can stand beside. */
export const seatsIn = (room: RoomMap, config: Config): readonly Seat[] => {
  const off = config.playerHalfSize + 1
  const counted = new Map<Furniture["kind"], number>()
  return room.furniture.flatMap((piece) =>
    seatsOf(piece, off, config).flatMap((sat): Seat[] => {
      const number = (counted.get(piece.kind) ?? 0) + 1
      counted.set(piece.kind, number)
      const kind = piece.kind as Seat["kind"]
      return isStuck(sat.beside, room, config)
        ? []
        : [{ id: `${kind}-${number}`, kind, ...sat }]
    }),
  )
}
