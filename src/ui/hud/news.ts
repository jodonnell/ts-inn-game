import { frontDoorOf } from "@/src/sim/visitor"
import { openedAt } from "@/src/sim/wind"
import type { Config } from "@/src/sim/config"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { roomAt, type Rect, type World } from "@/src/sim/world"
import type { CheckedOut } from "../words"
import type { Person } from "./places"

/** For how many steps the word for a bite is there. */
const CHOMP_STEPS = 16

export const chompedIn = (
  world: World,
  { players, guests }: GameState,
  inView: readonly string[],
  { goose: { yelpSteps } }: Config,
): Person[] => {
  const isSeen = ({ place }: Player | Guest) =>
    inView.includes(roomAt(world, place))
  return [
    ...players
      .filter(({ bitten }) => bitten && yelpSteps - bitten.left < CHOMP_STEPS)
      .filter(isSeen)
      .map(({ id }) => ({ kind: "player" as const, id })),
    ...guests
      .filter(({ bitten }) => bitten && bitten.steps < CHOMP_STEPS)
      .filter(isSeen)
      .map(({ id }) => ({ kind: "guest" as const, id })),
  ]
}

/** For how many steps the bang is there. */
const BANG_STEPS = 24

/** The front door, just as the wind throws it open. */
export const bangedIn = (
  world: World,
  state: GameState,
  inView: readonly string[],
): Rect | null => {
  const opened = openedAt(state)
  const isNow = opened !== null && state.step - opened < BANG_STEPS
  const isSeen = inView.includes(roomAt(world, world.desk))
  return (isNow && isSeen && frontDoorOf(world)) || null
}

/** How long the news stays that a guest has checked out. */
const CHECKED_OUT_SECONDS = 6

export const checkedOutFor = (
  { guestRooms }: World,
  { payments, step }: GameState,
  { stepsPerSecond }: Config,
): CheckedOut[] =>
  payments
    .filter(
      ({ paidAt }) => step < paidAt + CHECKED_OUT_SECONDS * stepsPerSecond,
    )
    .map(({ room, amount, stars }) => ({
      ...{ room: guestRooms[room].keySlot.label, amount, stars },
    }))

/** The rooms of those who wait at the desk to check out, but for who sees them there. */
export const checkingOutFor = (
  world: World,
  { guests }: GameState,
  inView: readonly string[],
): string[] =>
  guests.flatMap(({ plan, room, place }) =>
    plan === "checkOut" &&
    room !== null &&
    !inView.includes(roomAt(world, place))
      ? [world.guestRooms[room].keySlot.label]
      : [],
  )
