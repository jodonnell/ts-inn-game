// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { codeInLink, createToken } from "@/src/net/rooms"
import { createMemory } from "@/src/session/memory"
import { createMenu, type MenuView } from "@/src/session/menu"
import { hostRoom, joinRoom, type RoomView } from "@/src/session/room"
import { readSave, writeSave } from "@/src/save/format"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { createFakeNetwork } from "../net/fakeNetwork"

let net: ReturnType<typeof createFakeNetwork>
let stops: (() => void)[]
const reload = vi.fn()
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

const pass = async (ms = 100) => void (await vi.advanceTimersByTimeAsync(ms))
const controls = { update() {}, release() {}, takeInput: () => NO_INPUT }
const shared = {
  ...{ controls, seed: () => 7 },
  openTransport: (code: string) => net.openTransport(code),
}

const openMenu = (address = "/?new") => {
  window.history.replaceState(null, "", address)
  const views: MenuView[] = []
  const menu = createMenu({
    ...{ ...shared, memory: createMemory(), reload },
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
const openRoom = async (code = "ABC234") => {
  const views: RoomView[] = []
  const room = hostRoom({
    ...{ ...shared, name: "Ana", makeCode: () => code },
    onChange: (view) => views.push(view),
  })
  stops.push(room.leave)
  await pass()
  return { ...room, view: () => views.at(-1)! }
}

const roomIn = (view: MenuView) => (view.kind === "room" ? view.room : null)

describe("the menu", () => {
  it("leads from screen to screen and back, and reaches for nobody", async () => {
    const menu = openMenu()
    const add = vi.spyOn(Storage.prototype, "setItem")
    expect(menu.views).toEqual([{ kind: "main" }])
    menu.withFriend()
    expect(menu.view()).toEqual({ kind: "friend" })
    menu.enterCode()
    expect(menu.view()).toEqual({ kind: "join", code: "" })
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "friend" })
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "main" })
    menu.goBack()
    expect(menu.views).toHaveLength(5)
    await pass(1000)
    expect(net.peers).toEqual([])
    expect(add).not.toHaveBeenCalled()
  })

  it("hosts and joins only from the screens that offer it", async () => {
    const menu = openMenu()
    menu.host()
    expect(menu.join("ABC234")).toBe(false)
    await pass()
    expect(menu.views).toEqual([{ kind: "main" }])
    expect(menu.isOnline()).toBe(false)
    expect(net.peers).toEqual([])
  })

  it("starts a game alone, once", () => {
    const menu = openMenu()
    menu.playAlone()
    menu.playAlone()
    menu.goBack()
    expect(menu.views).toHaveLength(2)
    const view = menu.view()
    expect(view).toMatchObject({ kind: "playing", seat: 1, friend: null })
    if (view.kind !== "playing") return
    const { players, playFrom } = view.game.getFrame().current
    expect(players).toHaveLength(1)
    expect(playFrom).toBeNull()
  })

  it("opens a room under the player's name", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.setName(" Bo ")
    menu.host()
    menu.host()
    expect(menu.view()).toMatchObject({
      ...{ kind: "room", role: "host", room: { kind: "connecting" } },
    })
    await pass()
    const room = roomIn(menu.view())
    expect(room).toMatchObject({ kind: "lobby", friend: null })
    expect(net.peers).toHaveLength(1)
    expect(createMemory().name()).toBe("Bo")
    // A reload can't bring it back, so the address doesn't promise it.
    expect(window.location.hash).toBe("")

    menu.goBack()
    expect(menu.view()).toEqual({ kind: "friend" })
    await pass(1000)
    expect(menu.view()).toEqual({ kind: "friend" })
    expect(net.peers[0].destroyed).toBe(true)
  })
})

