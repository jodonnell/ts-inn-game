import { goesTo, isAtHome, luggageToBringIn } from "./bringing"
import { todayOf } from "./clock"
import type { Config } from "./config"
import { isHeldBy, type Carriables } from "./loose"
import { allCarriedBy, leftAt, luggageIn, type Lying } from "./litter"
import { luggageKindOf, luggageSizeOf } from "./luggage"
import { isMorningAfter } from "./morningAfter"
import { isInReach, isWithin, nearestInReach } from "./reach"
import type { Cart, GameState, Player } from "./state"
import { isStuckIn } from "./walking"
import {
  findRoom,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The luggage cart. One player pushes it, with both hands, and it goes where they go: so it
 * gets through every door that they do. It stays where it is left, and is in nobody's way:
 * people walk through it, as they do through each other. So it can't shut anybody in, nor
 * keep a door shut.
 *
 * Who pushes it past luggage puts it on the cart, a piece with each press, and in the room
 * that one goes to they take it off again.
 */

/** What a tap does with the cart, or with luggage on it or for it. */
export type CartTap =
  | Readonly<{ kind: "takeCart" }>
  | Readonly<{ kind: "leaveCart" }>
  | Readonly<{ kind: "loadCart"; id: string }>
  | Readonly<{ kind: "unload"; id: string }>

type HasCart = Pick<GameState, "cart">

/** The cart where it stands as a game starts, if the inn has one. */
export const cartAtHome = ({ cart }: World, config: Config): Cart | null =>
  cart ? standingAt(middleOf(cart), config) : null

const standingAt = ({ x, y }: Place, { luggage }: Config): Cart => {
  const { width, height } = luggage.cart.size
  return { kind: "floor", x: x - width / 2, y: y - height / 2 }
}

/** What the cart takes up on the floor, or null while somebody pushes it. */
export const cartOnFloor = (
  { cart }: HasCart,
  { luggage }: Config,
): Rect | null => {
  if (cart?.kind !== "floor") return null
  const { x, y } = cart
  return { x, y, ...luggage.cart.size }
}

/** Whether a player pushes the cart. */
export const hasCart = ({ cart }: HasCart, playerId: string): boolean =>
  cart !== null && isHeldBy(cart, playerId)

/** The ids of the luggage on the cart. */
export const onCart = ({ luggage }: Pick<GameState, "luggage">): string[] =>
  Object.keys(luggage).filter((id) => luggage[id].kind === "onCart")

const isFull = (state: Pick<GameState, "luggage">, { luggage }: Config) =>
  onCart(state).length >= luggage.cart.holds

/**
 * What a tap does near the cart for a player with empty hands: nothing on the first day,
 * and until the children who sleep all over the lobby after it have gone.
 */
export const cartToTakeIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): (Rect & Readonly<{ tap: CartTap }>)[] => {
  const cart = cartOnFloor(state, config)
  if (!cart || roomAt(world, middleOf(cart)) !== room) return []
  if (todayOf(state, config) < config.luggage.fromDay) return []
  if (isMorningAfter(world, state, config)) return []
  return [{ ...cart, tap: { kind: "takeCart" } }]
}

/** What a tap does with luggage in hand by the cart, unless it is in its room already. */
export const cartForHeld = (
  world: World,
  state: GameState,
  id: string,
  room: string,
  config: Config,
): (Rect & Readonly<{ tap: CartTap }>)[] => {
  const cart = cartOnFloor(state, config)
  const home = goesTo(world, state, id)
  const isThere = home !== null && isAtHome(world, room, home)
  if (!cart || !Object.hasOwn(state.luggage, id) || isThere) return []
  if (roomAt(world, middleOf(cart)) !== room || isFull(state, config)) return []
  return [{ ...cart, tap: { kind: "loadCart", id } }]
}

/** The luggage on the cart that goes to this room. */
const toUnloadIn = (world: World, state: GameState, room: string) =>
  onCart(state).find((id) => {
    const home = goesTo(world, state, id)
    return home !== null && isAtHome(world, room, home)
  })

/** The luggage that who pushes the cart could put on it from here. */
export const luggageToLoad = (
  world: World,
  state: GameState,
  { place }: Pick<Player, "place">,
  config: Config,
): Lying | undefined =>
  isFull(state, config)
    ? undefined
    : nearestInReach(
        place,
        luggageToBringIn(world, state, roomAt(world, place), config),
        config,
      )

/** What a tap of who pushes the cart does with luggage here, if anything. */
export const pushingTapOf = (
  world: World,
  state: GameState,
  player: Pick<Player, "place">,
  config: Config,
): CartTap | null => {
  const id = toUnloadIn(world, state, roomAt(world, player.place))
  if (id !== undefined) return { kind: "unload", id }
  const piece = luggageToLoad(world, state, player, config)
  return piece ? { kind: "loadCart", id: piece.id } : null
}

