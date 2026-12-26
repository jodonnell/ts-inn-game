// @vitest-environment jsdom
import { expect, it } from "vitest"
import { gameRules, isTriedOut } from "@/src/game/session/rules"
import { createToken } from "@/src/shared/net/rooms"
import { writeSave } from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { afternoonInTown } from "@/src/game/sim/begin"
import { nightInYard } from "@/src/game/sim/tryOut"
import { openMenu, pass, roomIn, stops } from "../../session/openedMenu"

const KEY = "inn-game/save/together"

const playing = (menu: ReturnType<typeof openMenu>) => {
  const view = menu.view()
  if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
  return view
}

it.each([
  ["a fight", nightInYard],
  ["a town", afternoonInTown],
])(
  "is %s for both if that is tried out, and leaves what each has saved",
  async (_, beginning) => {
    // Nor is either saved alone.
    expect(isTriedOut(beginning(innWorld, { seed: 1, players: ["p1"] }))).toBe(
      true,
    )
    const state = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
    expect(isTriedOut(state)).toBe(false)
    const other = writeSave(state, { game: createToken() })
    localStorage.setItem(KEY, other)
    const begin = (players: readonly string[]) =>
      beginning(innWorld, { seed: 1, players })
    const game = { rules: gameRules, isTriedOut }
    const host = openMenu("/?new", begin, true, game)
    host.withFriend()
    host.host()
    // Nothing is lost, so nobody is asked.
    await pass()
    const room = roomIn(host.view())
    if (room?.kind !== "lobby") throw new Error("There is no lobby")
    const guest = openMenu(
      ...([`/?new#room=${room.code}`, undefined, undefined, game] as const),
    )
    guest.join(room.code)
    await pass()
    expect(roomIn(guest.view())?.kind).toBe("lobby")
    guest.setReady(true)
    host.setReady(true)
    await pass()
    for (const menu of [host, guest]) {
      const { game } = playing(menu)
      stops.push(game.stop)
      game.start()
    }
    await pass(12_000)
    for (const menu of [host, guest]) {
      expect(playing(menu).isSaved).toBe(false)
      const { players } = playing(menu).game.getFrame().current
      expect(players.map(({ id }) => id)).toEqual(["p1", "p2"])
      menu.goToMain()
    }
    expect(localStorage.getItem(KEY)).toBe(other)
  },
)