describe("a game alone that was saved", () => {
  afterEach(() => void vi.restoreAllMocks())

  const KEY = "inn-game/save/alone"
  const saved = {
    ...createGame(innWorld, { seed: 1, players: ["p1"], scene: true }),
    ...{ step: 500, playFrom: 30 },
  }
  const NEWER = JSON.stringify({ version: 999, state: {} })
  const keep = () => localStorage.setItem(KEY, writeSave(saved))
  /** The state of the game that is shown, after it ran for a moment. */
  const play = async (menu: ReturnType<typeof openMenu>) => {
    const view = menu.view()
    if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
    stops.push(view.game.stop)
    const { current } = view.game.getFrame()
    view.game.start()
    await pass(200)
    return current
  }
  const stepKept = () => {
    const read = readSave(localStorage.getItem(KEY))
    return read.ok ? read.state.step : read.problem
  }

  it("is offered, and goes on from where it was", async () => {
    keep()
    const menu = openMenu()
    expect(menu.views).toEqual([
      { kind: "main", save: { ok: true, state: saved } },
    ])
    menu.continueGame()
    menu.continueGame()
    expect(menu.views).toHaveLength(2)
    expect(menu.view()).toMatchObject({ seat: 1, friend: null })
    // The menu over it can be opened before its first step.
    expect(menu.view()).toMatchObject({ isSaved: true })
    expect(await play(menu)).toEqual(saved)
  })

  it("is saved while it runs, and is offered as it is left", async () => {
    const menu = openMenu()
    menu.playAlone()
    expect(localStorage).toHaveLength(0)
    expect(menu.view()).toMatchObject({ isSaved: false })
    await play(menu)
    expect(stepKept()).toBe(1)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: true })
    const { game } = menu.view() as Extract<MenuView, { kind: "playing" }>
    await pass(1000)
    const { current } = game.getFrame()
    menu.goToMain()
    expect(menu.view()).toEqual({
      ...{ kind: "main", save: { ok: true, state: current } },
    })
    // Nothing more comes of it, even if it still ran.
    await pass(20_000)
    expect(stepKept()).toBe(current.step)
  })

  it("is offered wherever the way leads back to the first screen", async () => {
    keep()
    const menu = openMenu("/?new#room=ABC234")
    menu.goBack()
    menu.goBack()
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: true } })
  })

  it("is saved as a link leads away from it, or the page closes", async () => {
    const menu = openMenu()
    menu.playAlone()
    await play(menu)
    await pass(1000)
    window.location.hash = "room=XYZ789"
    window.dispatchEvent(new HashChangeEvent("hashchange"))
    expect(menu.view()).toMatchObject({ kind: "join" })
    const step = stepKept()
    expect(step).toBeGreaterThan(15)

    const next = openMenu()
    next.continueGame()
    await play(next)
    await pass(1000)
    next.dispose()
    expect(stepKept()).toBeGreaterThan(Number(step) + 15)
  })

  it("isn't replaced by a new one before the player has said so", async () => {
    keep()
    const menu = openMenu()
    menu.startAnew()
    menu.playAlone()
    const save = { ok: true, state: saved }
    expect(menu.views.slice(1)).toEqual([{ kind: "anew", save }])
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.playAlone()
    menu.startAnew()
    menu.startAnew()
    expect(menu.views).toHaveLength(5)
    // Nor before the new one runs: it may not be possible to draw it.
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main", save })

    menu.playAlone()
    menu.startAnew()
    expect(await play(menu)).toMatchObject({ step: 0, playFrom: null })
    expect(stepKept()).toBe(1)
  })

  it("stays as it is when it can't be read, until the player gives it up", async () => {
    localStorage.setItem(KEY, NEWER)
    const save = { ok: false, problem: "newer" }
    const menu = openMenu()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.continueGame()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.playAlone()
    expect(menu.view()).toEqual({ kind: "anew", save })
    menu.startAnew()
    expect(localStorage.getItem(KEY)).toBe(NEWER)
    await play(menu)
    expect(stepKept()).toBe(1)
  })

  it("goes by what another window has saved since the menu came up", () => {
    const menu = openMenu()
    keep()
    menu.playAlone()
    expect(menu.view()).toMatchObject({ kind: "anew", save: { ok: true } })
    menu.goBack()
    localStorage.setItem(KEY, NEWER)
    menu.continueGame()
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: false } })
  })

  it("ends once another window goes on with it, and says so", async () => {
    keep()
    const old = openMenu()
    old.continueGame()
    await play(old)
    const other = openMenu()
    other.continueGame()
    await play(other)
    window.dispatchEvent(new Event("storage"))
    await pass(0)
    expect(other.view()).toMatchObject({ kind: "playing", isSaved: true })
    const save = { ok: true, state: { step: stepKept() } }
    expect(old.view()).toMatchObject({ kind: "main", save, wentOn: true })
    // It is said once, and the newer game can be gone on with here.
    old.withFriend()
    old.goBack()
    expect(old.view()).not.toHaveProperty("wentOn")
    old.continueGame()
    expect(old.view()).toMatchObject({ kind: "playing" })
  })

  it.each(["continueGame", "startAnew"] as const)(
    "is the newer window's at once, before that has run: %s",
    async (way) => {
      keep()
      const old = openMenu()
      old.continueGame()
      await play(old)
      const other = openMenu()
      if (way === "startAnew") other.playAlone()
      other[way]()
      // The old one would save again meanwhile.
      await pass(6000)
      expect(old.view()).toMatchObject({ kind: "main", wentOn: true })
      await play(other)
      expect(other.view()).toMatchObject({ kind: "playing", isSaved: true })
    },
  )

  it("asks again if another window has saved since the question", async () => {
    keep()
    const menu = openMenu()
    menu.playAlone()
    const later = { ...saved, step: 900 }
    localStorage.setItem(KEY, writeSave(later))
    menu.startAnew()
    const save = { ok: true, state: later }
    expect(menu.view()).toEqual({ kind: "anew", save })
    menu.startAnew()
    await play(menu)
    expect(stepKept()).toBe(1)
  })

  it("goes on in one of two windows that start anew at once", async () => {
    const windows = [openMenu(), openMenu()]
    windows.forEach((menu) => menu.playAlone())
    await Promise.all(windows.map(play))
    await pass(6000)
    expect(windows.map((menu) => menu.view().kind)).toEqual(["playing", "main"])
    expect(windows[1].view()).toMatchObject({
      save: { ok: true },
      wentOn: true,
    })
    // What the one that lost out does then changes nothing.
    const step = Number(stepKept())
    windows[1].close()
    expect(stepKept()).toBe(step)
    windows[0].goToMain()
    expect(windows[0].view()).not.toHaveProperty("wentOn")
    expect(stepKept()).toBeGreaterThan(step)
  })

  it("says so too if the player leaves before it was noticed", async () => {
    const menu = openMenu()
    menu.playAlone()
    await play(menu)
    keep()
    menu.goToMain()
    const save = { ok: true, state: saved }
    expect(menu.view()).toEqual({ kind: "main", save, wentOn: true })
  })

  it("says nothing of it where no game has ended", () => {
    const menu = openMenu()
    keep()
    menu.withFriend()
    menu.goBack()
    expect(menu.view()).not.toHaveProperty("wentOn")
  })

  it("says so when the very first save after Continue fails", async () => {
    keep()
    const menu = openMenu()
    menu.continueGame()
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    await play(menu)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
  })

  it("doesn't promise on Continue what the browser can't keep", () => {
    keep()
    const menu = openMenu()
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    menu.continueGame()
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
  })

  it("is played without being saved where the browser keeps nothing", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("No", "SecurityError")
    })
    const menu = openMenu()
    expect(menu.view()).toEqual({ kind: "main" })
    menu.playAlone()
    await play(menu)
    await pass(6000)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
  })

  it("has nothing to do with a game with a friend", async () => {
    keep()
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    if (room?.kind !== "lobby") throw new Error("There is no lobby")
    const friend = joinRoom({
      ...{ ...shared, code: room.code, name: "Bo", token: createToken() },
      onChange() {},
    })
    stops.push(friend.leave)
    await pass()
    menu.setReady(true)
    friend.setReady(true)
    await pass()
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    await play(menu)
    await pass(6000)
    menu.goToMain()
    expect(stepKept()).toBe(500)
    expect(localStorage).toHaveLength(1)
  })
})

