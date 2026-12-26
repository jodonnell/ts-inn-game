import * as messages from "@/src/shared/net/messages"
import * as local from "@/src/shared/session/localGame"
import * as menu from "@/src/session/menu"
import * as rooms from "@/src/shared/session/room"
import { innRules as rules } from "@/src/session/innRules"
import * as seats from "@/src/shared/session/seat"
import * as together from "@/src/shared/session/together"
import type { GameState } from "@/src/sim/state"

/*
 * All that runs and sends a game, with the inn as the game, for tests of what the players
 * of the inn see of it.
 */

type Without<F extends (options: never) => unknown> = Omit<
  Parameters<F>[0],
  "rules"
>

export type Answer = messages.Answer<GameState>
export type RoomView = rooms.RoomView<GameState>
export type SavedGame = rooms.SavedGame<GameState>
export type SeatView = seats.SeatView<GameState>

export const stateIn = (message: unknown) => messages.stateIn(message, rules)
export const inputIn = (message: unknown) => messages.inputIn(message, rules)
export const createStateReader = () => messages.createStateReader(rules)

export const createLocalGame = (
  options: Without<typeof local.createLocalGame<GameState>>,
) => local.createLocalGame({ rules, ...options })
export const createHostGame = (
  options: Without<typeof together.createHostGame<GameState>>,
) => together.createHostGame({ rules, ...options })
export const followHost = (
  connection: Parameters<typeof together.followHost>[0],
  options: Omit<Parameters<typeof together.followHost<GameState>>[1], "rules">,
) => together.followHost(connection, { rules, ...options })
export const startSeat = (
  options: Without<typeof seats.startSeat<GameState>>,
) => seats.startSeat({ rules, ...options })
export const hostRoom = (options: Without<typeof rooms.hostRoom<GameState>>) =>
  rooms.hostRoom({ rules, ...options })
export const joinRoom = (options: Without<typeof rooms.joinRoom<GameState>>) =>
  rooms.joinRoom({ rules, ...options })
export const createMenu = (
  options: Without<typeof menu.createMenu> &
    Partial<Parameters<typeof menu.createMenu>[0]>,
) => menu.createMenu({ rules, ...options })
