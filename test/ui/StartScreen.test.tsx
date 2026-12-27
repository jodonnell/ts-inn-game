// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import type { Action, InputDevice } from "@/src/shared/session/devices"
import type { Menu, MenuView } from "@/src/session/menu"
import type { RoomView } from "../session/ofInn"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { StartScreen } from "@/src/ui/StartScreen"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { Howler, resetHowler } from "../shared/ui/fakeHowler"

vi.mock("howler", () => import("../shared/ui/fakeHowler"))

const menu = {
  ...{ name: vi.fn(() => ""), setName: vi.fn(), join: vi.fn(() => true) },
  ...{ playAlone: vi.fn(), withFriend: vi.fn(), enterCode: vi.fn() },
  ...{ host: vi.fn(), setReady: vi.fn(), tryAgain: vi.fn() },
  ...{ goBack: vi.fn(), goToMain: vi.fn() },
  ...{ continueGame: vi.fn(), startAnew: vi.fn(), replaceSave: vi.fn() },
  ...{ getCode: vi.fn(), enterSaveCode: vi.fn(), bringIn: vi.fn() },
  ...{ bringInFile: vi.fn(), skipToSaturday: vi.fn() },
  ...{ isOnline: () => false, open() {}, dispose() {} },
} satisfies Menu

/** What goes down on the player's device, once it is looked at. */
let down: Action[]
const device: InputDevice = {
  held: () => new Set(),
  takePressed: () => down.splice(0),
  release() {},
  dispose() {},
}
beforeEach(() => {
  down = []
  resetHowler()
  menu.name.mockReturnValue("")
})
afterEach(() => void vi.unstubAllGlobals())

const controls = createControls([device])
const WORDS = { en: createWords("en"), es: createWords("es") }
const show = (
  view: MenuView,
  locale: "en" | "es" = "en",
  builtAt: Date | null = null,
) => {
  const app = (view: MenuView) => {
    if (view.kind === "playing") throw new Error("That is no menu")
    const start = { view, menu, controls, builtAt }
    return <StartScreen words={WORDS[locale]} start={start} />
  }
  const { rerender, ...rest } = render(app(view))
  return { ...rest, next: (view: MenuView) => rerender(app(view)) }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const field = (name: string) =>
  screen.getByLabelText<HTMLInputElement>(name, { exact: false })
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))

describe("the menu", () => {
  it.each([
    ["en", "Play alone", "Play with a friend", "How to play"],
    ["es", "Jugar a solas", "Jugar con alguien", "Cómo se juega"],
  ] as const)(
    "has the game's name, the ways to a game and the keys, in %s",
    (locale, alone, friend, howTo) => {
      show({ kind: "main" }, locale)
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "Innsane",
      )
      expect(screen.getAllByRole("button")).toHaveLength(4)
      // Enter and Space press what has focus.
      expect(document.activeElement).toBe(button(alone))
      expect(screen.getByRole("heading", { name: howTo })).toBeDefined()
      expect(
        [...document.querySelectorAll("kbd")].map((key) => key.textContent),
      ).toEqual([
        ..."WASD",
        "Shift",
        "E",
        "Enter",
        "E",
        "Enter",
        ..."IOP",
        "Esc",
      ])

      expect(menu.playAlone).not.toHaveBeenCalled()
      fireEvent.click(button(alone))
      expect(menu.playAlone).toHaveBeenCalledOnce()
      fireEvent.click(button(friend))
      expect(menu.withFriend).toHaveBeenCalledOnce()
    },
  )

  it.each([
    [
      "en",
      "Cleaning a room",
      [
        /Pick .* up with E/,
        /pillow/,
        /bed/,
        /towels/,
        /rail/,
        /bin/,
        /clean once its bin is empty/,
        /front door/,
        /street/,
        /guest/,
        /star/,
        /in your hands.*glows/,
      ],
    ],
    [
      "es",
      "Limpiar una habitación",
      [
        /recoge/,
        /almohada/,
        /cama/,
        /toallas/,
        /toallero/,
        /papelera/,
        /limpia si su papelera también está vacía/,
        /puerta de la calle/,
        /contenedor/,
        /huésped/,
        /estrella/,
        /en las manos.*brilla/,
      ],
    ],
  ] as const)(
    "tells how a room is cleaned, once asked, in %s",
    (locale, title, parts) => {
      show({ kind: "main" }, locale)
      // Folded, so that the keys still fit on a phone
      const cleaning =
        document.querySelector<HTMLDetailsElement>(".how-to details")!
      expect(cleaning.open).toBe(false)
      fireEvent.click(screen.getByText(title))
      expect(cleaning.open).toBe(true)
      for (const part of parts) expect(cleaning.textContent).toMatch(part)
    },
  )

  it.each([
    ["en", /^Updated .*Dec.* 9:05/],
    ["es", /^Actualizado .*dic.* 9:05/],
  ] as const)("says when it was built, in %s", (locale, text) => {
    // On the player's own clock
    show({ kind: "main" }, locale, new Date(2026, 11, 3, 9, 5))
    expect(screen.getByText(text)).toBeDefined()
  })

  it("says nothing of when it was built if it wasn't", () => {
    show({ kind: "main" })
    expect(screen.queryByText(/Updated/)).toBeNull()
  })

  it("keeps a button in focus when something beside it is clicked", () => {
    show({ kind: "main" })
    const main = document.querySelector(".start")!
    expect(fireEvent.mouseDown(main)).toBe(false)
  })

  it("lets a click into a field, and select the code", () => {
    const { next } = show({ kind: "friend" })
    expect(fireEvent.mouseDown(field("Your name"))).toBe(true)
    next(inRoom(lobby))
    expect(fireEvent.mouseDown(document.querySelector(".code")!)).toBe(true)
  })

  it("takes a double click, or Enter held down, as one press", () => {
    const { next } = show({ kind: "main" })
    const twice = (name: string) => {
      fireEvent.click(button(name), { detail: 1 })
      fireEvent.click(button(name), { detail: 2 })
    }
    twice("Play with a friend")
    expect(menu.withFriend).toHaveBeenCalledOnce()
    // The second click lands on what came in between. A submit is its default.
    next({ kind: "friend" })
    const host = button("Host a game")
    expect(fireEvent.click(host, { detail: 2 })).toBe(false)
    expect(menu.host).not.toHaveBeenCalled()
    for (const element of [host, field("Your name")]) {
      const enter = { key: "Enter", repeat: true }
      expect(fireEvent.keyDown(element, enter)).toBe(false)
      expect(fireEvent.keyDown(element, { key: "Enter" })).toBe(true)
      expect(fireEvent.keyDown(element, { key: "a", repeat: true })).toBe(true)
    }
  })

  it("leaves alone what was pressed before it came", async () => {
    const release = vi.spyOn(device, "release").mockImplementation(() => {
      down = []
    })
    down = ["interact"]
    show({ kind: "main" })
    await pause()
    expect(menu.playAlone).not.toHaveBeenCalled()
    release.mockRestore()
  })

  it("starts with E or a gamepad too, until it is gone", async () => {
    const { unmount } = show({ kind: "main" })
    down = ["left"]
    await pause()
    expect(down).toEqual([])
    expect(menu.playAlone).not.toHaveBeenCalled()
    down = ["interact"]
    await vi.waitFor(() => expect(menu.playAlone).toHaveBeenCalledOnce())
    unmount()
    down = ["interact"]
    await pause()
    expect(menu.playAlone).toHaveBeenCalledOnce()
  })

  it("can be walked through with up and down, and pressed with E", async () => {
    show({ kind: "main" })
    const [alone, skips, friend, bringIn] = screen.getAllByRole("button")
    for (const [action, focused] of [
      ["down", skips],
      ["down", friend],
      ["down", bringIn],
      ["down", alone],
      ["up", bringIn],
      ["up", friend],
    ] as const) {
      down = [action]
      await vi.waitFor(() => expect(document.activeElement).toBe(focused))
      // Until it is let go
      await pause()
      expect(document.activeElement).toBe(focused)
    }
    down = ["interact"]
    await vi.waitFor(() => expect(menu.withFriend).toHaveBeenCalledOnce())
    expect(menu.playAlone).not.toHaveBeenCalled()
  })

  it("goes one button on however long a stick is held", async () => {
    show({ kind: "friend" })
    const host = button("Host a game")
    const held = vi.spyOn(device, "held").mockReturnValue(new Set(["down"]))
    const onFocus = vi.fn()
    document.addEventListener("focusin", onFocus)
    expect(document.activeElement).toBe(host)
    await pause()
    await pause()
    document.removeEventListener("focusin", onFocus)
    held.mockRestore()
    expect(onFocus).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(button("Skip to Saturday"))
  })

  it("passes by a button that can't be pressed", async () => {
    show(inRoom(lobby))
    expect(button("Ready")).toHaveProperty("disabled", true)
    down = ["down"]
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Leave the room")),
    )
  })
})