describe("joining", () => {
  it.each(["abc 234", " ABC-234", "https://a.example/?new#room=ABC234"])(
    "works with what is typed: %s",
    async (typed) => {
      const host = await openRoom()
      const menu = openMenu()
      menu.setName("Bo")
      menu.withFriend()
      menu.enterCode()
      expect(menu.join(typed)).toBe(true)
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ friend: { name: "Ana" } })
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
      // So that a reload leads back here
      expect(codeInLink(window.location.href)).toBe("ABC234")
      expect(window.location.search).toBe("?new")

      menu.goBack()
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      await pass()
      expect(host.view()).toMatchObject({ friend: null })
      menu.goBack()
      expect(window.location.href).not.toContain("#")
    },
  )

  it.each(["", "ABC23", "hello there", "ABC10O"])(
    "is refused for what can't be a code: %j",
    (typed) => {
      const menu = openMenu()
      menu.withFriend()
      menu.enterCode()
      expect(menu.join(typed)).toBe(false)
      expect(menu.view()).toEqual({ kind: "join", code: "" })
      expect(net.peers).toEqual([])
    },
  )

  it("asks first, with the code filled in, when a link is opened", async () => {
    const menu = openMenu("/?new#room=abc234")
    expect(menu.views).toEqual([{ kind: "join", code: "ABC234" }])
    await pass(1000)
    expect(net.peers).toEqual([])
    expect(openMenu("/?new#room=nope").views).toEqual([{ kind: "main" }])
  })

  it("can be tried again, or given up for the menu", async () => {
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    expect(roomIn(menu.view())).toEqual({
      ...{ kind: "failed", problem: "nobodyThere" },
    })
    await openRoom()
    menu.tryAgain()
    expect(roomIn(menu.view())).toMatchObject({ kind: "connecting" })
    menu.tryAgain()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
    expect(net.peers).toHaveLength(3)
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
    expect(window.location.hash).toBe("")
  })

  it("gets this window its place back after a reload", async () => {
    const host = await openRoom()
    const first = openMenu("/?new#room=ABC234")
    first.join("ABC234")
    await pass()
    // It is gone before it can say so.
    net.cutLinks()
    const back = openMenu("/?new#room=ABC234")
    back.join("ABC234")
    await pass()
    expect(roomIn(back.view())).toMatchObject({ kind: "lobby" })
    expect(host.view()).toMatchObject({ friend: { isReady: false } })
  })

  it("can get its place back in a new window, if the page was closed", async () => {
    const close = () => {
      window.dispatchEvent(new Event("pagehide"))
      // What belongs to a window goes with it.
      sessionStorage.clear()
    }
    const menu = openMenu("/?new#room=ABC234")
    close()
    expect(localStorage).toHaveLength(0)

    menu.join("ABC234")
    const token = createMemory().tokenFor("ABC234")
    close()
    expect(createMemory().tokenFor("ABC234")).toBe(token)
    menu.dispose()
    close()
    expect(localStorage).toHaveLength(0)
  })

  it.each(["tryAgain", "goBack"] as const)(
    "gets in beside its old window once that is closed: %s",
    async (way) => {
      const host = await openRoom()
      const old = openMenu("/?new#room=ABC234")
      old.setName("Bo")
      old.join("ABC234")
      await pass()
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
      const kept = sessionStorage.getItem("inn-game/room")!

      // The link opened again, in a window beside it
      sessionStorage.clear()
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      const full = { kind: "failed", problem: "full" }
      expect(roomIn(menu.view())).toEqual(full)
      const own = sessionStorage.getItem("inn-game/room")
      sessionStorage.setItem("inn-game/room", kept)
      old.close()
      net.closeLinks()
      if (own === null) sessionStorage.clear()
      else sessionStorage.setItem("inn-game/room", own)
      await pass()

      if (way === "goBack") menu.goBack()
      if (way === "goBack") menu.join("ABC234")
      else menu.tryAgain()
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
    },
  )

  it("has the page reload for another version, as it may be old", async () => {
    net
      .openTransport()
      .listen((link) => link.send({ kind: "hello", version: 1 }))
    await pass()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    expect(reload).not.toHaveBeenCalled()
    menu.tryAgain()
    expect(reload).toHaveBeenCalledOnce()
    expect(codeInLink(window.location.href)).toBe("ABC234")
  })
})

