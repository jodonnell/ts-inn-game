import { beforeUpset, isAsleep } from "./beds"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isBothered } from "./phone"
import { shared } from "./shared"
import type { GameState, Guest, Want, Wish } from "./state"
import { isSaidBy } from "./talking"
import { roomAt, type World } from "./world"

/*
 * What guests have asked for on the phone, from then until it is done: a towel is
 * brought to them (see towels.ts), and a blocked toilet is worked on (see
 * toilets.ts). Either way they thank whoever did it, and mind if it took too long.
 */

/** What they say once it is done, in time or late. */
const THANKS = {
  towel: { inTime: "getsTowel", late: "getsTowelLate" },
  toilet: { inTime: "toiletWorks", late: "toiletWorksLate" },
} as const satisfies Record<Want, Record<"inTime" | "late", LineId>>
const ALL_THANKS: readonly LineId[] = Object.values(THANKS).flatMap(
  ({ inTime, late }) => [inTime, late],
)

/** Whether a guest is in the room they have, and could be handed something. */
export const isUpIn = (world: World, guest: Guest, room: string): boolean =>
  roomAt(world, guest.place) === room && !isAsleep(guest)

/** Whether what a guest wants has taken too long by this step. */
export const isLate = (
  { since }: Wish,
  step: number,
  config: Config,
): boolean => step >= since + stepsIn(config.phone.lateAfter, config)

/**
 * A guest who gets what they want in the step after this one. They thank whoever
 * did it if they are there and at ease, but coolly if it is late. Who was angry at
 * somebody who walked in is at ease again with it.
 */
export const withWishGranted = (
  world: World,
  { wants, ...guest }: Guest,
  step: number,
  config: Config,
): Guest => {
  const { room } = guest
  const doing = beforeUpset(guest.doing)
  const isThere = room !== null && isUpIn(world, guest, room)
  if (!wants || !isThere || isBothered(doing)) return guest
  const line =
    THANKS[wants.what][isLate(wants, step, config) ? "late" : "inTime"]
  return {
    ...guest,
    ...(doing && { doing }),
    says: { line, since: step + 1 },
  }
}

/**
 * The guests by this step: those for whom what they want is late by now, and those
 * whose thanks are said.
 */
export const stepWishes = (
  { step, guests }: Pick<GameState, "step" | "guests">,
  config: Config,
): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest): Guest => {
      const { says, ...silent } = guest
      const { wants, lateWish } = guest
      if (wants && !lateWish && isLate(wants, step, config))
        return { ...guest, lateWish: true }
      const isThanks = says !== undefined && ALL_THANKS.includes(says.line)
      return isThanks && isSaidBy(says, step, config) ? silent : guest
    }),
  )
