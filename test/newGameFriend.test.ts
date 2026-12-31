// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  network,
  soon,
  inCleanPage,
  reload,
  open,
  playButton,
  stop,
  stateNow,
  send,
} from "./game/page"
import { act, screen } from "@testing-library/react"
import { gameRules } from "@/src/game/session/rules"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { PUBLIC_BROKER } from "@/src/shared/net/broker"
import { createToken } from "@/src/shared/net/rooms"
import {
  hostRoom,
  joinRoom,
  type Room,
  type RoomView,
} from "@/src/shared/session/room"
import type { WholeState } from "@/src/game/sim/state"
import { createFakeNetwork } from "./shared/net/fakeNetwork"
import { Howl } from "./shared/ui/fakeHowler"

describe("startGame", () => {
  inCleanPage()

  describe("with a friend", () => {
    let net: ReturnType<typeof createFakeNetwork>
    let other: Room | undefined
    let otherView: RoomView | undefined
    beforeEach(() => {
      net = createFakeNetwork()
      network.now = net
      window.history.replaceState(null, "", "/?new&e2e=1")
    })
    afterEach(() => {
      other?.leave()
      if (otherView?.kind === "playing") otherView.game.stop()
      other = otherView = undefined
      delete window.__newGameTestBroker
      localStorage.clear()
      sessionStorage.clear()
    })

    const press = (name: string) =>
      act(async () => screen.getByRole("button", { name }).click())
    /** What they do in each step. */
    const theirs: PlayerInput = NO_INPUT
    /** The friend's side of the room, on another computer. */
    const options = {
      name: "Bo",
      controls: { update() {}, release() {}, takeInput: () => theirs },
      onChange(view: RoomView) {
        if (view.kind === "playing") view.game.start()
        otherView = view
      },
    }
    const openRoom = async () => {
      other = hostRoom({
        ...{
          ...options,
          rules: gameRules,
          seed: () => 1,
          makeCode: () => "ABC234",
        },
        openTransport: net.openTransport,
      })
      await soon(() => expect(otherView?.kind).toBe("lobby"))
    }
    const joinThem = async () => {
      await openRoom()
      window.history.replaceState(null, "", "/?new&e2e=1#room=ABC234")
      await open()
      expect(net.peers).toHaveLength(1)
      await press("Join")
      await soon(() =>
        expect(screen.getByRole("status").textContent).toMatch(/^Bo is here/),
      )
    }
    const startBoth = async () => {
      await press("Ready")
      await act(async () => other!.setReady(true))
      await soon(() => expect(otherView?.kind).toBe("playing"))
      // The page is drawn a moment after the game is there.
      await soon(() => expect(document.querySelector(".start")).toBeNull())
    }

    it("reaches for nobody until somebody asks to", async () => {
      await open()
      await press("Play with a friend")
      await press("Join with a code")
      await new Promise((resolve) => setTimeout(resolve, 60))
      expect(net.peers).toEqual([])
    })

    /** Hosts in this page, with the friend on another computer. */
    const hostThem = async () => {
      await open()
      await press("Play with a friend")
      await press("Host a game")
      await soon(() => expect(document.querySelector(".code")).not.toBeNull())
      expect(net.peers[0].options).toMatchObject(PUBLIC_BROKER)
      const code = document.querySelector(".code")!.textContent
      other = joinRoom({
        ...{ ...options, rules: gameRules, token: createToken(), code },
        openTransport: net.openTransport,
      })
      await soon(() =>
        expect(screen.getByRole("status").textContent).toMatch(/^Bo is here/),
      )
      await startBoth()
      return code
    }
    const escape = () =>
      act(async () => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
      })

    it("opens a room for them, and runs the game", async () => {
      const code = await hostThem()
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(2))

      // The game goes on when they leave, and says so.
      await act(async () => other!.leave())
      await soon(() => expect(screen.getByText(/^Bo has left/)).toBeDefined())
      // The news is there at once, and the state has it from its next step.
      await soon(() =>
        expect(stateNow()).toMatchObject({ players: [{}, { away: true }] }),
      )
      expect(document.querySelector(".news .code")!.textContent).toBe(code)
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
    })

    it("begins with the opening for both, if nothing is asked for", async () => {
      window.history.replaceState(null, "", "/?new")
      await hostThem()
      await soon(() => expect(screen.getByText(/to skip/)).toBeDefined(), {
        timeout: 15_000,
      })
      if (otherView?.kind !== "playing") throw new Error("Bo isn't playing")
      const state = otherView.game.getFrame().current as WholeState
      expect(state.town?.opening).toBeDefined()
      expect(state.players).toHaveLength(2)
    })

    it("joins them by a link, and goes back to the menu once they leave", async () => {
      await joinThem()
      await startBoth()
      expect(otherView?.kind).toBe("playing")
      await act(async () => other!.leave())
      await soon(() =>
        expect(screen.getByRole("status").textContent).toMatch(
          /game has stopped/,
        ),
      )
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()
      await press("Back to the menu")
      expect(playButton()).not.toBeNull()
    })

    it("goes on for both while one has the menu open, until they leave", async () => {
      await joinThem()
      await startBoth()
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(2))
      await escape()
      const { step, players } = stateNow()!
      send("keydown", "ArrowUp")
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 10))
      send("keyup", "ArrowUp")
      expect(stateNow()!.players).toEqual(players)

      // It is the host's game, so nobody is asked.
      await press("Leave the game")
      expect(playButton()).not.toBeNull()
      expect(stateNow()).toBeUndefined()
      await soon(() =>
        expect(otherView).toMatchObject({ news: { kind: "left" } }),
      )
    })

    it("lets it rain on for the host, who has the menu open", async () => {
      await hostThem()
      const isRaining = () => Howl.of("rain").playing()
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(2))
      const fade = vi.spyOn(Howl.of("rain"), "fade")
      await escape()
      const { step } = stateNow()!
      expect(isRaining()).toBe(true)
      expect(fade).not.toHaveBeenCalled()
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 10))
      expect(fade).not.toHaveBeenCalled()
      expect(isRaining()).toBe(true)
    })

    it("goes on for the friend while the host has the menu, who is asked once", async () => {
      await hostThem()
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(2))
      await escape()
      const { step } = stateNow()!
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 10))
      await press("Leave the game")
      expect(otherView).toMatchObject({ kind: "playing" })
      expect(stateNow()).toBeDefined()
      expect(screen.getByText(/It's saved, so you can host/)).toBeDefined()
      await press("Leave the game")
      expect(playButton()).not.toBeNull()
      await soon(() =>
        expect(otherView).toEqual({ kind: "failed", problem: "gameOver" }),
      )
    })

    it("offers the menu when the host goes quiet", async () => {
      await joinThem()
      await startBoth()
      if (otherView?.kind === "playing") otherView.game.stop()
      await soon(
        () => expect(screen.getByRole("status").textContent).toMatch(/quiet/),
        { timeout: 4000 },
      )
      await press("Back to the menu")
      expect(playButton()).not.toBeNull()
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()
    })

    it("uses the broker of a browser test only in one", async () => {
      const broker = { ...PUBLIC_BROKER, host: "127.0.0.1" }
      window.__newGameTestBroker = broker
      for (const [search, host] of [
        ["?new&e2e=1", broker.host],
        ["?new", PUBLIC_BROKER.host],
      ]) {
        window.history.replaceState(null, "", `/${search}#room=ABC234`)
        await open()
        await press("Join")
        await soon(() =>
          expect(net.peers.at(-1)?.options).toMatchObject({ host }),
        )
        await stop()
      }
    })

    it("reloads if the browser kept the page, as its link is gone", async () => {
      const shown = () =>
        window.dispatchEvent(
          Object.assign(new Event("pageshow"), { persisted: true }),
        )
      await joinThem()
      shown()
      expect(reload).toHaveBeenCalledOnce()
      await press("Leave the room")
      shown()
      expect(reload).toHaveBeenCalledOnce()
    })
  })
})
