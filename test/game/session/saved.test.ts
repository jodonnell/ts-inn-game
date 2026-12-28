// @vitest-environment jsdom
import { expect, it } from "vitest"
import { gameRules } from "@/src/game/session/rules"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { goOut } from "@/src/game/sim/leaving"
import { openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { createSaves } from "@/src/save/storage"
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

  const goOn = async () => {
    const again = open(begin)
    again.withFriend()
    again.continueGame()
    await pass()
    const room = roomIn(again.view())
    if (room?.kind !== "lobby") throw new Error("There is no lobby")
    const friend = open(begin, `/?new#room=${room.code}`)
    friend.join(room.code)
    await pass()
    friend.setReady(true)
    again.setReady(true)
    await pass()
    const states = [stateIn(again), stateIn(friend)]
    friend.close()
    again.close()
    return states
  }
  expect(await goOn()).toStrictEqual([left, left])

  // As on the computer of the friend, who is the first player there
  localStorage.clear()
  const swapped = swapPlayers(left)
  const saves = createSaves("together", ["p1", "p2"], gameRules.stateOf)
  expect(saves.keep(swapped, "G".repeat(24))).toBe(true)
  expect(await goOn()).toStrictEqual([swapped, swapped])
})