/** Whether somebody could stand here, in the same room as there, where all can be reached. */
const isFreeFrom = (
  world: World,
  { doors, junk }: Pick<GameState, "doors" | "junk">,
  from: Place,
  place: Place,
  config: Config,
): boolean =>
  findRoom(world, place) === roomAt(world, from) &&
  !(world.counter && isWithin(place, world.counter.behind)) &&
  !isStuckIn(world, doors, place, config, junk)

/**
 * The cart once a player has let go of it, if they had it: right before them, or where they
 * stand if there is no room for it.
 */
export const cartLeftBy = (
  world: World,
  { cart, ...inWay }: Pick<GameState, "cart" | "doors" | "junk">,
  { id, place }: Pick<Player, "id" | "place">,
  config: Config,
): Cart | null => {
  if (cart?.kind !== "carried" || cart.by !== id) return cart
  const from = leftAt(world, place)
  const { x, y } = cart.ahead
  const isAslant = x !== 0 && y !== 0
  const far = Math.round(
    config.luggage.cart.ahead * (isAslant ? Math.SQRT1_2 : 1),
  )
  const before = { x: from.x + x * far, y: from.y + y * far }
  const isFree = isFreeFrom(world, inWay, from, before, config)
  return standingAt(isFree ? before : from, config)
}

/** Where a piece is put down beside who takes it off the cart: clear of others, if it can be. */
const placeBeside = (
  world: World,
  state: Pick<GameState, "luggage" | "doors" | "junk">,
  id: string,
  place: Place,
  config: Config,
) => {
  const { width, height } = luggageSizeOf(id, config)
  const tile = config.unitsPerTile
  const room = roomAt(world, place)
  const others = luggageIn(world, state, room, config)
  const spots = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].map(([right, down]) => ({
    x: place.x + right * tile,
    y: place.y + down * tile,
  }))
  const cornerOf = ({ x, y }: Place) => ({
    x: x - Math.floor(width / 2),
    y: y - Math.floor(height / 2),
  })
  const best = spots.find(
    (spot) =>
      (spot === spots[0] || isFreeFrom(world, state, place, spot, config)) &&
      !others.some((other) =>
        isOverlapping({ ...cornerOf(spot), width, height }, other),
      ),
  )
  return { kind: "floor", ...cornerOf(best ?? place) } as const
}

/**
 * The cart and the luggage after a player's tap. It changes nothing if someone whose tap
 * was settled before it has left it nothing to do.
 */
export const tapCart = <
  T extends Carriables & Pick<GameState, "cart" | "guests" | "doors" | "junk">,
>(
  world: World,
  state: T,
  tap: CartTap,
  { id: playerId, place }: Pick<Player, "id" | "place">,
  config: Config,
): T => {
  const { cart, luggage } = state
  const isPushing = hasCart(state, playerId)
  switch (tap.kind) {
    case "takeCart": {
      if (cart?.kind !== "floor") return state
      if (allCarriedBy(state, playerId).length > 0) return state
      const ahead = { x: 0, y: 0 } as const
      return { ...state, cart: { kind: "carried", by: playerId, ahead } }
    }
    case "leaveCart":
      return {
        ...state,
        cart: cartLeftBy(world, state, { id: playerId, place }, config),
      }
    case "loadCart": {
      const at = Object.hasOwn(luggage, tap.id) ? luggage[tap.id] : undefined
      const canLoad = isPushing
        ? at?.kind === "floor"
        : cart?.kind === "floor" &&
          at !== undefined &&
          isHeldBy(at, playerId) &&
          isInReach(place, cartOnFloor(state, config)!, config)
      if (!canLoad || isFull(state, config)) return state
      return { ...state, luggage: { ...luggage, [tap.id]: { kind: "onCart" } } }
    }
    case "unload": {
      const isOn =
        Object.hasOwn(luggage, tap.id) && luggage[tap.id].kind === "onCart"
      if (!isPushing || !isOn) return state
      const down = placeBeside(world, state, tap.id, place, config)
      return { ...state, luggage: { ...luggage, [tap.id]: down } }
    }
  }
}

/** The cart after a step, which is before who pushes it, as they walk. */
export const turnCart = (
  before: GameState["players"],
  { cart, players }: Pick<GameState, "cart" | "players">,
): Cart | null => {
  if (cart?.kind !== "carried") return cart
  const [was, is] = [before, players].map((all) =>
    all.find(({ id }) => id === cart.by),
  )
  if (!was || !is) return cart
  const x = Math.sign(is.place.x - was.place.x) as -1 | 0 | 1
  const y = Math.sign(is.place.y - was.place.y) as -1 | 0 | 1
  const isSame = x === cart.ahead.x && y === cart.ahead.y
  return (x === 0 && y === 0) || isSame ? cart : { ...cart, ahead: { x, y } }
}

/** What each piece on the cart is, for how it is drawn. */
export const kindsOnCart = (state: Pick<GameState, "luggage">) =>
  onCart(state).map((id) => ({ id, kind: luggageKindOf(id) }))
