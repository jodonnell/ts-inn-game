import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { LYLE } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import type { GameState } from "@/src/sim/state"
import { VISITOR } from "@/src/sim/ending"
import type { Place, Rect, World } from "@/src/sim/world"
import type { RoomName } from "../words"

/** Someone in the inn. */
export type Person = Readonly<{
  kind: "player" | "guest" | "maid" | "handyman"
  id: string
}>

/** The same, or one of those in a snowball fight. */
export type Somebody = Person | Readonly<{ kind: "fighter"; id: string }>

export const SALLY_THERE = { kind: "maid", id: SALLY } as const
export const PARROT_THERE = { kind: "parrot", id: "parrot" } as const
export const LYLE_THERE = { kind: "handyman", id: LYLE } as const
/** Who has reserved a room: see visitor.ts. */
export const VISITOR_THERE = { kind: "visitor", id: VISITOR } as const

/** Where someone is, or nowhere if they aren't in the game or at the inn. */
export const placeOf = (
  { players, guests, maid, handyman, snowFight }: GameState,
  { kind, id }: Somebody,
): Place | undefined =>
  kind === "maid"
    ? maid.here?.place
    : kind === "handyman"
      ? handyman?.here?.place
      : {
          player: players,
          guest: guests,
          fighter: snowFight?.fighters ?? [],
        }[kind].find((each) => each.id === id)?.place

/** Whether a place is in a room that the player sees into. */
export type IsSeen = (place: Place) => boolean

export const areaOf = ({ x, y, width, height }: Rect): Rect => ({
  x,
  y,
  width,
  height,
})

/** What a guest room is called, by its number. */
export const numberOf = ({ guestRooms }: World, room: string) =>
  guestRooms[room].keySlot.label

export const nameOf = (world: World, room: string): RoomName => ({
  room: numberOf(world, room),
  isMaster: room === MASTER_BEDROOM,
})
