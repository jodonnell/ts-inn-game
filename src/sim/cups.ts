import { timeAfter } from "./clock"
import type { Config } from "./config"
import { heldOf, without, firstFree } from "./loose"
import { withCupBack, withCupTaken } from "./pot"
import { seatWith } from "./seats"
import { replaced, withChanged } from "./shared"
import type { FixtureState, GameState } from "./state"
import { bringTo, withWishGranted } from "./wishes"
import { roomAt, type Fixture, type Place, type World } from "./world"
import { cheerUp, isGladOfCoffee } from "./fedUp"
import { nearestInReach } from "./reach"
import { bodyOf } from "./standing"

/*
 * The coffee that guests ask for on the phone. A player pours a cup at the machine in
 * the lobby, for as long as there are any (see pot.ts), and brings it up to whoever asked.
 * Like towels, cups are kept while they are in hand or lie about, `mostOut` at
 * most: with so many about, the oldest that lies somewhere is the next. One that goes to
 * a guest or back to the machine is gone. What was in it goes back too, if there is room.
 *
 * Who had a coffee in the lobby leaves their empty cup beside their seat, one for each
 * seat at most. A player clears it away to the machine. It can wait: nobody minds it.
 */

type Cups = GameState["cups"]

/** The id of each cup that can be about. */
export const cupIdsOf = ({ coffee }: Config): readonly string[] =>
  Array.from({ length: coffee.mostOut }, (_, i) => `cup-${i + 1}`)

const USED = "used-"
/** The id of the empty cup that who sat in a seat leaves. */
export const usedCupIdOf = (seat: string) => `${USED}${seat}`
export const isUsedCup = (id: string): boolean => id.startsWith(USED)

/** The id of the cup that a player has in hand, full or empty, if any. */
const cupOf = (cups: Cups, playerId: string): string | undefined =>
  heldOf(cups, playerId)?.[0]

/** Whether a player has a cup of coffee in hand to bring somebody. */
export const hasCup = (
  { cups }: Pick<GameState, "cups">,
  playerId: string,
): boolean => {
  const id = cupOf(cups, playerId)
  return id !== undefined && !isUsedCup(id)
}

/** The cups after a step, with those of guests who have drunk up in their seats. */
export const withCupsLeft = (
  world: World,
  before: GameState["guests"],
  { cups, guests }: Pick<GameState, "cups" | "guests">,
  { coffee: { cupSize } }: Config,
): Cups =>
  before.reduce((all, { id, plan, cup, seat: seatId }) => {
    const seat = seatWith(world, seatId)
    const after = guests.find((guest) => guest.id === id)
    if (plan !== "sit" || cup === undefined || !seat) return all
    const used = usedCupIdOf(seat.id)
    if (!after || after.cup !== undefined || Object.hasOwn(all, used))
      return all
    const { x, y } = seat.beside
    return {
      ...all,
      [used]: {
        kind: "floor",
        x: x - cupSize.width / 2,
        y: y - cupSize.height / 2,
      },
    }
  }, cups)

/** The id of the next cup. There is none only while players hold them all. */
const nextCup = (cups: Cups, config: Config): string | undefined =>
  firstFree(cupIdsOf(config), cups) ??
  Object.keys(cups).find((id) => !isUsedCup(id) && cups[id].kind === "floor")

/** What a tap at the machine does, with empty hands or with a cup. */
export type MachineTap =
  Readonly<{ kind: "pourCoffee" }> | Readonly<{ kind: "returnCup" }>
export type CupTap =
  | MachineTap
  | Readonly<{ kind: "giveCoffee"; guest: string }>
  | Readonly<{ kind: "leaveCoffee"; guest: string; bed: string }>

/**
 * The coffee machine, if it is in this room, with what a tap there does for a player
 * who has nothing in hand but maybe a cup. One can be poured whenever there is coffee.
 */
