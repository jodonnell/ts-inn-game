import { bedOf, beforeUpset, isAsleep, isInBed } from "./beds"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isHoldingOut } from "./holdingOut"
import { isBothered } from "./mice"
import { isInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Want } from "./state"
import { roomAt, type Place, type World } from "./world"
import { withoutSaid } from "./speech"
import { bodyOf } from "./standing"

/*
 * What guests have asked for on the phone, from then until it is done: a towel, a
 * coffee or clean sheets are brought to them (see towels.ts, cups.ts and linen.ts), a blocked toilet is worked on (see
 * toilets.ts), and a bin is emptied or a cobweb swept (see
 * roomWishes.ts). Either way they thank whoever did it, and mind if it took too long.
 */

/** What they say once it is done, in time or late. */
const THANKS = {
  towel: { inTime: "getsTowel", late: "getsTowelLate" },
  toilet: { inTime: "toiletWorks", late: "toiletWorksLate" },
  coffee: { inTime: "getsCoffee", late: "getsCoffeeLate" },
  bin: { inTime: "getsBinEmptied", late: "getsBinEmptiedLate" },
  cobweb: { inTime: "getsCobwebSwept", late: "getsCobwebSweptLate" },
  sheets: { inTime: "getsSheets", late: "getsSheetsLate" },
} as const satisfies Record<Want, Record<"inTime" | "late", LineId>>
const ALL_THANKS: readonly LineId[] = Object.values(THANKS).flatMap(
  ({ inTime, late }) => [inTime, late],
)

/** Whether a guest is in the room they have, and could be handed something. */
const isUpIn = (world: World, guest: Guest, room: string): boolean =>
  roomAt(world, guest.place) === room && !isAsleep(guest)

/**
 * Who something can be brought to in a room: everyone there who wants it, also
 * while they sleep or are out, those who could be handed it, who it can only be left
 * for, and the bed that it is brought to: for them, or for who is awake in it.
 */
export const wantingIn = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  room: string,
  what: Want,
) => {
  const wanting = guests.filter(
    (guest) => guest.room === room && guest.wants?.what === what,
  )
  const up = wanting.filter((guest) => isUpIn(world, guest, room))
  const leftFor = wanting.find((guest) => !up.includes(guest))
  const isAtBed = leftFor !== undefined || up.some(isInBed)
  return { up, leftFor, bed: isAtBed ? bedOf(world, room) : undefined }
}

/**
 * Who of the room one is in gets what they want from here: it is handed to them, or
 * left at their bed while they sleep or are out, so it can always be brought. Who is
 * up in the room gets it in their hands, and not at the bed.
 */
export const bringTo = (
  world: World,
  state: Pick<GameState, "guests">,
  place: Place,
  what: Want,
  config: Config,
): Readonly<{ guest: string; bed?: string }> | null => {
  const { up, leftFor, bed } = wantingIn(
    ...([world, state, roomAt(world, place), what] as const),
  )
  const isByBed = bed !== undefined && isInReach(place, bed, config)
  const near = up.find(
    (guest) =>
      (isByBed && isInBed(guest)) ||
      isInReach(place, bodyOf(guest, config), config),
  )
  if (near) return { guest: near.id }
  return isByBed && leftFor ? { guest: leftFor.id, bed: bed.id } : null
}

/**
 * Whether what a guest wants has taken too long by this step. Who won't leave without it
 * has all day.
 */
export const isLate = (
  { wants, wontLeave }: Pick<Guest, "wants" | "wontLeave">,
  step: number,
  config: Config,
): boolean =>
  wants !== undefined &&
  !isHoldingOut({ wontLeave }) &&
  step >= wants.since + stepsIn(config.phone.lateAfter, config)

/**
 * A guest who gets what they want in the step after this one. They thank whoever
 * did it if they are there and at ease, but coolly if it is late. Who was angry at
 * somebody who walked in is at ease again with it.
 */
export const withWishGranted = (
  world: World,
  asked: Guest,
  step: number,
  config: Config,
): Guest => {
  const { wants, promised, ...others } = asked
  // What the night porter has promised besides is next.
  const guest: Guest = {
    ...others,
    ...(promised && { wants: { what: promised, since: step + 1 } }),
  }
  const { room } = guest
  const doing = beforeUpset(guest.doing)
  const isThere = room !== null && isUpIn(world, guest, room)
  if (!wants || !isThere || isBothered(doing)) return guest
  const line =
    THANKS[wants.what][isLate(asked, step, config) ? "late" : "inTime"]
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
      const { lateWish } = guest
      if (!lateWish && isLate(guest, step, config))
        return { ...guest, lateWish: true }
      return withoutSaid(guest, ALL_THANKS, step, config)
    }),
  )
