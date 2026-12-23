import { minutesAt, playStepAt } from "./clock"
import { withCupTaken } from "./coffee"
import type { Config } from "./config"
import type { GameState } from "./state"
import { bringTo, withWishGranted } from "./wishes"
import type { Fixture, Place, World } from "./world"

/*
 * The coffee that guests ask for on the phone. A player pours a cup at the machine in
 * the lobby, which takes one of those in it, and brings it up to whoever asked. Like
 * towels, cups are kept while they are in hand or lie about, `mostOut` at most. One
 * that goes to a guest or back to the machine is gone.
 */

type Cups = GameState["cups"]

/** The id of each cup that can be about. */
export const cupIdsOf = ({ coffee }: Config): readonly string[] =>
  Array.from({ length: coffee.mostOut }, (_, i) => `cup-${i + 1}`)

/** The id of the cup that a player has in hand, if any. */
const cupOf = (cups: Cups, playerId: string): string | undefined =>
  Object.entries(cups).find(
    ([, at]) => at.kind === "carried" && at.by === playerId,
  )?.[0]

export const hasCup = (
  { cups }: Pick<GameState, "cups">,
  playerId: string,
): boolean => cupOf(cups, playerId) !== undefined

const nextCup = (cups: Cups, config: Config): string | undefined =>
  cupIdsOf(config).find((id) => !Object.hasOwn(cups, id))

/** What a tap at the machine does, with empty hands or with a cup. */
export type MachineTap =
  Readonly<{ kind: "pourCoffee" }> | Readonly<{ kind: "returnCup" }>
export type CupTap =
  | MachineTap
  | Readonly<{ kind: "giveCoffee"; guest: string }>
  | Readonly<{ kind: "leaveCoffee"; guest: string; bed: string }>

/**
 * The coffee machine, if it is in this room, with what a tap there does for a player
 * who has nothing in hand but maybe a cup. One is only poured while it has any, and
 * somebody has asked for one.
 */
export const machineIn = (
  world: World,
  { cups, guests, fixtures }: Pick<GameState, "cups" | "guests" | "fixtures">,
  room: string,
  playerId: string,
  config: Config,
): (Fixture & Readonly<{ tap: MachineTap }>)[] => {
  const machine = world.rooms[room].fixtures.find(
    ({ id }) => id === world.coffee?.machine,
  )
  if (!machine) return []
  if (hasCup({ cups }, playerId))
    return [{ ...machine, tap: { kind: "returnCup" } }]
  const canPour =
    fixtures[machine.id].done &&
    nextCup(cups, config) !== undefined &&
    guests.some(({ wants }) => wants?.what === "coffee")
  return canPour ? [{ ...machine, tap: { kind: "pourCoffee" } }] : []
}

/** What a tap with a cup in hand would do for a guest: see `bringTo`. */
export const serveTapOf = (
  world: World,
  state: Pick<GameState, "guests">,
  place: Place,
  config: Config,
): CupTap | null => {
  const to = bringTo(world, state, place, "coffee", config)
  if (!to) return null
  const { guest, bed } = to
  return bed === undefined
    ? { kind: "giveCoffee", guest }
    : { kind: "leaveCoffee", guest, bed }
}

const withoutCupOf = (cups: Cups, playerId: string): Cups => {
  const held = cupOf(cups, playerId)
  return Object.fromEntries(Object.entries(cups).filter(([id]) => id !== held))
}

/**
 * The state after a player's tap with a cup or for one, in the step after `step`. It
 * changes nothing if someone settled before them has brought one, or taken the last.
 */
export const tapCup = <
  T extends Pick<GameState, "cups" | "guests" | "fixtures">,
>(
  world: World,
  state: T,
  tap: CupTap,
  playerId: string,
  { step, playFrom }: Pick<GameState, "step" | "playFrom">,
  config: Config,
): T => {
  const { cups, guests, fixtures } = state
  if (tap.kind === "pourCoffee") {
    const id = nextCup(cups, config)
    const machine = world.coffee?.machine
    if (id === undefined || machine === undefined || !fixtures[machine].done)
      return state
    return {
      ...state,
      cups: { ...cups, [id]: { kind: "carried", by: playerId } },
      fixtures: {
        ...fixtures,
        [machine]: withCupTaken(fixtures[machine], config),
      },
    }
  }
  if (tap.kind === "returnCup")
    return { ...state, cups: withoutCupOf(cups, playerId) }
  const isWanted = guests.some(
    ({ id, wants }) => id === tap.guest && wants?.what === "coffee",
  )
  if (!isWanted) return state
  const at = Math.floor(
    minutesAt(playStepAt({ step: step + 1, playFrom }), config),
  )
  return {
    ...state,
    cups: withoutCupOf(cups, playerId),
    guests: guests.map((guest) => {
      if (guest.id !== tap.guest) return guest
      const served = withWishGranted(world, guest, step, config)
      const { craving } = served
      return craving
        ? { ...served, craving: { ...craving, level: 0, at } }
        : served
    }),
  }
}