export const machineIn = (
  world: World,
  { cups, fixtures }: Pick<GameState, "cups" | "fixtures">,
  room: string,
  playerId: string,
  config: Config,
): (Fixture & Readonly<{ tap: MachineTap }>)[] => {
  const machine = world.rooms[room].fixtures.find(
    ({ id }) => id === world.coffee?.machine,
  )
  if (!machine) return []
  if (cupOf(cups, playerId) !== undefined)
    return [{ ...machine, tap: { kind: "returnCup" } }]
  const canPour =
    fixtures[machine.id].done && nextCup(cups, config) !== undefined
  return canPour ? [{ ...machine, tap: { kind: "pourCoffee" } }] : []
}

/** What a tap with a cup in hand would do for a guest: see `bringTo`. */
export const serveTapOf = (
  world: World,
  state: Pick<GameState, "guests" | "step" | "playFrom" | "troubles">,
  place: Place,
  config: Config,
): CupTap | null => {
  const to = bringTo(world, state, place, "coffee", config)
  if (!to) {
    const glad = state.guests
      .filter((guest) => isGladOfCoffee(guest, state, config))
      .filter((guest) => roomAt(world, guest.place) === roomAt(world, place))
      .map((guest) => ({ ...bodyOf(guest, config), id: guest.id }))
    const near = nearestInReach(place, glad, config)
    return near ? { kind: "giveCoffee", guest: near.id } : null
  }
  const { guest, bed } = to
  return bed === undefined
    ? { kind: "giveCoffee", guest }
    : { kind: "leaveCoffee", guest, bed }
}

const withoutCupOf = (cups: Cups, playerId: string): Cups =>
  without(cups, cupOf(cups, playerId))

type Tapped = Pick<GameState, "cups" | "guests" | "fixtures" | "innOwns">

/** The same with something done to the coffee machine. */
const withMachine = <T extends Tapped>(
  { coffee }: World,
  state: T,
  change: (machine: FixtureState) => FixtureState,
): T => ({
  ...state,
  fixtures: {
    ...state.fixtures,
    [coffee!.machine]: change(state.fixtures[coffee!.machine]),
  },
})

/**
 * The state after a player's tap with a cup or for one, in the step after `step`. It
 * changes nothing if someone settled before them has brought one, or taken the last.
 */
export const tapCup = <T extends Tapped>(
  world: World,
  state: T,
  tap: CupTap,
  playerId: string,
  before: Pick<GameState, "step" | "playFrom" | "troubles">,
  config: Config,
): T => {
  const { step } = before
  const { cups, guests } = state
  if (tap.kind === "pourCoffee") {
    const id = nextCup(cups, config)
    const machine = world.coffee && state.fixtures[world.coffee.machine]
    if (id === undefined || !machine?.done) return state
    return {
      ...withMachine(world, state, withCupTaken),
      cups: { ...without(cups, id), [id]: { kind: "carried", by: playerId } },
    }
  }
  if (tap.kind === "returnCup") {
    const back = { ...state, cups: withoutCupOf(cups, playerId) }
    return hasCup(state, playerId)
      ? withMachine(world, back, (machine) =>
          withCupBack(machine, state, config),
        )
      : back
  }
  const now = timeAfter(before, config)
  const cheered = guests.find(
    (guest) => guest.id === tap.guest && isGladOfCoffee(guest, before, config),
  )
  if (cheered)
    return {
      ...state,
      cups: withoutCupOf(cups, playerId),
      guests: replaced(guests, cheered, cheerUp(cheered, before, now, config)),
    }
  const isWanted = guests.some(
    ({ id, wants }) => id === tap.guest && wants?.what === "coffee",
  )
  if (!isWanted) return state
  const at = Math.floor(now)
  return {
    ...state,
    cups: withoutCupOf(cups, playerId),
    guests: withChanged(guests, tap.guest, (guest) => {
      const served = withWishGranted(world, guest, step, config)
      const { craving } = served
      return craving
        ? { ...served, craving: { ...craving, level: 0, at } }
        : served
    }),
  }
}