describe("a link opened in a page that is already there", () => {
  const follow = (code: string) => {
    window.location.hash = `room=${code}`
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  }

  it("leads to the join screen, from anywhere", async () => {
    for (const prepare of [
      () => {},
      (menu: ReturnType<typeof openMenu>) => menu.playAlone(),
      (menu: ReturnType<typeof openMenu>) => {
        menu.withFriend()
        menu.host()
      },
    ]) {
      const menu = openMenu()
      prepare(menu)
      await pass()
      follow("XYZ789")
      expect(menu.view()).toEqual({ kind: "join", code: "XYZ789" })
      menu.dispose()
    }
    await pass(1000)
    expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
  })

  it("leads back to a room left before, while another is opening or failed", async () => {
    for (const broker of ["up", "down"] as const) {
      net.setBroker("up")
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      menu.goToMain()
      net.setBroker(broker)
      menu.withFriend()
      menu.host()
      if (broker === "down") await pass()
      expect(roomIn(menu.view())?.kind).toBe(
        broker === "up" ? "connecting" : "failed",
      )
      follow("ABC234")
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      menu.dispose()
    }
  })

  it("does nothing in the room it leads to", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    const { length } = menu.views
    follow("nope")
    if (room?.kind === "lobby") follow(room.code)
    await pass()
    expect(menu.views).toHaveLength(length)
    expect(window.location.hash).toBe("")
  })
})

