// @vitest-environment jsdom
import { expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { goOut } from "@/src/game/sim/leaving"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { swapPlayers } from "@/src/save/swap"
import { innWorld } from "@/src/sim/rooms"
import { openMenu, pass, roomIn, stops } from "../../session/openedMenu"

/* A game with a town is saved as it is played, and gone on with, alone and with a friend. */

type Begin = (typeof gameRules)["begin"]
const outside: Begin = (options) => {
  const morning = firstMorning(innWorld, options)
  return goOut(morning, morning.town!)
}
const BEGINNINGS: [string, Begin][] = [
  ["the opening", (options) => openingInTown(innWorld, options)],
  ["the first morning", (options) => firstMorning(innWorld, options)],
  ["the street", outside],
]

const open = (begin: Begin, address?: string) =>
  openMenu(address, undefined, undefined, { rules: { ...gameRules, begin } })
type Opened = ReturnType<typeof open>

const playing = (menu: Opened) => {
  const view = menu.view()
  if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
  return view
}
const stateIn = (menu: Opened) =>
  playing(menu).game.getFrame().current as WholeState
const start = (menu: Opened) => {
  const { game } = playing(menu)
  stops.push(game.stop)
  game.start()
}

it.each(BEGINNINGS)("goes on alone from %s", async (_, begin) => {
  const menu = open(begin)
  menu.playAlone()
  start(menu)
  await pass(12_000)
  expect(playing(menu).isSaved).toBe(true)
  const left = stateIn(menu)
  menu.close()

  const again = open(begin)
  again.continueGame()
  expect(stateIn(again)).toStrictEqual(left)
  expect(playing(again).isSaved).toBe(true)
})

it.each(BEGINNINGS)("goes on with a friend from %s", async (_, begin) => {
  const host = open(begin)
  host.withFriend()
  host.host()
  await pass()
  const room = roomIn(host.view())
  if (room?.kind !== "lobby") throw new Error("There is no lobby")
  // On another computer, which keeps its own
  const guest = open(begin, `/?new#room=${room.code}`)
  guest.join(room.code)
  await pass()
  guest.setReady(true)
  host.setReady(true)
  await pass()
  for (const menu of [host, guest]) start(menu)
  await pass(12_000)
  expect(playing(host).isSaved).toBe(true)
  const left = stateIn(host)
  guest.close()
  host.close()

  const again = open(begin)
  again.withFriend()
  const { save } = again.view() as { save?: { state?: WholeState } }
  expect(save?.state).toStrictEqual(left)
  // Whoever joined could go on with it as the first player.
  expect(gameRules.stateOf(swapPlayers(left))).not.toBeNull()
})
