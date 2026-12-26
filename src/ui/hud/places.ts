import type { CleanerId } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { CHEF, LYLE } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import { INSPECTOR } from "@/src/sim/inspector"
import type { GameState } from "@/src/sim/state"
import { VISITOR } from "@/src/sim/ending"
import { VALUER } from "@/src/sim/valuer"
import type { Place, Rect, World } from "@/src/sim/world"
import type { RoomName } from "../words"

/** Someone in the inn. */
export type Person = Readonly<{
  kind:
    | "player"
    | "guest"
    | "maid"
    | "handyman"
    | "cleaner"
    | "chef"
    | "valuer"
    | "inspector"
    | "rider"
  id: string
}>

/** The same, or one of those in a snowball fight. */
export type Somebody = Person | Readonly<{ kind: "fighter"; id: string }>

export const SALLY_THERE = { kind: "maid", id: SALLY } as const
export const PARROT_THERE = { kind: "parrot", id: "parrot" } as const
export const CHEF_THERE = { kind: "chef", id: CHEF } as const
export const LYLE_THERE = { kind: "handyman", id: LYLE } as const

/** Who is talked to, as somebody in the picture. */
export const talkerOf = (
  id: string,
):
  | typeof SALLY_THERE
  | typeof LYLE_THERE
  | Readonly<{ kind: "guest"; id: string }> =>
  [SALLY_THERE, LYLE_THERE].find((each) => each.id === id) ?? {
    ...{ kind: "guest", id },
  }
/** The one whom the bank sends: see valuer.ts. */
export const VALUER_THERE = { kind: "valuer", id: VALUER } as const
/** The health inspector: see inspector.ts. */
export const INSPECTOR_THERE = { kind: "inspector", id: INSPECTOR } as const
/** Who has reserved a room: see visitor.ts. */
export const VISITOR_THERE = { kind: "visitor", id: VISITOR } as const

/** Where someone is, or nowhere if they aren't in the game or at the inn. */
export const placeOf = (
  {
    players,
    guests,
    maid,
    handyman,
    cleaners,
    chef,
    valuer,
    inspector,
    bus,
    snowFight,
  }: GameState,
  { kind, id }: Somebody,
): Place | undefined =>
  ({
    maid: maid.here?.place,
    handyman: handyman?.here?.place,
    cleaner: cleaners?.[id as CleanerId]?.here?.place,
    chef: chef?.here?.place,
    valuer: valuer?.here?.place,
    inspector: inspector?.place,
    player: players.find((each) => each.id === id)?.place,
    guest: guests.find((each) => each.id === id)?.place,
    rider: bus?.riders.find((each) => each.id === id)?.place,
    fighter: snowFight?.fighters.find((each) => each.id === id)?.place,
  })[kind]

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