describe("a link to the room that this window is in", () => {
  const follow = (code: string) => {
    window.location.hash = `room=${code}`
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  }

  it("leads to the join screen again once the room was left", async () => {
    await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    menu.goToMain()
    follow("ABC234")
    expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
  })

  it("stays in the address for a friend, so that a reload leads back", async () => {
    await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    const { length } = menu.views
    follow("ABC234")
    expect(menu.views).toHaveLength(length)
    expect(codeInLink(window.location.href)).toBe("ABC234")
  })

  it("leaves the address of a host in the game too, and the game goes on", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    if (room?.kind !== "lobby") throw new Error("There is no room")
    const friend = joinRoom({
      ...{ ...shared, name: "Bo", token: createToken(), code: room.code },
      onChange() {},
    })
    stops.push(friend.leave)
    await pass()
    friend.setReady(true)
    menu.setReady(true)
    await pass()
    expect(menu.view()).toMatchObject({ kind: "playing", seat: 1 })
    const { length } = menu.views
    follow(room.code)
    expect(menu.views).toHaveLength(length)
    expect(window.location.hash).toBe("")
  })
})

describe("playing with a friend", () => {
  it("starts for both once both are ready, and can be left", async () => {
    const host = await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    menu.setReady(true)
    host.setReady(true)
    await pass()
    expect(menu.view()).toMatchObject({
      ...{ kind: "playing", seat: 2, friend: "Ana", isLost: false },
    })
    expect(menu.isOnline()).toBe(true)
    menu.goBack()
    expect(menu.view().kind).toBe("playing")
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
    expect(menu.isOnline()).toBe(false)
  })

  it("leaves nothing running once the page is done with it", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const { length } = menu.views
    menu.dispose()
    window.location.hash = "room=XYZ789"
    window.dispatchEvent(new HashChangeEvent("hashchange"))
    await pass(1000)
    expect(menu.views).toHaveLength(length)
    expect(vi.getTimerCount()).toBe(0)
  })
})
