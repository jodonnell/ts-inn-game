import { isNight } from "@/src/sim/bedtime"
import type { Config } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { payWages } from "@/src/sim/money"
import { openShop, pageOf } from "@/src/sim/report"
import type { Player } from "@/src/sim/state"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import type { WholeState } from "./state"

/*
 * The shop in a game with a town. There is no report before the night that leads to it, so it is
 * open at any hour, at the desk. What is in it is the same: see shop.ts in src/sim.
 */

/** How near one has to be, in tiles. */
const REACH = 1.3

/** Where one stands behind the desk to serve a guest, if the inn has one. */
export const behindDesk = (world: World, config: Config): Place | null => {
  const { rooms, desk } = world
  const piece = rooms[roomAt(world, desk)].furniture.find(
    ({ kind }) => kind === "desk",
  )
  return piece ? { x: desk.x, y: piece.y - config.playerHalfSize - 1 } : null
}

/** Whether E opens it for a player: only if there is nothing else to do there. */
export const canOpenShop = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): boolean => {
  const at = behindDesk(world, config)
  if (!at || findRoom(world, at) !== findRoom(world, player.place)) return false
  const far = Math.hypot(at.x - player.place.x, at.y - player.place.y)
  // Not over the desk
  const isBehind = player.place.y <= at.y + config.playerHalfSize
  if (!isBehind || far > REACH * config.unitsPerTile || isNight(state))
    return false
  const { tap, hold } = interactionsOf(world, state, player, config)
  return !tap && !hold
}

export const withShopOpen = (
  state: WholeState,
  playerId: string,
  config: Config,
): WholeState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === playerId ? openShop(player, config) : player,
  ),
})

/** The player without a page, but for the shop by day. */
const withoutReport = (player: Player): Player => {
  if (player.reads === undefined && player.page === undefined) return player
  if (player.inBed === undefined && pageOf(player) === "shop") return player
  const { reads: _, page: __, ...rest } = player
  void [_, __]
  return rest
}

/**
 * Nobody reads about the day as they go to bed. The staff is paid all the same, which is
 * otherwise done as that is closed.
 */
export const withoutReports = (
  state: WholeState,
  config: Config,
): WholeState => {
  const players = state.players.map(withoutReport)
  if (players.every((each, i) => each === state.players[i])) return state
  return state.players.reduce<WholeState>(
    (now, { inBed }, i) =>
      inBed === undefined || players[i] === state.players[i]
        ? now
        : payWages(now, inBed, config),
    { ...state, players },
  )
}