describe("the day that a new game begins on", () => {
  const save = { ok: false, problem: "damaged" } as const

  it.each([
    ["main", "en", "Play alone", "Skip to Saturday"],
    ["main", "es", "Jugar a solas", "Saltar al sábado"],
    ["friend", "en", "Host a game", "Skip to Saturday"],
    ["friend", "es", "Crear una partida", "Saltar al sábado"],
  ] as const)(
    "is the first, or the second by the button below: %s, in %s",
    (kind, locale, first, second) => {
      const { next } = show({ kind }, locale)
      const all = screen.getAllByRole("button")
      expect(document.activeElement).toBe(button(first))
      expect(all.indexOf(button(second))).toBe(all.indexOf(button(first)) + 1)
      fireEvent.click(button(second))
      expect(menu.skipToSaturday).toHaveBeenCalledOnce()
      expect(menu.playAlone).not.toHaveBeenCalled()
      expect(menu.host).not.toHaveBeenCalled()
      // With a saved game, it is asked first and chosen there.
      next({ kind, save })
      expect(screen.queryByRole("button", { name: second })).toBeNull()
      // Where something is tried out, it would lead away from that.
      next({ kind, isTrial: true })
      expect(button(first)).toBeTruthy()
      expect(screen.queryByRole("button", { name: second })).toBeNull()
    },
  )

  it.each([
    ["en", "Start on Friday", "Skip to Saturday"],
    ["es", "Empezar el viernes", "Saltar al sábado"],
  ] as const)(
    "is chosen as a new one takes the place of another, in %s",
    (locale, first, second) => {
      show({ kind: "anew", save }, locale)
      fireEvent.click(button(first))
      expect(menu.startAnew).toHaveBeenCalledOnce()
      expect(menu.skipToSaturday).not.toHaveBeenCalled()
      fireEvent.click(button(second))
      expect(menu.skipToSaturday).toHaveBeenCalledOnce()
    },
  )

  it("isn't asked where the game to come is somebody else's", () => {
    show({ kind: "replace", save })
    expect(screen.queryByRole("button", { name: /Saturday/ })).toBeNull()
  })

  it.each([
    ["en", /starts on Friday/, /skips to Saturday/],
    ["es", /empieza el viernes/, /salta al sábado/],
  ] as const)("is said to both in the room, in %s", (locale, first, second) => {
    const { next } = show(inRoom({ ...lobby, begins: 0 }), locale)
    for (const role of ["host", "guest"] as const) {
      next(inRoom({ ...lobby, begins: 0 }, role))
      expect(screen.getByText(first)).toBeDefined()
      next(inRoom({ ...lobby, begins: 1 }, role))
      expect(screen.getByText(second)).toBeDefined()
      expect(screen.queryByText(first)).toBeNull()
    }
    // One that is gone on with doesn't begin.
    next(inRoom(lobby))
    expect(screen.queryByText(second)).toBeNull()
    expect(screen.queryByText(first)).toBeNull()
  })
})

it.each([
  ["en", "Bring in a game from another computer"],
  ["es", "Traer una partida de otro ordenador"],
] as const)("has a way for a game from elsewhere, in %s", (locale, name) => {
  const { next } = show({ kind: "main" }, locale)
  fireEvent.click(button(name))
  expect(menu.enterSaveCode).toHaveBeenCalledOnce()
  // Also where nothing else could be done with what is there
  next({ kind: "main", save: { ok: false, problem: "damaged" } })
  expect(button(name)).toBeDefined()
})

