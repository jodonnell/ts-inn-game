import { chestDoes, isPutting, partedWith } from "@/src/outside/town/sim/chest"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { inputOf, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import type { Config } from "@/src/sim/config"
import type { World } from "@/src/sim/world"
import type { Player } from "@/src/sim/state"
import type { RescuedId } from "@/src/outside/town/sim/place"
import { madeFor, offersOf } from "./bench"
import { FAR, isStillBuying, isWithin, paidFor } from "./selling"
import type { Look, WholeState } from "./state"
import { isAtStove, withPicked } from "./stove"
import { isAtChest, storeOf, withStore } from "./storeroom"

/* What players do while they have a window open at the inn: that of the chest, of who buys, of who makes something, or of the stove. */

/** With somebody at the open chest from this step on. */
export const opened = (
  state: WholeState,
  id: string,
  /** They are at none, but at who buys or makes things, or at the stove. */
  at: Pick<Look, "buyer" | "maker" | "stove"> = {},
): WholeState => {
  const town = state.town!
  const look: Look = { since: state.step, ...at }
  const looks = { ...town.looks, [id]: look }
  return { ...state, town: { ...town, looks } }
}

/** Whether who makes things is still there and has anything for this player. */
const isStillMaking = (
  world: World,
  state: WholeState,
  player: Player,
  maker: RescuedId,
  config: Config,
): boolean => {
  const place = state.town!.residents[maker]?.place
  return (
    place !== undefined &&
    isWithin(world, player, { place }, FAR, config) &&
    offersOf(world, state, player.id, config, maker).length > 0
  )
}

const isWalking = ({ moveX, moveY }: PlayerInput) => moveX !== 0 || moveY !== 0

/**
 * What somebody does with what lies there: sorts it, puts it away at the chest, sells
 * it or throws it away.
 */
const chosen = (
  world: World,
  state: WholeState,
  id: string,
  { since, buyer, maker, stove }: Look,
  choice: string,
  config: Config,
): WholeState => {
  // Whoever presses twice to open it hasn't bought or sold anything yet.
  const isSettling = state.step - since <= NIGHT.settles
  if (stove) return isSettling ? state : withPicked(state, choice, config)
  if (maker)
    return isSettling ? state : madeFor(world, state, id, maker, choice, config)
  const town = state.town!
  const store = storeOf(
    town,
    state.players.map((each) => each.id),
  )
  if (buyer === undefined || !isPutting(choice)) {
    const next = chestDoes(store, id, choice)
    if (next !== store) return { ...state, town: withStore(town, next) }
  }
  if (isSettling) return state
  const parted = partedWith(store, id, choice)
  if (!parted) return state
  const { how, what, left } = parted
  const next = { ...state, town: withStore(town, left) }
  if (how === "trash") return next
  return buyer === undefined ? state : paidFor(next, what, config)
}

/**
 * What those do who have the chest open, one after another, and what they do besides, which is
 * nothing. It closes for who walks off, as what one searches outside does, and once the guest
 * does whom they sell to.
 */
export const stepChest = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  config: Config,
): Readonly<{ state: WholeState; inputs: Inputs }> => {
  const { looks: before } = state.town ?? {}
  if (!before) return { state, inputs }
  let now = state
  const looks: Record<string, Look> = {}
  const others: Record<string, PlayerInput> = { ...inputs }
  for (const player of state.players) {
    const { id, place, inBed } = player
    const look = before[id]
    if (!look) continue
    const input = inputOf(inputs, id)
    const walks = isWalking(input)
    const isSettling = !look.stands && state.step - look.since <= NIGHT.settles
    others[id] = {
      ...{ ...input, moveX: 0, moveY: 0, choice: null },
      ...{ interactPressed: false, interactHeld: false },
    }
    if (input.choice === "leave") continue
    const isThere = look.stove
      ? isAtStove(world, state, player, config)
      : look.maker
        ? isStillMaking(world, state, player, look.maker, config)
        : look.buyer === undefined
          ? isAtChest(world, place, config)
          : isStillBuying(world, state, player, look.buyer, config)
    const goes =
      input.away !== undefined ||
      inBed !== undefined ||
      !isThere ||
      (walks && !isSettling)
    if (goes) {
      others[id] = input
      continue
    }
    if (input.choice !== null)
      now = chosen(world, now, id, look, input.choice, config)
    // Who is told something about it listens.
    if (now.town!.talks[id]) continue
    looks[id] = walks || look.stands ? look : { ...look, stands: true }
  }
  const { looks: _, ...rest } = now.town!
  void _
  const isAny = Object.keys(looks).length > 0
  return {
    state: { ...now, town: { ...rest, ...(isAny && { looks }) } },
    inputs: others,
  }
}
