// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  expectMouseOn,
  soon,
  inCleanPage,
  reload,
  open,
  start,
  stop,
  stateNow,
  send,
} from "./game/page"
import { act, screen } from "@testing-library/react"
import { NO_INPUT } from "@/src/shared/sim/input"
import { CONFIG } from "@/src/sim/config"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf } from "@/src/sim/pickEvents"
import { createWindowTransport } from "@/src/shared/net/windows"
import { goOut } from "@/src/game/sim/leaving"
import { gameRules } from "@/src/game/session/rules"
import { startSeat, type SeatView } from "@/src/shared/session/seat"
import { isTruckToCome } from "@/src/sim/garbage"
import { createFakeChannels } from "./shared/net/fakeChannel"
import { FakeRenderer } from "./shared/render/fakeRenderer"
import { Howl } from "./shared/ui/fakeHowler"

describe("startGame", () => {
  inCleanPage()

  describe("with a seat", () => {
    let channels: ReturnType<typeof createFakeChannels>
    let stopOther: (() => void) | undefined
    // Called with `new`, so not an arrow function
    const openChannel = function () {
      return channels.openChannel()
    }
    const deliver = () =>
      act(async () => {
        // By then a window has its seat, and has opened its channel.
        await new Promise((resolve) => setTimeout(resolve))
        channels.deliver()
      })
    beforeEach(() => {
      channels = createFakeChannels()
      vi.stubGlobal("BroadcastChannel", openChannel)
    })
    afterEach(() => {
      stopOther?.()
      stopOther = undefined
      vi.unstubAllGlobals()
    })

    /** The other window, which runs its game and keeps pressing E. */
    const openOther = async (seat: 1 | 2) => {
      let view: SeatView | undefined
      const stop = startSeat({
        rules: gameRules,
        seat,
        seed: () => 1,
        controls: {
          ...{ update() {}, release() {} },
          takeInput: () => ({ ...NO_INPUT, interactPressed: true }),
        },
        claim: async () => () => {},
        openTransport: () => createWindowTransport(openChannel),
        onChange(next) {
          if (next.game !== view?.game) view?.game?.stop()
          if (next.game && next.game !== view?.game) next.game.start()
          view = next
        },
      })
      stopOther = () => {
        view?.game?.stop()
        stop()
      }
      await deliver()
      return () => view
    }

    it.each([1, 2] as const)(
      "waits for the other player in seat %i, and then plays with them",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1&seat=${seat}`)
        await start()
        const other = seat === 1 ? 2 : 1
        expect(screen.getByRole("status").textContent).toContain(
          `seat=${other} `,
        )
        expect(document.querySelector("canvas")).toBeNull()
        expect(stateNow()).toBeUndefined()

        await openOther(other)
        expect(screen.queryByRole("status")).toBeNull()
        expect(document.querySelectorAll("canvas")).toHaveLength(1)
        expect(stateNow()?.players.map(({ id }) => id)).toEqual(["p1", "p2"])
        const before = stateNow()!
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }))
        await soon(() => {
          channels.deliver()
          const walked = stateNow()!.players.map(
            ({ place }, index) => place.x < before.players[index].place.x,
          )
          expect(walked).toEqual([seat === 1, seat === 2])
        })
      },
    )

    it.each([1, 2] as const)(
      "has the keys for the menu in seat %i, which leads nowhere else",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1&seat=${seat}`)
        await start()
        await openOther(seat === 1 ? 2 : 1)
        /** Goes on with the game until this is so. */
        const until = (check: () => void) =>
          soon(() => {
            channels.deliver()
            check()
          })
        await until(() => expect(stateNow()!.step).toBeGreaterThan(2))
        send("keydown", "KeyE")
        await until(() =>
          expect(document.querySelector(".clock")).not.toBeNull(),
        )
        send("keyup", "KeyE")

        await act(async () => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
        })
        expect(
          screen.getByRole("button", { name: "Keep playing" }),
        ).toBeDefined()
        expect(screen.queryByRole("button", { name: /Leave/ })).toBeNull()
        const { step, players } = stateNow()!
        send("keydown", "ArrowUp")
        await until(() => expect(stateNow()!.step).toBeGreaterThan(step + 10))
        send("keyup", "ArrowUp")
        const placesOf = (all: typeof players) => all.map(({ place }) => place)
        expect(placesOf(stateNow()!.players)).toEqual(placesOf(players))
      },
    )

    it("goes on under the menu while the friend is out in the street from the start", async () => {
      window.__newGameTestTown = (state) =>
        goOut(state, state.town!, false, ["p2"])
      window.history.replaceState(null, "", "/?new&e2e=1&seat=1&event=town")
      await start()
      await openOther(2)
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(0))
      expect(Object.keys(stateNow()!.yard!.fighters)).toEqual(["p2"])
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
      })
      expect(screen.getByRole("button", { name: "Keep playing" })).toBeDefined()
      const { step } = stateNow()!
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(step + 5))
      delete window.__newGameTestTown
    })

    it("follows window 1 from one game to the next", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await openOther(1)
      await start()
      await deliver()
      expect(stateNow()).toBeDefined()
      stopOther!()
      await deliver()
      expect(screen.getByRole("status").textContent).toContain("player 1")
      expect(document.querySelector("canvas")).toBeNull()
      expect(stateNow()).toBeUndefined()

      await openOther(1)
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
      expect(stateNow()?.players).toHaveLength(2)
      await stop()
      expect(document.body.childElementCount).toBe(0)
      expect(window.__newGameTestApi).toBeUndefined()
    })

    it("says over the game when window 1 goes quiet", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await start()
      const other = await openOther(1)
      other()!.game!.stop()
      await soon(
        () => expect(screen.getByRole("status").textContent).toMatch(/quiet/),
        { timeout: 4000 },
      )
      expect(document.querySelectorAll("canvas")).toHaveLength(1)
    })

    it("lets no rain be heard while window 1 is quiet, and then again", async () => {
      window.history.replaceState(null, "", "/?new&e2e=1&seat=2")
      await start()
      const other = await openOther(1)
      const isRaining = () => Howl.of("rain").playing()
      await soon(() => expect(isRaining()).toBe(true))
      other()!.game!.stop()
      await soon(() => expect(isRaining()).toBe(false), { timeout: 5000 })
      other()!.game!.start()
      await soon(() => {
        channels.deliver()
        expect(isRaining()).toBe(true)
      })
    })

    it("says when the other window has another version", async () => {
      window.history.replaceState(null, "", "/?new&locale=en&seat=2")
      await start()
      const host = createWindowTransport(openChannel)
      host.listen((link) => link.send({ kind: "hello", version: 0 }))
      await deliver()
      expect(screen.getByRole("status").textContent).toMatch(/older version/)
      host.close()
    })

    it("begins shortly before an event for both, if asked to", async () => {
      const address = "/?new&e2e=1&seat=1&event=mouse"
      window.history.replaceState(null, "", address)
      await start()
      await openOther(2)
      await soon(() => expect(stateNow()).toBeDefined())
      expectMouseOn(firstDayOf(LATER_EVENTS, "mouse", CONFIG), stateNow()!)
      expect(stateNow()!.players).toHaveLength(2)
    })

    it("begins before the garbage truck comes for both, if asked to", async () => {
      const address = "/?new&e2e=1&seat=1&event=garbage"
      window.history.replaceState(null, "", address)
      await start()
      await openOther(2)
      await soon(() => expect(stateNow()).toBeDefined())
      expect(isTruckToCome(stateNow()!, CONFIG)).toBe(true)
      expect(stateNow()!.players).toHaveLength(2)
    })

    it("leaves the seat when the game is stopped", async () => {
      window.history.replaceState(null, "", "/?new&seat=1")
      await start()
      const other = await openOther(2)
      expect(other()?.status).toBe("playing")
      await stop()
      await deliver()
      expect(other()?.status).toBe("waiting")
      expect(channels.count()).toBe(1)
    })

    it.each([
      ["&seat=2", true, 1],
      ["&seat=2", false, 0],
      // Another page may have gone on with it since, and it would save over that.
      ["&event=classic", true, 1],
      ["&event=classic", false, 0],
    ])(
      "with %j, when the page is shown again and was kept: %s, reloads %i times",
      async (asked, persisted, times) => {
        window.history.replaceState(null, "", `/?new${asked}`)
        await start()
        // A game alone is saved in its first step.
        if (!asked.includes("seat"))
          await soon(() => expect(localStorage).toHaveLength(1))
        const shown = () =>
          window.dispatchEvent(
            Object.assign(new Event("pageshow"), { persisted }),
          )
        shown()
        expect(reload).toHaveBeenCalledTimes(times)
        await stop()
        shown()
        expect(reload).toHaveBeenCalledTimes(times)
      },
    )

    it("doesn't reload away a game alone that the browser couldn't save", async () => {
      const setItem = vi.spyOn(Storage.prototype, "setItem")
      setItem.mockImplementation(() => {
        throw new DOMException("No", "QuotaExceededError")
      })
      window.history.replaceState(null, "", "/?new&e2e=1")
      await start()
      await soon(() => expect(stateNow()!.step).toBeGreaterThan(1))
      const shown = () => {
        window.dispatchEvent(new Event("pagehide"))
        window.dispatchEvent(
          Object.assign(new Event("pageshow"), { persisted: true }),
        )
      }
      shown()
      expect(reload).not.toHaveBeenCalled()
      expect(stateNow()).toBeDefined()
      // It can by now, so nothing is lost.
      setItem.mockRestore()
      shown()
      expect(reload).toHaveBeenCalledOnce()
    })

    it("leaves a menu alone that the browser kept", async () => {
      window.history.replaceState(null, "", "/?new")
      await open()
      window.dispatchEvent(
        Object.assign(new Event("pageshow"), { persisted: true }),
      )
      expect(reload).not.toHaveBeenCalled()
    })

    it("says so when another window has the seat", async () => {
      vi.stubGlobal("navigator", {
        language: "en",
        getGamepads: () => [],
        locks: { request: () => Promise.reject(new Error("too late")) },
      })
      window.history.replaceState(null, "", "/?new&seat=1")
      await start()
      expect(screen.getByRole("status").textContent).toMatch(/already playing/)
      expect(channels.count()).toBe(0)
    })

    it("says so, and stands still, when the game can't be drawn", async () => {
      window.history.replaceState(null, "", "/?new&seat=2")
      FakeRenderer.canStart = false
      await start()
      await openOther(1)
      expect(screen.getByRole("alert").textContent).toContain("WebGL")
    })

    it.each(["", "&seat=3", "&seat=", "&seat=01"])(
      "plays alone and opens no channel with %j",
      async (seat) => {
        window.history.replaceState(null, "", `/?new&e2e=1${seat}`)
        await start()
        expect(stateNow()?.players).toHaveLength(1)
        expect(channels.count()).toBe(0)
      },
    )
  })
})