describe("with a saved game", () => {
  const started = createGame(innWorld, { seed: 1, players: ["p1"] })
  // A quarter of an hour into play, whenever that began
  const state = { ...started, step: 390 + 188, playFrom: 390 }
  const save = { ok: true, state } as const

  it.each([
    ["en", /^Continue *Friday, Spring 13 05:47$/],
    ["es", /^Continuar partida *Viernes, 13 de primavera 05:47$/],
  ] as const)("goes on with it first of all, in %s", (locale, name) => {
    show({ kind: "main", save }, locale)
    expect(screen.getAllByRole("button")[0]).toBe(button(name))
    expect(screen.getAllByRole("button")).toHaveLength(5)
    expect(document.activeElement).toBe(button(name))
    fireEvent.click(button(name))
    expect(menu.continueGame).toHaveBeenCalledOnce()
    expect(menu.playAlone).not.toHaveBeenCalled()
  })

  it.each([
    ["en", "Take your game to another computer"],
    ["es", "Llevar tu partida a otro ordenador"],
  ] as const)("can be taken to another computer, in %s", (locale, name) => {
    const { next } = show({ kind: "main" }, locale)
    expect(screen.queryByRole("button", { name })).toBeNull()
    next({ kind: "main", save: { ok: false, problem: "damaged" } })
    expect(screen.queryByRole("button", { name })).toBeNull()
    next({ kind: "main", save })
    fireEvent.click(button(name))
    expect(menu.getCode).toHaveBeenCalledOnce()
  })

  it.each([
    [
      "en",
      /^You have since played in another window, so the game has ended here/,
      /^Continue/,
    ],
    [
      "es",
      /^Después has jugado en otra ventana, así que la partida ha terminado aquí/,
      /^Continuar/,
    ],
  ] as const)(
    "says that another window has gone on with it, or begun anew, in %s",
    (locale, text, name) => {
      const { next } = show({ kind: "main", save, wentOn: true }, locale)
      expect(screen.getByRole("status").textContent).toMatch(text)
      expect(document.activeElement).toBe(button(name))
      // Of a game with a friend, it is said where that can be gone on with.
      next({ kind: "friend", save, wentOn: true })
      expect(screen.getByRole("status").textContent).toMatch(text)
      expect(document.activeElement).toBe(button(name))
    },
  )

  it("asks before a new one takes its place", () => {
    const { next } = show({ kind: "main", save })
    button("Play alone").focus()
    next({ kind: "anew", save })
    expect(screen.getByRole("heading").textContent).toBe("Start a new game?")
    const { textContent } = document.querySelector(".start")!
    expect(textContent).toMatch(/new game takes the place of your saved one/)
    expect(textContent).toContain("Friday, Spring 13 05:47")
    // What loses nothing comes first.
    expect(document.activeElement).toBe(button("Back"))
    fireEvent.click(button("Back"))
    expect(menu.goBack).toHaveBeenCalledOnce()
    expect(menu.startAnew).not.toHaveBeenCalled()
    fireEvent.click(button("Start on Friday"))
    expect(menu.startAnew).toHaveBeenCalledOnce()
  })

  it.each([
    ["newer", "en", /newer version.*Refresh the page/],
    ["damaged", "en", /damaged/],
    ["notASave", "en", /only part of one/],
    ["tooLong", "en", /too long/],
    ["newer", "es", /más nueva.*Recarga la página/],
  ] as const)(
    "says what is wrong with one that can't be read: %s, in %s",
    (problem, locale, text) => {
      const save = { ok: false, problem } as const
      const { next } = show({ kind: "main", save }, locale)
      expect(screen.getByText(text)).toBeDefined()
      const [alone, friend] = screen.getAllByRole("button")
      expect(document.activeElement).toBe(alone)
      expect(friend.nextElementSibling).toBeNull()
      // And once more as it would go
      next({ kind: "anew", save })
      expect(screen.getByText(text)).toBeDefined()
    },
  )
})

