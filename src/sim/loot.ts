import type { Config } from "./config"
import type { Guest, Laundry, Loot } from "./state"
import { middleOf, type Furniture, type Place, type World } from "./world"

/*
 * What a guest takes who is a thief, where each of it is to be had, and what of it is
 * seen in their hands. When they go for it is in thief.ts.
 */

export type { Loot } from "./state"

export const NO_LOOT: Readonly<Record<Loot, number>> = {
  ...{ towel: 0, sheets: 0, mug: 0 },
}
/** In the order in which they take them. */
export const LOOTS: readonly Loot[] = ["towel", "mug", "sheets"]

const SHELVES = {
  ...{ towel: "towels", sheets: "linens" },
} as const satisfies Partial<Record<Loot, Furniture["kind"]>>

/** Where somebody stands to take it, if the inn has any. */
export const spotFor = (
  { rooms, coffee }: World,
  loot: Loot,
  { playerHalfSize }: Config,
): Place | undefined => {
  if (loot === "mug") return coffee?.beside
  const shelf = Object.values(rooms)
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === SHELVES[loot])
  return (
    shelf && {
      x: Math.round(middleOf(shelf).x),
      y: shelf.y + shelf.height + playerHalfSize + 1,
    }
  )
}

type Thieving = Pick<Guest, "thief">

/** All of the inn that somebody has: in their room, and in hand. */
export const lootOf = ({ thief }: Thieving): Readonly<Record<Loot, number>> => {
  if (!thief) return NO_LOOT
  const { took, carries } = thief
  return carries ? { ...took, [carries]: took[carries] + 1 } : took
}

export const hasLoot = (guest: Thieving): boolean =>
  LOOTS.some((loot) => lootOf(guest)[loot] > 0)

/**
 * What of it is in their hands, for all to see: what they have just taken, and once they
 * leave for good, the first of all that they have.
 */
export const lootInHand = (
  guest: Pick<Guest, "thief" | "plan">,
): Loot | undefined => {
  const { thief, plan } = guest
  if (thief?.carries) return thief.carries
  const isLeaving =
    plan === "bringKey" || plan === "checkOut" || plan === "leave"
  return isLeaving ? LOOTS.find((loot) => lootOf(guest)[loot] > 0) : undefined
}

/** The laundry with all that somebody has back on its shelves. */
export const returned = (laundry: Laundry, guest: Thieving): Laundry => {
  const { towel, sheets } = lootOf(guest)
  return {
    ...laundry,
    towels: laundry.towels + towel,
    sheets: laundry.sheets + sheets,
  }
}
