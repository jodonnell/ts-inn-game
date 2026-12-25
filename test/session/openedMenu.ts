import { afterEach, beforeEach, expect, vi } from "vitest"
import { createMemory } from "@/src/session/memory"
import { createMenu, type MenuView } from "@/src/session/menu"
import { hostRoom, type RoomView, type SavedGame } from "@/src/session/room"
import { NO_INPUT } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { createFakeNetwork } from "../net/fakeNetwork"

/*
 * The menu with a network that is only made up, for tests of what it does.
 */

export let net: ReturnType<typeof createFakeNetwork>

export let stops: (() => void)[]

export const reload = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  stops = []
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, "", "/?new")
})

afterEach(() => {
  stops.forEach((stop) => stop())
  vi.useRealTimers()
})

export const pass = async (ms = 100) =>
  void (await vi.advanceTimersByTimeAsync(ms))

export const controls = { update() {}, release() {}, takeInput: () => NO_INPUT }

export const shared = {
  ...{ controls, seed: () => 7 },
  openTransport: (code: string) => net.openTransport(code),
}

export const openMenu = (
  address = "/?new",
  startFrom?: (seed: number) => GameState | undefined,
) => {
  window.history.replaceState(null, "", address)
  const views: MenuView[] = []
  const menu = createMenu({
    ...{ ...shared, memory: createMemory(), reload, startFrom },
    onChange: (view) => views.push(view),
  })
  stops.push(menu.dispose)
  expect(views).toEqual([])
  const add = vi.spyOn(window, "addEventListener")
  menu.open()
  const goes = add.mock.calls.filter(([type]) => type === "pagehide")
  add.mockRestore()
  /** Closes this window alone, where the others are in the same page. */
  const close = () => {
    for (const [, listener] of goes)
      (listener as (event: Event) => void)(new Event("pagehide"))
    menu.dispose()
  }
  return { ...menu, close, views, view: () => views.at(-1)! }
}

/** A friend's room, on another computer. */
export const openRoom = async (code = "ABC234", from?: SavedGame) => {
  const views: RoomView[] = []
  const room = hostRoom({
    ...{ ...shared, from, name: "Ana", makeCode: () => code },
    onChange: (view) => views.push(view),
  })
  stops.push(room.leave)
  await pass()
  return { ...room, view: () => views.at(-1)! }
}

export const roomIn = (view: MenuView) =>
  view.kind === "room" ? view.room : null