describe("the code of a saved game", () => {
  const code = "INN1-abc_DEF"
  const at = { step: 0, playFrom: null }

  it.each([
    [
      "en",
      "Take your game to another computer",
      "Bring in a game from another computer",
    ],
    [
      "es",
      "Llevar tu partida a otro ordenador",
      "Traer una partida de otro ordenador",
    ],
  ] as const)("says what it is for, in %s", (locale, title, there) => {
    show({ kind: "code", code, at }, locale)
    expect(screen.getByRole("heading").textContent).toBe(title)
    // What to press on the other computer is named as it is there.
    expect(document.querySelector("form")?.textContent).toContain(there)
  })

  it.each([
    ["en", "Copy the code", /^Copied\. Now send it to your other computer/],
    ["es", "Copiar el código", /^Copiado\. Ahora envíalo al otro ordenador/],
  ] as const)("is copied, which it says, in %s", async (locale, name, said) => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    show({ kind: "code", code, at }, locale)
    expect(document.activeElement).toBe(button(name))
    await act(async () => fireEvent.click(button(name)))
    expect(writeText).toHaveBeenCalledExactlyOnceWith(code)
    expect(screen.getByText(said).getAttribute("aria-live")).toBe("polite")
  })

  it.each([
    ["en", "Copy the code", "Save code"],
    ["es", "Copiar el código", "Código de la partida"],
  ] as const)(
    "can be copied by hand instead, in %s",
    async (locale, name, label) => {
      vi.stubGlobal("navigator", {})
      show({ kind: "code", code, at }, locale)
      await act(async () => fireEvent.click(button(name)))
      expect(field(label).value).toBe(code)
      expect(document.activeElement).toBe(field(label))
      expect(field(label).selectionStart).toBe(0)
      expect(field(label).selectionEnd).toBe(code.length)
    },
  )

  /** Presses it, and gives each file that is downloaded: its name and what is in it. */
  const downloads = async (name: string) => {
    const blobs = new Map<string, Blob>()
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      const url = `blob:${blobs.size}`
      blobs.set(url, blob as Blob)
      return url
    })
    const files: { name: string; blob: Blob }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, blob: blobs.get(this.href)! })
    })
    await act(async () => fireEvent.click(button(name)))
    vi.restoreAllMocks()
    return Promise.all(
      files.map(async ({ name, blob }) => ({ name, text: await blob.text() })),
    )
  }

  it.each([
    [
      ...["en", "Download as a file", "Innsane, Friday, Spring 13.txt"],
      /^Look for the file in your downloads/,
    ],
    [
      ...["es", "Descargar como archivo"],
      ...["Innsane, Viernes, 13 de primavera.txt"],
      /^Busca el archivo en tus descargas/,
    ],
  ] as const)(
    "can be downloaded as a file with the day in its name, in %s",
    async (locale, name, file, said) => {
      show({ kind: "code", code, at }, locale)
      expect(await downloads(name)).toEqual([{ name: file, text: code }])
      expect(screen.getByText(said).getAttribute("aria-live")).toBe("polite")
    },
  )

  it("has the day that the game has come to in the name of its file", async () => {
    const { stepsPerDay } = CONFIG
    show({ kind: "code", code, at: { step: stepsPerDay, playFrom: 0 } })
    const [{ name }] = await downloads("Download as a file")
    expect(name).toBe("Innsane, Saturday, Spring 14.txt")
  })

  /** Many a chat app takes no more than this in a message. */
  const MESSAGE = 2000

  it.each([
    ["en", "Download as a file", "Copy the code", /too long for some chat/],
    ["es", "Descargar como archivo", "Copiar el código", /demasiado largo/],
  ] as const)(
    "says that a long one may not fit in a message, and offers the file first, in %s",
    async (locale, file, copy, text) => {
      const writeText = vi.fn(async () => {})
      vi.stubGlobal("navigator", { clipboard: { writeText } })
      const long = code.padEnd(MESSAGE + 1, "A")
      show({ kind: "code", code: long, at }, locale)
      const note = screen.getByText(text)
      expect(document.activeElement).toBe(button(file))
      expect(button(file).getAttribute("aria-describedby")).toBe(note.id)
      expect(screen.getAllByRole("button")[0]).toBe(button(file))
      // It can still be copied.
      await act(async () => fireEvent.click(button(copy)))
      expect(writeText).toHaveBeenCalledExactlyOnceWith(long)
    },
  )

  it("says nothing of that as long as it fits", () => {
    show({ kind: "code", code: code.padEnd(MESSAGE, "A"), at })
    expect(screen.queryByText(/too long/)).toBeNull()
    expect(document.activeElement).toBe(button("Copy the code"))
  })

  it("can be left for the screen before", () => {
    show({ kind: "code", code, at })
    fireEvent.click(button("Back"))
    expect(menu.goBack).toHaveBeenCalledOnce()
  })

  it.each([
    ["en", /^This browser can't make or read save codes/],
    ["es", /^Este navegador no puede crear ni leer códigos/],
  ] as const)(
    "isn't there where the browser can't make it, in %s",
    (locale, text) => {
      show({ kind: "code", code: null, at }, locale)
      expect(screen.getByText(text)).toBeDefined()
      // Only the one that goes back
      expect(screen.getAllByRole("button")).toHaveLength(1)
    },
  )
})

describe("bringing in a game", () => {
  it.each([
    [
      ...["en", "Bring in a game from another computer"],
      ...["Take your game to another computer", "Save code"],
    ],
    [
      ...["es", "Traer una partida de otro ordenador"],
      ...["Llevar tu partida a otro ordenador", "Código de la partida"],
    ],
  ] as const)("asks for its code, in %s", (locale, title, there, label) => {
    show({ kind: "bringIn" }, locale)
    expect(screen.getByRole("heading").textContent).toBe(title)
    expect(document.querySelector("form")?.textContent).toContain(there)
    expect(screen.getByText(/otro ordenador, con|computer, with/)).toBeDefined()
    expect(document.activeElement).toBe(field(label))
  })

  it("has the browser neither keep the code nor find mistakes in it", () => {
    show({ kind: "bringIn" })
    const input = field("Save code")
    expect(input.getAttribute("autocomplete")).toBe("off")
    expect(input.getAttribute("spellcheck")).toBe("false")
  })

  it.each([
    ["en", "Bring it in", "Save code"],
    ["es", "Traerla", "Código de la partida"],
  ] as const)("takes what was pasted, in %s", (locale, name, label) => {
    show({ kind: "bringIn" }, locale)
    fireEvent.change(field(label), { target: { value: "INN1-abc" } })
    fireEvent.click(button(name))
    expect(menu.bringIn).toHaveBeenCalledExactlyOnceWith("INN1-abc")
  })

  it("says when that is no code, until another is entered", () => {
    const { next } = show({ kind: "bringIn" })
    const input = field("Save code")
    fireEvent.change(input, { target: { value: "Hello!" } })
    const wrong = () => next({ kind: "bringIn", problem: "notACode" })
    wrong()
    const alert = screen.getByRole("alert")
    expect(alert.textContent).toMatch(/^That is no save code/)
    expect(input.getAttribute("aria-invalid")).toBe("true")
    expect(
      document.getElementById(input.getAttribute("aria-describedby")!),
    ).toBe(alert.parentElement)
    // What was entered stays, to be put right.
    expect(input.value).toBe("Hello!")
    fireEvent.change(input, { target: { value: "INN1-abc" } })
    expect(screen.queryByRole("alert")).toBeNull()
    expect(input.getAttribute("aria-invalid")).toBe("false")
    // And again if that one is as wrong
    wrong()
    expect(screen.getByRole("alert")).toBeDefined()
  })

  it.each([
    ["notACode", "es", /^Eso no es un código de partida/],
    ["unsupported", "en", /^This browser can't make or read save codes/],
    ["damaged", "en", /cut short or damaged\. Copy all of it again/],
    ["damaged", "es", /incompleto o dañado\. Cópialo entero otra vez/],
    ["newer", "en", /newer version of the game\. Refresh the page/],
    ["newer", "es", /versión más nueva del juego\. Recarga la página/],
    ["notKept", "en", /this browser can't save the game/],
    ["notKept", "es", /en este navegador no se puede guardar/],
  ] as const)(
    "says what else can be wrong: %s, in %s",
    (problem, locale, text) => {
      show({ kind: "bringIn", problem }, locale)
      expect(screen.getByRole("alert").textContent).toMatch(text)
    },
  )

  const file = new File(["INN1-abc"], "a game.txt")
  const fileInput = () =>
    document.querySelector<HTMLInputElement>('input[type="file"]')!

  it.each([
    ["en", "Choose a file"],
    ["es", "Elegir un archivo"],
  ] as const)("takes a file that is chosen, in %s", (locale, name) => {
    show({ kind: "bringIn" }, locale)
    const open = vi.spyOn(fileInput(), "click")
    fireEvent.click(button(name))
    expect(open).toHaveBeenCalledOnce()
    const setValue = vi.spyOn(fileInput(), "value", "set")
    fireEvent.change(fileInput(), { target: { files: [file] } })
    expect(menu.bringInFile).toHaveBeenCalledExactlyOnceWith(file)
    // Else the browser says nothing if the same one is chosen again.
    expect(setValue).toHaveBeenCalledExactlyOnceWith("")
  })

  it("takes no file if none is chosen after all", () => {
    show({ kind: "bringIn" })
    fireEvent.change(fileInput(), { target: { files: [] } })
    expect(menu.bringInFile).not.toHaveBeenCalled()
  })

  it("has the keys and a screen reader pass by what the browser needs for it", async () => {
    show({ kind: "bringIn" })
    expect(fileInput().hidden).toBe(true)
    button("Choose a file").focus()
    down = ["down"]
    await pause()
    expect(document.activeElement).toBe(button("Back"))
  })

  const drag = (files: File[], types = ["Files"]) => ({
    dataTransfer: { files, types },
  })
  const place = () => document.querySelector(".drop")!

  it("takes a file that is dropped anywhere, and shows that it would", () => {
    show({ kind: "bringIn" })
    // The browser would open it in place of the game otherwise.
    expect(fireEvent.dragOver(document.body, drag([]))).toBe(false)
    expect(place().className).toContain("is-over")
    fireEvent.dragLeave(document.body, { relatedTarget: null })
    expect(place().className).not.toContain("is-over")
    fireEvent.dragOver(document.body, drag([]))
    expect(fireEvent.drop(document.body, drag([file]))).toBe(false)
    expect(place().className).not.toContain("is-over")
    expect(menu.bringInFile).toHaveBeenCalledExactlyOnceWith(file)
  })

  it("leaves a text that is dropped to the field", () => {
    show({ kind: "bringIn" })
    const text = drag([], ["text/plain"])
    expect(fireEvent.dragOver(field("Save code"), text)).toBe(true)
    expect(place().className).not.toContain("is-over")
    expect(fireEvent.drop(field("Save code"), text)).toBe(true)
    expect(menu.bringInFile).not.toHaveBeenCalled()
  })

  it("takes no dropped file on any other screen", () => {
    const { next } = show({ kind: "bringIn" })
    next({ kind: "main" })
    fireEvent.drop(document.body, drag([file]))
    expect(menu.bringInFile).not.toHaveBeenCalled()
  })

  it.each([
    ["notACode", "en", /^That is no file of a saved game/],
    ["notACode", "es", /^Ese archivo no es de una partida guardada/],
    ["damaged", "en", /^This file is incomplete or damaged\. Download it/],
    ["damaged", "es", /^Este archivo está incompleto o dañado\. Descárgalo/],
    ["newer", "en", /^This file .* newer version.*Refresh the page/],
    ["newer", "es", /^Este archivo .* más nueva.*Recarga la página/],
    ["older", "en", /^This file .* older version/],
    ["older", "es", /^Este archivo .* versión anterior/],
    ["unsupported", "en", /^This browser can't open the file/],
    ["unsupported", "es", /^Este navegador no puede abrir el archivo/],
    ["notKept", "en", /^The file is right, but this browser can't save/],
    ["notKept", "es", /^El archivo es correcto, pero en este navegador/],
  ] as const)(
    "says what is wrong with a file: %s, in %s",
    (problem, locale, text) => {
      show({ kind: "bringIn", problem, isFile: true }, locale)
      expect(screen.getByRole("alert").textContent).toMatch(text)
      // The code isn't what is wrong.
      const code = field(locale === "en" ? "Save code" : "Código de la partida")
      expect(code.getAttribute("aria-invalid")).toBe("false")
      expect(code.getAttribute("aria-describedby")).toBeNull()
    },
  )

  it("says it again if the next file is as wrong", () => {
    const wrong = () =>
      ({ kind: "bringIn", problem: "notACode", isFile: true }) as const
    const { next } = show(wrong())
    fireEvent.change(fileInput(), { target: { files: [file] } })
    // A screen reader only reads out what comes anew.
    expect(screen.queryByRole("alert")).toBeNull()
    next(wrong())
    expect(screen.getByRole("alert")).toBeDefined()
  })

  it("can be given up for the screen before", () => {
    show({ kind: "bringIn" })
    fireEvent.click(button("Back"))
    expect(menu.goBack).toHaveBeenCalledOnce()
    expect(menu.bringIn).not.toHaveBeenCalled()
  })

  const gameAt = (minutes: number, players = ["p1"]) => ({
    ...createGame(innWorld, { seed: 1, players }),
    step: Math.ceil(minutes * 12.5),
  })
  const brought = { state: gameAt(15) }
  const saved = { ok: true, state: gameAt(75) } as const

  it.each([
    [
      ...["en", "Bring in this game?", /^It takes the place of your saved one/],
      ...["Saved here: Friday, Spring 13 06:47"],
      ...["In the code: Friday, Spring 13 05:47"],
    ],
    [
      ...["es", "¿Traer esta partida?", /^Ocupará el lugar de la guardada/],
      ...["Guardada aquí: Viernes, 13 de primavera 06:47"],
      ...["En el código: Viernes, 13 de primavera 05:47"],
    ],
  ] as const)(
    "asks before it takes the place of another, in %s",
    (locale, title, text, here, there) => {
      show({ kind: "takeOver", save: saved, brought }, locale)
      expect(screen.getByRole("heading").textContent).toBe(title)
      expect(screen.getByText(text)).toBeDefined()
      const lines = [...document.querySelectorAll("p")]
      expect(lines.map((line) => line.textContent).slice(-2)).toEqual([
        ...[here, there],
      ])
    },
  )

  it.each([
    ["en", "In the file: Friday, Spring 13 05:47"],
    ["es", "En el archivo: Viernes, 13 de primavera 05:47"],
  ] as const)("says so if it is that of a file, in %s", (locale, there) => {
    show({ kind: "takeOver", save: saved, brought, isFile: true }, locale)
    const lines = [...document.querySelectorAll("p")]
    expect(lines.at(-1)?.textContent).toBe(there)
  })

  it("names the game with a friend if it is that one", () => {
    const save = { ok: true, state: gameAt(75, ["p1", "p2"]) } as const
    show({ kind: "takeOver", save, brought, isTogether: true })
    expect(
      screen.getByText(/^It takes the place of the game with a friend that/),
    ).toBeDefined()
  })

  it("takes a yes for it, after what loses nothing", () => {
    show({ kind: "takeOver", save: saved, brought })
    expect(document.activeElement).toBe(button("Back"))
    fireEvent.click(button("Bring it in"))
    expect(menu.replaceSave).toHaveBeenCalledOnce()
  })

  it.each([
    ["en", /^What is saved here has changed in the meantime/],
    ["es", /^Lo que hay guardado aquí ha cambiado mientras tanto/],
  ] as const)("says why it asks again, in %s", (locale, text) => {
    const asks = { kind: "takeOver", save: saved, brought } as const
    const { next } = show(asks, locale)
    expect(screen.queryByRole("alert")).toBeNull()
    next({ ...asks, hasChanged: true })
    expect(screen.getByRole("alert").textContent).toMatch(text)
    next({ kind: "anew", save: saved })
    expect(screen.queryByRole("alert")).toBeNull()
    next({ kind: "anew", save: saved, hasChanged: true })
    expect(screen.getByRole("alert").textContent).toMatch(text)
  })

  it("says what is wrong with the one here, if that can't be read", () => {
    const save = { ok: false, problem: "newer" } as const
    show({ kind: "takeOver", save, brought })
    expect(screen.getByText(/^Your saved game is from a newer/)).toBeDefined()
    expect(screen.getAllByText("05:47")).toHaveLength(1)
  })
})

describe("with a saved game with a friend", () => {
  const players = ["p1", "p2"]
  const started = createGame(innWorld, { seed: 1, players })
  const state = { ...started, step: 390 + 188, playFrom: 390 }
  const save = { ok: true, state } as const

  it.each([
    ["en", /^Continue *Friday, Spring 13 05:47$/, "Host a new game"],
    [
      "es",
      /^Continuar partida *Viernes, 13 de primavera 05:47$/,
      "Crear una partida nueva",
    ],
  ] as const)("goes on with it first of all, in %s", (locale, go, anew) => {
    show({ kind: "friend", save }, locale)
    expect(document.activeElement).toBe(button(go))
    fireEvent.click(button(anew))
    expect(menu.host).toHaveBeenCalledOnce()
    expect(menu.continueGame).not.toHaveBeenCalled()
    // Enter in the field for the name loses nothing either.
    fireEvent.submit(document.querySelector("input")!)
    expect(menu.continueGame).toHaveBeenCalledOnce()
    expect(menu.host).toHaveBeenCalledOnce()
  })

  it("can be taken to another computer from there", () => {
    const { next } = show({ kind: "friend" })
    const name = "Take your game to another computer"
    expect(screen.queryByRole("button", { name })).toBeNull()
    next({ kind: "friend", save })
    fireEvent.click(button(name))
    expect(menu.getCode).toHaveBeenCalledOnce()
  })

  it.each([
    [
      { ok: true, state },
      /^It takes the place of the game with a friend that you have/,
    ],
    [{ ok: false, problem: "damaged" }, /is damaged/],
  ] as const)(
    "asks who joins somebody else's, before that takes its place",
    (save, text) => {
      show({ kind: "replace", save })
      expect(screen.getByRole("heading").textContent).toBe(
        "Join your friend's game?",
      )
      expect(screen.getByText(text)).toBeDefined()
      if (save.ok) expect(screen.getByText("05:47")).toBeDefined()
      expect(document.activeElement).toBe(button("Back"))
      fireEvent.click(button("Back"))
      expect(menu.goBack).toHaveBeenCalledOnce()
      expect(menu.replaceSave).not.toHaveBeenCalled()
      fireEvent.click(button("Join"))
      expect(menu.replaceSave).toHaveBeenCalledOnce()
    },
  )

  it("asks that in Spanish too", () => {
    show({ kind: "replace", save }, "es")
    expect(screen.getByRole("heading").textContent).toBe(
      "¿Unirte a la partida de la otra persona?",
    )
    expect(screen.getByText(/^Ocupará el lugar de la partida/)).toBeDefined()
    expect(button("Unirse")).toBeDefined()
  })

  it.each([
    [
      "en",
      /is further on\. .*takes its place.*go back and host it\.$/,
      [
        "Yours: Friday, Spring 13 05:47",
        "Your friend's: Friday, Spring 13 05:32",
      ],
    ],
    [
      "es",
      /más avanzada\. .*ocupará su lugar.*vuelve y créala tú\.$/,
      [
        "La tuya: Viernes, 13 de primavera 05:47",
        "La de la otra persona: Viernes, 13 de primavera 05:32",
      ],
    ],
  ] as const)(
    "shows how far both copies are where one's own is further on, in %s",
    (locale, text, times) => {
      const theirs = { step: 40, playFrom: 40 }
      show({ kind: "replace", save, theirs }, locale)
      expect(screen.getByText(text)).toBeDefined()
      const shown = [...document.querySelectorAll("p:has(time)")]
      expect(shown.map(({ textContent }) => textContent)).toEqual(times)
      expect(screen.queryByText(/^It takes|^Ocupará/)).toBeNull()
    },
  )

  it("says what is wrong with one that can't be read", () => {
    show({ kind: "friend", save: { ok: false, problem: "damaged" } })
    expect(status()).toMatch(/is damaged/)
    expect(document.activeElement).toBe(button("Host a game"))
    fireEvent.submit(document.querySelector("input")!)
    expect(menu.host).toHaveBeenCalledOnce()
  })
})

describe("playing with a friend", () => {
  it("asks for a name, and whether to host or join", () => {
    menu.name.mockReturnValue("Ana")
    show({ kind: "friend" })
    expect(field("Your name").value).toBe("Ana")
    expect(field("Your name").maxLength).toBe(20)
    fireEvent.change(field("Your name"), { target: { value: "Bo" } })
    expect(menu.setName).toHaveBeenLastCalledWith("Bo")
    expect(document.activeElement).toBe(button("Host a game"))
    fireEvent.click(button("Join with a code"))
    expect(menu.enterCode).toHaveBeenCalledOnce()
    expect(menu.host).not.toHaveBeenCalled()
    // As Enter does in the field
    fireEvent.submit(field("Your name"))
    expect(menu.host).toHaveBeenCalledOnce()
    fireEvent.click(button("Back"))
    expect(menu.goBack).toHaveBeenCalledOnce()
  })

  it("goes back with Escape, from a field too", () => {
    const { next } = show({ kind: "main" })
    fireEvent.keyDown(window, { key: "Escape" })
    expect(menu.goBack).toHaveBeenCalledTimes(1)
    next({ kind: "friend" })
    fireEvent.keyDown(field("Your name"), { key: "Escape" })
    expect(menu.goBack).toHaveBeenCalledTimes(2)
    // That ends what is being written, as in Japanese.
    const writing = { key: "Escape", isComposing: true }
    fireEvent.keyDown(field("Your name"), writing)
    expect(menu.goBack).toHaveBeenCalledTimes(2)
  })
})

describe("joining", () => {
  it("asks for a code, and says when it can't be one", () => {
    menu.join.mockReturnValueOnce(false)
    show({ kind: "join", code: "" })
    const code = field("Room code")
    expect(document.activeElement).toBe(code)
    fireEvent.change(code, { target: { value: "abc" } })
    fireEvent.submit(code)
    expect(menu.join).toHaveBeenLastCalledWith("abc")
    expect(screen.getByRole("alert").textContent).toMatch(/6 letters/)
    expect(code.getAttribute("aria-invalid")).toBe("true")
    expect(document.activeElement).toBe(code)

    fireEvent.change(code, { target: { value: "abc 234" } })
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.submit(code)
    expect(menu.join).toHaveBeenLastCalledWith("abc 234")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("needs one press with the code of a link, and follows the next link", () => {
    const { next } = show({ kind: "join", code: "ABC234" })
    expect(field("Room code").value).toBe("ABC234")
    expect(document.activeElement).toBe(button("Join"))
    next({ kind: "join", code: "XYZ789" })
    expect(field("Room code").value).toBe("XYZ789")
  })
})

const lobby: Extract<RoomView, { kind: "lobby" }> = {
  ...({ kind: "lobby", code: "ABC234", isFindable: true } as const),
  name: "Ana",
  ...{ friend: null, isReady: false, note: null, gameId: "" },
}
type Shown = Exclude<RoomView, { kind: "playing" }>
const inRoom = (room: Shown, role: "host" | "guest" = "host") => ({
  ...({ kind: "room", role, room } as const),
})
const status = () => screen.getByRole("status").textContent

describe("a room", () => {
  it("shows its host the code and a link to copy, and waits", async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    // Another page of this browser has another name by now.
    menu.name.mockReturnValue("Cy")
    const { next } = show(inRoom({ kind: "connecting", isBack: false }))
    expect(status()).toMatch(/^Opening a room/)
    next(inRoom(lobby))
    expect(document.querySelector(".code")?.textContent).toBe("ABC234")
    expect(status()).toMatch(/^Waiting for your friend/)
    expect(document.querySelector(".players")?.textContent).toContain("Ana")
    expect(button("Ready")).toHaveProperty("disabled", true)
    expect(document.activeElement).toBe(button("Copy invite link"))

    await act(async () => fireEvent.click(button("Copy invite link")))
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/#room=ABC234$/),
    )
    expect(status()).toMatch(/^Waiting/)
    expect(screen.getByText(/^Copied/).getAttribute("aria-live")).toBe("polite")
  })

  it.each([
    ["refuses", { clipboard: { writeText: () => Promise.reject() } }],
    ["can't, as without https", {}],
  ])("shows the link where the browser %s", async (_, navigator) => {
    vi.stubGlobal("navigator", navigator)
    show(inRoom(lobby))
    expect(screen.queryByRole("textbox")).toBeNull()
    await act(async () => fireEvent.click(button("Copy invite link")))
    const link = field("Invite link")
    expect(link.value).toMatch(/#room=ABC234$/)
    expect(link.readOnly).toBe(true)
    expect(document.activeElement).toBe(link)
    expect(link.selectionStart).toBe(0)
    expect(link.selectionEnd).toBe(link.value.length)
  })

  it("shows who is there and who is ready", () => {
    const friend = { name: "Bo", isReady: false }
    const { next } = show(inRoom(lobby))
    next(inRoom({ ...lobby, friend }))
    expect(status()).toMatch(/^Bo is here/)
    // Nobody who is about to copy the link is made ready.
    expect(document.activeElement).toBe(button("Copy invite link"))
    const ready = button("Ready")
    expect(ready.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(ready)
    expect(menu.setReady).toHaveBeenLastCalledWith(true)

    next(inRoom({ ...lobby, friend, isReady: true }))
    expect(ready.getAttribute("aria-pressed")).toBe("true")
    expect(status()).toMatch(/^Waiting for Bo/)
    fireEvent.click(ready)
    expect(menu.setReady).toHaveBeenLastCalledWith(false)
    next(inRoom({ ...lobby, friend: { ...friend, isReady: true } }))
    expect(status()).toMatch(/^Bo is ready/)
    const marks = [...document.querySelectorAll(".players li")]
    expect(marks.map((each) => each.getAttribute("data-ready"))).toEqual([
      ...["false", "true"],
    ])
    expect(marks[1].textContent).toMatch(/Bo.*Ready/)

    ready.focus()
    next(inRoom({ ...lobby, note: { kind: "gone", name: "Bo" } }))
    expect(status()).toMatch(/^Bo has gone/)
    expect(document.activeElement).toBe(button("Copy invite link"))
    next(inRoom({ ...lobby, note: { kind: "otherVersion" } }))
    expect(status()).toMatch(/another version/)
    next(inRoom({ ...lobby, isFindable: false }))
    expect(status()).toMatch(/^Out of touch/)
  })

  it("shows who joined the same, but for the code", () => {
    const friend = { name: "", isReady: false }
    const { next } = show(
      inRoom({ kind: "connecting", isBack: false }, "guest"),
    )
    expect(status()).toMatch(/^Connecting/)
    next(inRoom({ ...lobby, friend }, "guest"))
    expect(document.querySelector(".code")).toBeNull()
    expect(status()).toMatch(/^Your friend is here/)
    expect(document.activeElement).toBe(button("Ready"))
    next(inRoom({ kind: "connecting", isBack: true }, "guest"))
    expect(status()).toMatch(/^The connection was lost/)
    expect(document.activeElement).toBe(screen.getByRole("heading"))
    fireEvent.click(button("Leave the room"))
    expect(menu.goBack).toHaveBeenCalledOnce()
  })

  it("has one status line all along, as only its changes are read out", () => {
    const { next } = show(inRoom({ kind: "connecting", isBack: false }))
    const line = screen.getByRole("status")
    for (const room of [
      lobby,
      { ...lobby, friend: { name: "Bo", isReady: false } },
      { kind: "failed", problem: "noNetwork" },
      { kind: "connecting", isBack: false },
    ] as const) {
      next(inRoom(room))
      expect(screen.getByRole("status")).toBe(line)
    }
  })

  it("shows a name as text, whatever is in it", () => {
    const name = "<img src=x>$t(a)"
    show(inRoom({ ...lobby, friend: { name, isReady: false } }))
    expect(document.querySelector("img")).toBeNull()
    expect(document.querySelector(".players")!.textContent).toContain(name)
  })

  it.each([
    ["nobodyThere", /no room with this code/],
    ["full", /^Nobody else can come in/],
    ["replaced", /another window/],
    ["lost", /was lost/],
  ] as const)("says why it is over, and what to do: %s", (problem, text) => {
    const { next } = show(inRoom({ kind: "connecting", isBack: false }))
    next(inRoom({ kind: "failed", problem }, "guest"))
    expect(status()).toMatch(text)
    expect(document.activeElement).toBe(button("Try again"))
    fireEvent.click(button("Try again"))
    expect(menu.tryAgain).toHaveBeenCalledOnce()
    fireEvent.click(button("Back to the menu"))
    expect(menu.goToMain).toHaveBeenCalledOnce()
  })

  it.each([
    ["en", /If you were in this game, try again in a minute/],
    ["es", /Si estabas en esta partida, inténtalo otra vez en un minuto/],
  ] as const)(
    "tells who lost their window why they must wait, in %s",
    (locale, text) => {
      show(inRoom({ kind: "failed", problem: "full" }, "guest"), locale)
      expect(status()).toMatch(text)
    },
  )

  it("says for how long it tries to get back into a game", () => {
    show(inRoom({ kind: "connecting", isBack: true }, "guest"))
    expect(status()).toMatch(/two minutes at most/)
  })

  it.each([
    [
      ...["en", true, "Back to the menu"],
      /^Your friend has left.* It's saved, so either of you can host it again/,
    ],
    [
      ...["en", false, "Back to the menu"],
      /^Your friend has left.* couldn't be saved in this browser.* if it was saved in theirs, your friend can host it again/,
    ],
    [
      ...["es", true, "Volver al menú"],
      /^La otra persona se ha ido.* Está guardada: cualquiera de los dos puede volver a crearla/,
    ],
    [
      ...["es", false, "Volver al menú"],
      /^La otra persona se ha ido.* En este navegador no se ha podido guardar.* si está guardada en el suyo, la otra persona puede volver a crearla/,
    ],
  ] as [Locale, boolean, string, RegExp][])(
    "has only the menu left once the host has left the game, in %s, saved: %s",
    (locale, isSaved, toMenu, text) => {
      const failed = { kind: "failed", problem: "gameOver" } as const
      show({ ...inRoom(failed, "guest"), isSaved }, locale)
      expect(screen.getByRole("heading").textContent).toBe(
        locale === "en" ? "The game has stopped" : "La partida se ha parado",
      )
      expect(status()).toMatch(text)
      expect(screen.getAllByRole("button")).toEqual([button(toMenu)])
      expect(document.activeElement).toBe(button(toMenu))
    },
  )

  it.each([
    [true, /If they closed the game, it is saved, and either of you can host/],
    [false, /If they closed the game, it couldn't be saved in this browser/],
  ])(
    "doesn't claim to know what became of a game whose link was lost, saved: %s",
    (isSaved, text) => {
      const failed = { kind: "failed", problem: "gameLost" } as const
      show({ ...inRoom(failed, "guest"), isSaved })
      expect(status()).toMatch(/^The connection to your friend was lost/)
      expect(status()).toMatch(text)
      expect(status()).toMatch(/If they still play, try again/)
      expect(document.activeElement).toBe(button("Try again"))
    },
  )

  it.each([
    ["gameOver", "en", /^Your friend has left, so the game has stopped\.$/],
    [
      "gameOver",
      "es",
      /^La otra persona se ha ido, así que la partida se ha parado\.$/,
    ],
    [
      "gameLost",
      "en",
      /^The connection .* didn't come back\. If they still play, try again\.$/,
    ],
    [
      "gameLost",
      "es",
      /^Se ha perdido .* no ha vuelto\. Si sigue jugando, inténtalo de nuevo\.$/,
    ],
  ] as const)(
    "says nothing of saving to who never came into the game: %s, in %s",
    (problem, locale, text) => {
      show(inRoom({ kind: "failed", problem }, "guest"), locale)
      expect(status()).toMatch(text)
    },
  )

  it("offers to reload where the version may be old", () => {
    show(inRoom({ kind: "failed", problem: "otherVersion" }))
    fireEvent.click(button("Reload"))
    expect(menu.tryAgain).toHaveBeenCalledOnce()
  })
})

it("asks to be heard in each press on the way to a game with a friend", () => {
  const resume = vi.spyOn(Howler.ctx!, "resume")
  show(inRoom({ ...lobby, friend: { name: "Bo", isReady: false } }))
  expect(resume).not.toHaveBeenCalled()
  fireEvent.click(button("Ready"))
  expect(resume).toHaveBeenCalledOnce()
})
