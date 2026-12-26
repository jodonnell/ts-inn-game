// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import {
  createControls,
  type Action,
  type Controls,
} from "@/src/session/controls"
import { bedsIn } from "@/src/render/inBed"
import type { FriendNews } from "@/src/session/room"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { CONFIG } from "@/src/sim/config"
import { FIRST_GUEST } from "@/src/sim/firstGuest"
import { quietInn as innWorld } from "../quietInn"
import { SALLY } from "@/src/sim/housework"
import { sceneTexts } from "@/src/sim/scene"
import { createGame, type GameState } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { overDoor, overPerson, placeBy, sideAwayFrom } from "@/src/ui/Floating"
import { GameHud } from "@/src/ui/GameHud"
import { GOING_SECONDS } from "@/src/ui/saying"
import { createPictures, type Pictures } from "@/src/ui/pictures"
import type { Sounds } from "@/src/ui/sounds"
import {
  BABBLE,
  blipsOf,
  MELODY,
  PHRASE_MS,
  pitchOf,
  TUNE,
  TUNE_MS,
} from "@/src/ui/voice"
import { createWords, type Locale } from "@/src/ui/words"
import { told } from "../session/told"
import {
  BY_DOOR,
  BY_GUEST,
  BY_BED,
  anyGuestOf,
  gameWith as gameOf,
  IN_HALLWAY,
  IN_LOBBY,
  IN_ROOM_1,
  MUD,
  pictureOf,
} from "./inn"
import { at, DAY } from "../sim/saturday"
import { askedAt } from "../sim/heard"
import { lyingOnly } from "../sim/lying"
import { heardAt } from "@/src/sim/hearing"

/** The answers with which one offers Room 5 and the master bedroom, with their prices. */
const ROOM_5 = createWords("en").choice("offerRoom5", null)
const MASTER = createWords("en").choice("offerMaster", null)

/** As in the game, but with a guest at the desk who isn't the first. */
const gameWith: typeof gameOf = (players, change = {}) => {
  const game = gameOf(players)
  return { ...game, guests: [anyGuestOf(game)], ...change }
}

describe("what is shown over the game", () => {
  let pictures: Pictures
  let controls: Controls
  /** What goes down on the player's device before the next step. */
  let presses: Action[]
  /** What the game is asked to play. */
  let play: Mock<Sounds["play"]>
  let cut: Mock<Sounds["cut"]>
  beforeEach(() => {
    play = vi.fn<Sounds["play"]>()
    cut = vi.fn<Sounds["cut"]>()
    pictures = createPictures()
    presses = []
    controls = createControls([
      {
        held: () => new Set(),
        takePressed: () => presses.splice(0),
        release: () => {},
        dispose: () => {},
      },
    ])
  })

  const show = (state: GameState, previous = state, alpha = 1, id = "ann") =>
    act(async () => pictures.show(pictureOf(state, id, { previous, alpha })))
  const mount = async (
    state: GameState,
    locale: Locale = "en",
    id = "ann",
    friend?: string,
  ) => {
    const { container } = render(
      <GameHud
        words={createWords(locale)}
        playing={{
          ...{ world: innWorld, playerId: id, pictures, controls },
          ...{ friend, play, cut },
        }}
      />,
    )
    await show(state, state, 1, id)
    return container
  }
  /** Ann is told a line, which the guest has just asked if it has answers. */
  const telling = (line: LineId) =>
    gameWith(
      {
        ann: {
          place: BY_GUEST,
          talk: { guest: "gus", line, since: 0 },
        },
        bob: { place: IN_LOBBY },
      },
      { step: DIALOGUE[line].choices.length > 0 ? askedAt(line, 0) : 0 },
    )
  const NOTHING = { bill: 0, wrong: null, room: "" }
  /** What a guest is saying now, as screen readers are told. */
  const aloud = () => document.querySelector(".aloud")?.textContent
  /** What E does, for screen readers only. */
  const hints = () =>
    [...document.querySelectorAll(".hint > p")].map((each) => each.textContent)

  it("is nothing until the game is drawn", async () => {
    const { container } = render(
      <GameHud
        words={createWords("en")}
        playing={{ world: innWorld, playerId: "ann", pictures, controls }}
      />,
    )
    expect(container.textContent).toBe("")
  })

  describe("news of the friend, for the host", () => {
    const state = gameWith({ ann: { place: IN_HALLWAY } })
    const away = { code: "ABC234", isFindable: true }
    const mountNews = async (locale: Locale = "en") => {
      const hud = (news: FriendNews | null) => (
        <GameHud
          words={createWords(locale)}
          playing={{
            ...{ world: innWorld, playerId: "ann", pictures, controls },
            ...{ friend: "Bo", news },
          }}
        />
      )
      const { rerender } = render(hud(null))
      await show(state)
      const note = document.querySelector(".news")!
      return { note, tell: (news: FriendNews) => rerender(hud(news)) }
    }
    const copy = () => screen.queryByRole("button", { name: /Copy/ })

    it.each([
      ["gone", /^Bo lost the connection\. Waiting for them/],
      ["givenUp", /^Bo hasn't come back\. Whoever has the code can/],
      ["left", /^Bo has left\. Whoever has the code can/],
    ] as const)(
      "says that they are %s, and how they get in",
      async (kind, text) => {
        const writeText = vi.fn(async () => {})
        vi.stubGlobal("navigator", { clipboard: { writeText } })
        const { note, tell } = await mountNews()
        expect(note.textContent).toBe("")
        // Read out when it comes, without breaking in on anything.
        expect(note.getAttribute("aria-live")).toBe("polite")
        tell({ kind, ...away })
        expect(note.textContent).toMatch(text)
        expect(screen.getByRole("img", { name: /A B C 2 3 4/ })).toBeDefined()
        // So that E, Enter and Space stay the game's
        expect(document.activeElement).toBe(document.body)
        expect(fireEvent.mouseDown(copy()!)).toBe(false)
        await act(async () => fireEvent.click(copy()!))
        expect(writeText).toHaveBeenCalledExactlyOnceWith(
          expect.stringMatching(/#room=ABC234$/),
        )
        expect(note.textContent).toMatch(/Copied/)
        vi.unstubAllGlobals()
      },
    )

    it("shows a link that can't be copied, and leaves the focus alone", async () => {
      vi.stubGlobal("navigator", {})
      const { note, tell } = await mountNews()
      tell({ kind: "gone", ...away })
      await act(async () => fireEvent.click(copy()!))
      const link = note.querySelector("input")!
      expect(link.value).toMatch(/#room=ABC234$/)
      expect(document.activeElement).toBe(document.body)
      vi.unstubAllGlobals()
    })

    it("says when nobody can come in", async () => {
      const { note, tell } = await mountNews()
      tell({ kind: "gone", ...away, isFindable: false })
      expect(note.textContent).toMatch(/Nobody can come in until/)
    })

    it.each([
      ["back", "Bo is back."],
      ["came", "Bo is here."],
    ] as const)(
      "says only that they are there again: %s",
      async (kind, text) => {
        const { note, tell } = await mountNews()
        tell({ kind })
        expect(note.textContent).toBe(text)
        expect(copy()).toBeNull()
      },
    )
  })

  it.each([
    ["en", "Room 1 checked out: 180, 4 of 5 stars"],
    ["es", "Habitación 1, cuenta pagada: 180, 4 de 5 estrellas"],
  ] as const)(
    "tells that a guest has checked out: %s",
    async (locale, text) => {
      const paid = { guest: "pat", room: "room-1", amount: 180, fullPrice: 180 }
      const payments = [{ ...paid, stars: 4, reasons: [], paidAt: 7 }]
      const ann = { place: IN_HALLWAY }
      await mount(gameWith({ ann }, { payments, step: 8 }), locale)
      const news = document.querySelector(".news")!
      expect(news.textContent).toBe(text)
      expect(news.getAttribute("aria-live")).toBe("polite")
    },
  )

  it.each([
    ["en", "The storm got into Room 4. It's closed until it's repaired."],
    [
      "es",
      "La tormenta entró en la habitación 4. Estará cerrada hasta que la reparen.",
    ],
  ] as const)(
    "tells that the storm has got into a room: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const stormHit = { "room-4": 7 }
      await mount(gameWith({ ann }, { stormHit, step: 8 }), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "Something clattered in the hallway."],
    ["es", "Algo cayó con estrépito en el pasillo."],
  ] as const)(
    "tells who is elsewhere of a noise in the hallway: %s",
    async (locale, text) => {
      const ann = { place: IN_LOBBY }
      const numbersAt = 2 * DAY + 12 * 60
      const due = [{ id: "room-numbers", at: numbersAt }]
      const troubles = { random: 1, day: 2, due, seen: ["room-numbers"] }
      const lies = { kind: "floor", ...IN_HALLWAY } as const
      const numbers = { "number-room-1": lies }
      const state = gameWith({ ann }, { troubles, numbers, guests: [] })
      await mount(at(state, numbersAt + 1), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "Room 4 is repaired. It's filthy."],
    ["es", "La habitación 4 está reparada. Está sucísima."],
  ] as const)(
    "tells in the morning that a room is repaired: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const state = gameWith({ ann }, { reopensOn: { "room-4": 2 } })
      await mount(at(state, 2 * DAY + CONFIG.bedtime.wakeAt), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "The kitchen is open. Tonight guests order breakfast for tomorrow."],
    [
      "es",
      "La cocina está abierta. Esta noche los huéspedes piden el desayuno de mañana.",
    ],
  ] as const)(
    "tells on its first morning that the kitchen is open: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const state = gameWith({ ann }, { kitchen: { opensOn: 2 } })
      await mount(at(state, 2 * DAY + CONFIG.bedtime.wakeAt), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "The bar is open. Guests come down from 5 PM on."],
    ["es", "El bar está abierto. Los huéspedes bajan a partir de las 17 h."],
  ] as const)(
    "tells on its first morning that the bar is open: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const state = gameWith({ ann }, { bar: { opensOn: 2 } })
      await mount(at(state, 2 * DAY + CONFIG.bedtime.wakeAt), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    [
      "en",
      "The stuck door in the supply closet has come loose. The cellar is full of junk.",
    ],
    [
      "es",
      "La puerta atascada del cuarto de limpieza se ha soltado. El sótano está lleno de trastos.",
    ],
  ] as const)(
    "tells on Saturday morning that the cellar is open: %s",
    async (locale, text) => {
      const state = gameWith({ ann: { place: IN_HALLWAY } })
      const { opensOn } = CONFIG.cellar
      const morning = opensOn * DAY + CONFIG.bedtime.wakeAt
      await mount(at(state, morning), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "0 wood and 0 metal"],
    ["es", "0 de madera y 0 de metal"],
  ] as const)(
    "has a note in the cellar with the wood and metal there is: %s",
    async (locale, text) => {
      const { entrance } = innWorld.rooms[innWorld.cellar!].markers
      const down = gameWith({ ann: { place: entrance } })
      await mount(down, locale)
      const note = () => document.querySelector(".stock")
      expect(note()!.textContent).toBe(text)
      await show(gameWith({ ann: { place: IN_HALLWAY } }))
      expect(note()).toBeNull()
    },
  )

  it.each([
    ["en", ["07:15", "Room 3", "toast and eggs"], "late"],
    ["es", ["07:15", "Habitación 3", "tostadas y huevos"], "tarde"],
  ] as const)(
    "has a note with what is ordered for breakfast: %s",
    async (locale, texts, late) => {
      const ann = { place: IN_HALLWAY }
      const [guest] = gameWith({}).guests
      const by = DAY + 7 * 60 + 15
      const breakfast = { what: "both", by } as const
      const eater = { ...guest, plan: "stay", room: "room-3", breakfast }
      const state = gameWith(
        { ann },
        { kitchen: { opensOn: 1 }, guests: [eater as typeof guest] },
      )
      await mount(at(state, by - 30), locale)
      const line = () => document.querySelector(".breakfast li")!
      expect([...line().children].map((each) => each.textContent)).toEqual(
        texts,
      )
      await show(at(state, by + 10))
      expect([...line().children].map((each) => each.textContent)).toEqual([
        ...texts,
        late,
      ])
      await show(at({ ...state, guests: [guest] }, by + 10))
      expect(document.querySelector(".breakfast")).toBeNull()
    },
  )

  it.each([
    ["en", ["On your tray: hot"], ["On your tray: cold"]],
    ["es", ["En tu bandeja: caliente"], ["En tu bandeja: frío"]],
  ] as const)(
    "says whether a tray in hand is hot: %s",
    async (locale, hot, cold) => {
      const lines = () =>
        [...document.querySelectorAll(".breakfast li")].map(
          ({ textContent }) => textContent,
        )
      const state = gameWith({ ann: { place: IN_HALLWAY } }, { step: 5000 })
      const having = (since: number): GameState => ({
        ...{ ...state, kitchen: { opensOn: 0 } },
        trays: {
          "breakfast-tray-1": {
            ...{ kind: "carried", by: "ann", eggs: "good", since },
          },
        },
      })
      await mount(having(4990), locale)
      expect(lines()).toEqual(hot)
      await show(having(0))
      expect(lines()).toEqual(cold)
    },
  )

  it.each([
    ["en", "There is no clean tray left: wash up."],
    ["es", "No queda ninguna bandeja limpia: hay que fregar."],
  ] as const)(
    "says in the kitchen that all trays are to be washed up: %s",
    async (locale, text) => {
      const place = innWorld.rooms[innWorld.kitchen!].markers.entrance
      const kitchen = { opensOn: 0, sink: CONFIG.breakfast.trays }
      await mount(gameWith({ ann: { place } }, { kitchen }), locale)
      expect(document.querySelector(".breakfast p")?.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "Hang up the key first: a tray takes both hands."],
    ["es", "Primero cuelga la llave: la bandeja ocupa las dos manos."],
  ] as const)(
    "says in the kitchen why a tray can't be taken with a key: %s",
    async (locale, text) => {
      const place = innWorld.rooms[innWorld.kitchen!].markers.entrance
      const state = gameWith({ ann: { place } }, { kitchen: { opensOn: 0 } })
      const keys = {
        ...state.keys,
        "room-1": { kind: "player", id: "ann" },
      } as const
      await mount({ ...state, keys }, locale)
      expect(document.querySelector(".breakfast p")?.textContent).toBe(text)
    },
  )

  it.each([
    ["en", ["toast: burnt!", "eggs: cooking"], "E Throw away the burnt toast"],
    [
      "es",
      ["tostadas: ¡se han quemado!", "huevos: haciéndose"],
      "E Tirar lo que se ha quemado: tostadas",
    ],
  ] as const)(
    "says on the note how far breakfast is, in the kitchen: %s",
    async (locale, texts, hint) => {
      const { furniture } = innWorld.rooms[innWorld.kitchen!]
      const { x, y, width, height } = furniture.find(
        ({ kind }) => kind === "toaster",
      )!
      const { playerHalfSize } = CONFIG
      const place = { x: x + width / 2, y: y + height + playerHalfSize + 1 }
      const kitchen = { opensOn: 0, toast: 1, eggs: 4990 }
      await mount(gameWith({ ann: { place } }, { step: 5000, kitchen }), locale)
      const lines = [...document.querySelectorAll(".breakfast li")]
      expect(lines.map((each) => each.textContent)).toEqual(texts)
      expect(hints()).toEqual([hint])
    },
  )

  it.each([
    [
      "en",
      "Wedding in the lobby at 15:00. Still to do: clean floor, lit fire, fresh coffee.",
      "The wedding ring rolled off. Find it!",
      "They're married! They left $45 on top.",
      "The wedding is off. They have their $90 back.",
    ],
    [
      "es",
      "Boda en el vestíbulo a las 15:00. Falta: suelo limpio, fuego encendido, café recién hecho.",
      "El anillo ha salido rodando. ¡A buscarlo!",
      "¡Se han casado! Han dejado $45 de propina.",
      "No hay boda. Se llevan sus $90.",
    ],
  ] as const)(
    "tells what a wedding still needs, and what came of it: %s",
    async (locale, plan, lost, married, off) => {
      const ann = { place: IN_HALLWAY }
      const hour = DAY + CONFIG.wedding.hour
      const told = async (
        minutes: number,
        how?: "wed" | "notReady" | "ruined",
      ) => {
        const seats = [null, null, null]
        const over = how && { over: { how, since: 1 } }
        const wedding = { booked: 0, hour, seats, ...over }
        const { width, height } = CONFIG.mudPatch
        const mud = [
          { id: "mud-1-pat", ...innWorld.desk, width, height, work: 0 },
        ]
        const state = at(gameWith({ ann }, { wedding, mud }), hour + minutes)
        await mount(state, locale)
        const news = document.querySelector(".news")!.textContent
        cleanup()
        return news
      }
      expect(await told(-5 * 60)).toBe(plan)
      expect(await told(CONFIG.wedding.ringFalls + 1)).toBe(lost)
      expect(await told(20, "wed")).toBe(married)
      expect(await told(20, "ruined")).toBe(off)
      expect(await told(1, "notReady")).toBe(off)
    },
  )

  it.each([
    ["en", "The clocks went back an hour last night. Not everybody knows."],
    ["es", "Esta noche se atrasó la hora. No todos se han enterado."],
  ] as const)(
    "tells in the morning that the clocks went back: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const due = [{ id: "clocks", at: 2 * DAY + CONFIG.newDay + 1 }]
      const troubles = { random: 1, day: 2, due, seen: [] }
      const state = gameWith({ ann }, { troubles })
      await mount(at(state, 2 * DAY + CONFIG.bedtime.wakeAt), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "The fire burns well. Guests at the desk wait longer."],
    ["es", "El fuego arde bien. En recepción esperan más tiempo."],
  ] as const)(
    "tells what a fire is good for that was just fed: %s",
    async (locale, text) => {
      const ann = { place: IN_HALLWAY }
      const fire = { fed: DAY + CONFIG.newDay, work: 0 }
      await mount(at(gameWith({ ann }, { fire }), fire.fed), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "The guest in Room 1 is at the front desk, to check out"],
    ["es", "El huésped de la habitación 1 espera en recepción para irse"],
  ] as const)(
    "tells who is elsewhere that a guest waits to check out: %s",
    async (locale, text) => {
      const [guest] = gameWith({}).guests
      const goer = { ...guest, plan: "checkOut", room: "room-1" } as const
      const ann = { place: IN_HALLWAY }
      await mount(gameWith({ ann }, { guests: [goer] }), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  it.each([
    ["en", "A new guest is at the front desk"],
    ["es", "Hay un huésped nuevo en recepción"],
  ] as const)(
    "tells who is elsewhere that somebody new asks for a room: %s",
    async (locale, text) => {
      const [guest] = gameWith({}).guests
      const asks = { ...guest, plan: "wait", cameLater: true } as const
      const ann = { place: IN_HALLWAY }
      await mount(gameWith({ ann }, { guests: [asks] }), locale)
      expect(document.querySelector(".news")!.textContent).toBe(text)
    },
  )

  describe("the plaque in the corner", () => {
    const ann = { place: IN_HALLWAY }
    const paid = { guest: "pat", room: "room-1", stars: 4, reasons: [] }
    /** What screen readers are told of it. */
    const readOut = () =>
      document.querySelector(".clock > .read-out")?.textContent
    /** What is drawn on it, which they skip. */
    const drawn = () =>
      [...document.querySelectorAll(".clock > [aria-hidden] text")].map(
        (each) => each.textContent,
      )

    it("has the date, the time and the money", async () => {
      await mount(gameWith({ ann }))
      expect(readOut()).toBe("Friday, Spring 13 05:32 $0")
      expect(drawn()).toEqual(["05:32", "Friday", "Spring 13", "$0"])
      await show(gameWith({ ann }, { step: 13 }))
      expect(readOut()).toBe("Friday, Spring 13 05:33 $0")
      expect(drawn()).toContain("05:33")
    })

    it("has all the money that guests have paid", async () => {
      const payments = [
        { ...paid, amount: 1000, fullPrice: 1000, paidAt: 7 },
        { ...paid, amount: 250, fullPrice: 250, paidAt: 8 },
      ]
      await mount(gameWith({ ann }, { payments, step: 9 }))
      expect(drawn()).toContain("$1,250")
    })

    it("has its bell shake while the phone rings", async () => {
      const quiet = gameWith({ ann })
      const rings = { by: quiet.guests[0].id, since: 0 }
      const isShaking = () =>
        document.querySelector(".clock .bell")?.classList.contains("shakes")
      await mount(quiet)
      expect(isShaking()).toBe(false)
      await show({ ...quiet, step: 1, phone: { ...quiet.phone, rings } })
      expect(isShaking()).toBe(true)
      await show({ ...quiet, step: 2 })
      expect(isShaking()).toBe(false)
    })

    it("is in Spanish too", async () => {
      await mount(gameWith({ ann }), "es")
      expect(readOut()).toBe("Viernes, 13 de primavera 05:32 $0")
      expect(drawn()).toEqual(["05:32", "Viernes", "13 de primavera", "$0"])
    })
  })

  describe("in the opening scene", () => {
    const place = IN_HALLWAY
    const scene = (...asked: string[]) =>
      gameWith(
        {
          ann: { place, ...(asked.includes("ann") && { skips: true }) },
          bob: { place, ...(asked.includes("bob") && { skips: true }) },
        },
        { step: 30, playFrom: null },
      )
    const skip = () => screen.queryByRole("button", { name: "Skip" })
    const pointer = (type: string, clientX: number, clientY = 0) =>
      fireEvent(window, new MouseEvent(type, { clientX, clientY }))

    it("is nothing at all until a key or the mouse is used", async () => {
      const container = await mount(scene())
      expect(container.textContent).toBe("")
      expect(skip()).toBeNull()
      // Still down from before, as the key that started the game
      fireEvent.keyDown(window, { key: "Enter", repeat: true })
      // A hand that rests on the mouse
      pointer("pointermove", 100)
      pointer("pointermove", 103)
      expect(skip()).toBeNull()

      fireEvent.keyDown(window, { key: "x" })
      expect(container.textContent).toBe("Skip")
      expect(controls.takeInput(null).interactPressed).toBe(false)
    })

    it.each(["pointermove", "pointerdown"])(
      "can be skipped with a click, after a %s",
      async (type) => {
        await mount(scene())
        pointer("pointermove", 100)
        pointer(type, 140)
        fireEvent.click(skip()!)
        expect(controls.takeInput(null).interactPressed).toBe(true)
        await show(gameWith({ ann: { place } }, { step: 31, playFrom: 31 }))
        expect(skip()).toBeNull()
        expect(document.querySelector(".clock")).not.toBeNull()
      },
    )

    it("tells who waits for whom, once one has asked to skip it", async () => {
      await mount(scene("ann"))
      const status = document.querySelector(".skip > [aria-live]")!
      expect(status.textContent).toBe("Waiting for the other player")
      expect(skip()).toBeNull()

      await show(scene("bob"))
      expect(status.textContent).toBe("The other player wants to skip")
      fireEvent.click(skip()!)
      expect(controls.takeInput(null).interactPressed).toBe(true)
    })

    it("calls the other player by name, if they have one", async () => {
      await mount(scene("ann"), "en", "ann", "Bo")
      const status = document.querySelector(".skip > [aria-live]")!
      expect(status.textContent).toBe("Waiting for Bo")
      await show(scene("bob"))
      expect(status.textContent).toBe("Bo wants to skip")
    })
  })

  describe("the manager's shout", () => {
    const { start } = bedsIn(innWorld)[0]
    const opening = (step: number) =>
      gameWith(
        { ann: { place: start }, bob: { place: IN_HALLWAY } },
        { step, playFrom: null },
      )

    it.each([
      ["en", "One minute!"],
      ["es", "¡Un momento!"],
    ] as const)("is in a bubble over them, in %s", async (locale, words) => {
      await mount(opening(199), locale)
      expect(document.querySelector(".shout")).toBeNull()
      await show(opening(206))
      const shout = screen.getByText(words)
      expect(shout.className).toContain("note")
      const { transform, visibility } = shout.parentElement!.style
      expect(visibility).toBe("visible")
      expect(transform).toMatch(/^translate/)
      await show(opening(300))
      expect(document.querySelector(".shout")).toBeNull()
    })

    it("is told to screen readers once, for both players", async () => {
      await mount(opening(190), "en", "bob")
      // There before it, or it wouldn't be read out
      const told = document.querySelector(".shouts")!
      expect(told.getAttribute("aria-live")).toBe("polite")
      const added: string[] = []
      const watcher = new MutationObserver((changes) => {
        for (const { addedNodes } of changes) {
          addedNodes.forEach(({ textContent }) => added.push(textContent!))
        }
      })
      watcher.observe(told, {
        ...{ childList: true, subtree: true, characterData: true },
      })
      for (let step = 190; step < 300; step += 5) {
        await show(opening(step), opening(step), 1, "bob")
      }
      expect(added).toEqual(["One minute!"])
      watcher.disconnect()
    })
  })

  describe("the texts of the staff", () => {
    const { start } = bedsIn(innWorld)[0]
    const [first] = sceneTexts()
    const SCENE = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
    const GET_UP = SCENE - CONFIG.scene.steps.getUp
    const opening = (step: number, playFrom: number | null = null) =>
      gameWith(
        { ann: { place: start }, bob: { place: IN_HALLWAY } },
        { step, playFrom },
      )
    const texts = () =>
      [...document.querySelectorAll(".text")].map((each) =>
        [...each.querySelectorAll("b, time, p")].map(
          (part) => part.textContent,
        ),
      )

    it.each([
      [
        "en",
        "Not coming in today, hon. My back. Didn't get to the open room either: Room 5, end of the hall.",
      ],
      [
        "es",
        "Hoy no voy, cielo. La espalda. Tampoco limpié la habitación libre: la 5, al final del pasillo.",
      ],
    ] as const)("say who, when and what, in %s", async (locale, sick) => {
      await mount(opening(first - 1), locale)
      expect(texts()).toEqual([])
      await show(opening(first))
      expect(texts()).toEqual([["Sally", "05:11", sick]])
    })

    it("are told to screen readers once, for both players", async () => {
      await mount(opening(first - 1), "en", "bob")
      const told = document.querySelector(".texts")!
      expect(told.getAttribute("aria-live")).toBe("polite")
      const added: string[] = []
      const watcher = new MutationObserver((changes) => {
        for (const { addedNodes } of changes) {
          addedNodes.forEach(({ textContent }) => added.push(textContent!))
        }
      })
      watcher.observe(told, {
        ...{ childList: true, subtree: true, characterData: true },
      })
      for (let step = first - 1; step < SCENE; step += 1) {
        await show(opening(step), opening(step), 1, "bob")
      }
      expect(added).toHaveLength(1)
      expect(added[0]).toMatch(/^Sally 05:11 Not coming in/)
      expect(document.activeElement).toBe(document.body)
      watcher.disconnect()
    })

    it("fade as they get up, and leave nothing behind", async () => {
      await mount(opening(GET_UP - 1))
      const isLeaving = () =>
        document.querySelector(".texts")!.getAttribute("data-leaving")
      expect(isLeaving()).toBe("false")
      await show(opening(GET_UP + 1))
      expect(isLeaving()).toBe("true")
      expect(texts()).toHaveLength(1)
      await show(opening(GET_UP + 15))
      expect(texts()).toEqual([])
    })

    it.each([first, GET_UP + 1])(
      "go at once when skipped at %s",
      async (step) => {
        await mount(opening(step))
        expect(texts()).not.toEqual([])
        await show(opening(step + 1, step + 1))
        expect(texts()).toEqual([])
      },
    )
  })

  it("hints at a tap, a hold, or both at once", async () => {
    await mount(gameWith({ ann: { place: BY_GUEST } }))
    expect(hints()).toEqual(["E Talk"])
    await show(gameWith({ ann: { place: BY_BED } }))
    expect(hints()).toEqual(["Hold E Make the bed"])
    await show(gameWith({ ann: { place: BY_DOOR } }, { mud: [MUD] }))
    expect(hints()).toEqual(["E Open the door", "Hold E Clean up the mud"])
    await show(gameWith({ ann: { place: IN_HALLWAY } }))
    expect(hints()).toEqual([])
  })

  it("marks what E would act on, which only the hint tells screen readers", async () => {
    const marks = () => [...document.querySelectorAll(".floating > .mark")]
    await mount(gameWith({ ann: { place: IN_HALLWAY } }))
    expect(marks()).toHaveLength(0)
    await show(gameWith({ ann: { place: BY_DOOR } }, { mud: [MUD] }))
    expect(marks()).toHaveLength(2)
    expect(marks().map((each) => each.getAttribute("aria-hidden"))).toEqual([
      "true",
      "true",
    ])
    await show(gameWith({ ann: { place: BY_DOOR, workIn: 0 } }, { mud: [MUD] }))
    expect(marks()).toHaveLength(0)
  })

  it("tells screen readers the hint, which no words float over anyone for", async () => {
    const container = await mount(gameWith({ ann: { place: IN_HALLWAY } }))
    // It has to be there before its text, or that may not be read out.
    const hint = container.querySelector(".hint")
    expect(hint?.getAttribute("aria-live")).toBe("polite")
    await show(gameWith({ ann: { place: BY_DOOR } }, { mud: [MUD] }))
    expect(container.querySelector(".hint")).toBe(hint)
    expect(hint?.children).toHaveLength(2)
    expect(container.querySelector(".floating")?.textContent).toBe("")
    expect(container.querySelector("kbd")).toBeNull()
  })

  it("is in the player's language", async () => {
    const both = gameWith({ ann: { place: BY_DOOR } }, { mud: [MUD] })
    await mount(both, "es")
    expect(hints()).toEqual(["E Abrir la puerta", "Mantén E Limpiar el barro"])
  })

  it("shows how far a job is, moving it along with every picture", async () => {
    const working = (work: number) =>
      gameWith(
        { ann: { place: IN_ROOM_1 }, bob: { place: BY_BED, workIn: 0 } },
        {
          fixtures: {
            ...gameWith({}).fixtures,
            "bed-1": { done: false, work },
          },
        },
      )
    await mount(working(0))
    expect(screen.queryByRole("progressbar")).toBeNull()

    await show(working(40), working(38), 0.5)
    const bar = screen.getByRole("progressbar", { name: "Making the bed" })
    const fill = bar.firstElementChild as HTMLElement
    const filled = () =>
      Number(/scaleX\((.*)\)/.exec(fill.style.transform)?.[1])
    expect(filled()).toBeCloseTo(39 / 80)
    expect(bar.getAttribute("aria-valuenow")).toBe("40")

    await show(working(40), working(38), 1)
    expect(filled()).toBeCloseTo(0.5)
    expect(bar.getAttribute("aria-valuenow")).toBe("50")

    await show(working(39), working(40))
    expect(screen.getByRole("progressbar", { name: "Unfinished" })).toBe(bar)
    expect(filled()).toBeCloseTo(39 / 80)
  })

  it("shows how far the unblocking of a toilet is", async () => {
    const [walkIn] = createGame(innWorld, { seed: 1, players: ["ann"] }).guests
    const [room, { bathroom }] = Object.entries(innWorld.guestRooms).find(
      ([, each]) => each.bathroom,
    )!
    const toilet = innWorld.rooms[bathroom!].furniture.find(
      ({ kind }) => kind === "toilet",
    )!
    const { workSteps } = CONFIG.toilet
    const unblocking = (work: number) => {
      const wants = { what: "toilet", since: 0, work } as const
      const { x, y, width, height } = toilet
      const place = {
        x: x + width / 2 + 1,
        y: y + height + CONFIG.playerHalfSize + 1,
      }
      const guests = [{ ...walkIn, plan: "stay", room, wants } as const]
      return gameWith({ ann: { place, workIn: 0 } }, { guests })
    }
    await mount(unblocking(1))
    await show(unblocking(workSteps / 2), unblocking(workSteps / 2 - 1))
    const bar = screen.getByRole("progressbar", {
      name: "Unblocking the toilet",
    })
    expect(bar.getAttribute("aria-valuenow")).toBe("50")
  })

  it("shows only the bar of a job, with no words or note around it", async () => {
    const withWork = (work: number) =>
      gameWith(
        { ann: { place: BY_BED, workIn: 0 } },
        {
          fixtures: {
            ...gameWith({}).fixtures,
            "bed-1": { done: false, work },
          },
        },
      )
    await mount(withWork(0))
    const isOnlyTheBar = () => {
      const bar = screen.getByRole("progressbar")
      expect(bar.closest(".floating")?.textContent).toBe("")
      expect(bar.closest(".note")).toBeNull()
    }

    await show(withWork(40), withWork(38))
    isOnlyTheBar()

    // Left unfinished
    await show(withWork(39), withWork(40))
    isOnlyTheBar()
  })

  it.each([
    ["en", "CHOMP!"],
    ["es", "¡ÑACA!"],
  ] as const)("has the word for a bite, in %s", async (locale, word) => {
    const left = CONFIG.goose.yelpSteps
    const bitten = { left, moveX: 0, moveY: 0 } as const
    const container = await mount(
      gameWith({ ann: { place: IN_HALLWAY, bitten } }),
      locale,
    )
    expect(container.querySelector(".chomp")?.textContent).toBe(word)
  })

  it.each([
    ["en", "BANG!"],
    ["es", "¡PUM!"],
  ] as const)("shouts of the front door in %s: %s", async (locale, word) => {
    const state = gameWith({ ann: { place: BY_GUEST } })
    const container = await mount(
      { ...state, wind: { blows: state.step } },
      locale,
    )
    expect(container.querySelector(".chomp")?.textContent).toBe(word)
  })

  it("shows that others listen to a guest, and what the guest says", async () => {
    await mount(telling("needsRoom"), "en", "bob")
    expect(screen.getAllByRole("img", { name: "Talking" })).toHaveLength(1)
    expect(screen.queryByRole("heading")).toBeNull()
    expect(document.querySelector(".said")).not.toBeNull()
  })

  describe("what a guest says", () => {
    const [first, second, ...rest] = createWords("en").sentences(
      "needsRoom",
      NOTHING,
    )
    const { steps: STAYS, stepsPerCharacter: PER } = CONFIG.sentence
    /** The first step of the second sentence, and of the fading of the first. */
    const NEXT = Math.ceil(STAYS + PER * first.length)
    const GOING = GOING_SECONDS * CONFIG.stepsPerSecond
    /** So many steps after the line began. */
    const after = (steps: number) => {
      const state = telling("needsRoom")
      return { ...state, step: state.players[0].talk!.since + steps }
    }
    const typed = () =>
      document.querySelector(".said .sentence:not(.going) .typed")?.textContent
    const going = () =>
      document.querySelector<HTMLElement>(".said .going:not([hidden])")

    it("types out over their head, a sentence at a time", async () => {
      await mount(after(0))
      expect(document.querySelector(".said")?.closest(".floating")).toBeTruthy()
      expect(typed()).toBe(first[0])
      await show(after(Math.floor(PER * 5)))
      expect(first.startsWith(typed()!)).toBe(true)
      expect(typed()!.length).toBeGreaterThan(1)
      expect(typed()!.length).toBeLessThan(first.length)
      await show(after(NEXT - 1))
      expect(typed()).toBe(first)
      expect(going()).toBeNull()
      await show(after(NEXT))
      expect(typed()).toBe(second[0])
    })

    it("has the one before rise and fade as the next comes", async () => {
      const opacity = () => Number(going()?.style.opacity)
      await mount(after(NEXT))
      expect(going()?.textContent).toBe(first)
      const atFirst = opacity()
      await show(after(NEXT + GOING / 2))
      expect(opacity()).toBeLessThan(atFirst)
      expect(opacity()).toBeGreaterThan(0)
      expect(going()?.style.translate).toMatch(/^0(px)? -/)
      await show(after(NEXT + GOING))
      expect(going()).toBeNull()
    })

    it("changes nothing on a picture at which nothing more is said", async () => {
      await mount(after(NEXT))
      const seen: MutationRecord[] = []
      const changes = new MutationObserver((records) => seen.push(...records))
      changes.observe(document.querySelector(".said")!, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
      })
      await show(after(NEXT))
      expect([...seen, ...changes.takeRecords()]).toEqual([])
      changes.disconnect()
    })

    it("keeps the last sentence, the question, until there is an answer", async () => {
      const all = [first, second, ...rest]
      const said = all.reduce(
        (sum, { length }) => sum + STAYS + PER * length,
        0,
      )
      await mount(after(Math.ceil(said) * 10))
      expect(typed()).toBe(all.at(-1))
    })

    it("is the same for everyone in the room", async () => {
      await mount(after(NEXT), "en", "bob")
      expect(typed()).toBe(second[0])
      expect(going()?.textContent).toBe(first)
    })

    it("is for nobody in another room", async () => {
      const state = after(NEXT)
      const cat = { id: "cat", place: IN_ROOM_1 }
      await mount({ ...state, players: [...state.players, cat] }, "en", "cat")
      expect(document.querySelector(".said")).toBeNull()
      expect(aloud()).toBeUndefined()
    })

    it("shows each sentence whole with reduced motion, which goes without rising", async () => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      }))
      await mount(after(0))
      expect(typed()).toBe(first)
      await show(after(NEXT + GOING / 2))
      expect(typed()).toBe(second)
      expect(going()?.style.translate ?? "").not.toMatch(/-/)
      vi.unstubAllGlobals()
    })

    describe("in a panic", () => {
      const scream = createWords("en").line("mouse", NOTHING)
      /** A guest beside Ann, so many steps into their scream. */
      const screaming = (steps: number, line: LineId = "mouse") => {
        const state = after(0)
        const says = { line, since: state.step }
        const { place } = state.players[0]
        return {
          ...state,
          step: state.step + steps,
          players: state.players.map(({ talk: _, ...player }) => {
            void _
            return player
          }),
          guests: state.guests.map((guest) => ({ ...guest, place, says })),
        }
      }
      const letters = () => [
        ...document.querySelectorAll<HTMLElement>(".said .bouncing .letter"),
      ]
      const isShown = (letter: HTMLElement) =>
        !letter.classList.contains("unsaid")
      const allTyped = PER * scream.length

      it("bounces letter by letter, one after the other, as it types out", async () => {
        await mount(screaming(0))
        const all = letters()
        expect(all.map(({ textContent }) => textContent).join("")).toBe(scream)
        expect(all.filter(isShown)).toHaveLength(1)
        const turns = all.map(({ style }) => style.getPropertyValue("--turn"))
        expect(new Set(turns).size).toBe(all.length)
        await show(screaming(allTyped))
        // They are the same letters, or they would jump.
        expect(letters()).toEqual(all)
        expect(letters().every(isShown)).toBe(true)
      })

      it("is told to screen readers whole, once", async () => {
        await mount(screaming(0))
        expect(aloud()).toBe(scream)
      })

      it("stands still with reduced motion", async () => {
        vi.stubGlobal("matchMedia", (query: string) => ({
          matches: query === "(prefers-reduced-motion: reduce)",
        }))
        await mount(screaming(0))
        expect(letters()).toEqual([])
        expect(typed()).toBe(scream)
        vi.unstubAllGlobals()
      })

      it("is only for who panics", async () => {
        await mount(screaming(allTyped, "mouseOut"))
        expect(letters()).toEqual([])
      })
    })

    describe("in their voice", () => {
      const voice = { pitch: pitchOf({ kind: "guest", id: "gus" }) }
      const blipsIn = (sentence: string) =>
        blipsOf(sentence).map(({ syllable }) => [
          "voice",
          { ...voice, syllable, loudness: 1 },
        ])
      /** A step at which the character at `at` of the first sentence shows. */
      const showing = (at: number) => after(PER * (at + 0.25))
      /** A picture for each character of the first sentence, as it types out. */
      const typeOut = async () => {
        for (let at = 0; at < first.length; at += 1) await show(showing(at))
      }

      it("babbles as a sentence types out, a blip every few letters", async () => {
        await mount(after(0))
        expect(play.mock.calls).toEqual(blipsIn(first).slice(0, 1))
        await typeOut()
        expect(play.mock.calls).toEqual(blipsIn(first))
        await show(after(NEXT))
        expect(play.mock.calls).toEqual([
          ...blipsIn(first),
          ...blipsIn(second).slice(0, 1),
        ])
      })

      it("piles up nothing that typed out unseen, as in a hidden tab", async () => {
        await mount(after(0))
        play.mockClear()
        await show(after(NEXT - 1))
        expect(play).not.toHaveBeenCalled()
        await show(after(NEXT))
        expect(play.mock.calls).toEqual(blipsIn(second).slice(0, 1))
      })

      it("is silent to someone who comes in after it was said", async () => {
        await mount(after(NEXT * 10))
        expect(play).not.toHaveBeenCalled()
      })

      it("is heard by everyone in the room, as loud as they are near, and nobody elsewhere", async () => {
        await mount(after(0), "en", "bob")
        const [{ place: bob }] = after(0).players.filter(
          ({ id }) => id === "bob",
        )
        const [{ place: guest }] = after(0).guests
        const loudness = heardAt(innWorld, after(0).doors, bob, guest, CONFIG)
        expect(loudness).toBeLessThan(1)
        const [[sound, how]] = blipsIn(first).slice(0, 1) as [[string, object]]
        expect(play.mock.calls).toEqual([[sound, { ...how, loudness }]])
        const state = after(0)
        const cat = { id: "cat", place: IN_ROOM_1 }
        play.mockClear()
        await mount({ ...state, players: [...state.players, cat] }, "en", "cat")
        expect(play).not.toHaveBeenCalled()
      })

      it("is a short babble when the words show whole, with reduced motion", async () => {
        vi.stubGlobal("matchMedia", (query: string) => ({
          matches: query === "(prefers-reduced-motion: reduce)",
        }))
        await mount(after(0))
        await typeOut()
        expect(play.mock.calls).toEqual(blipsIn(first).slice(0, BABBLE))
        vi.unstubAllGlobals()
      })
    })

    describe("when it is hummed", () => {
      /** The guest hums, with bob on their other side, so many steps in. */
      const humming = (steps: number, line: LineId = "hums") => {
        const state = telling("assigned")
        const { talk: _, ...ann } = state.players[0]
        void _
        const says = { line, since: 0 }
        return {
          ...{ ...state, step: steps, players: [ann, state.players[1]] },
          guests: state.guests.map((each) => ({ ...each, says })),
        }
      }
      const pitch = pitchOf({ kind: "guest", id: "gus" })
      const end = Math.ceil((TUNE_MS / 1000) * CONFIG.stepsPerSecond)
      const heardNotes = () =>
        play.mock.calls.map(([sound, how]) => [sound, how?.syllable])

      it("is a tune in their voice, a note at a time, and no babble", async () => {
        await mount(humming(0))
        for (let step = 1; step < end; step += 1) await show(humming(step))
        expect(heardNotes()).toEqual(TUNE.map((_, i) => ["hum", i]))
        for (const [, how] of play.mock.calls)
          expect(how).toMatchObject({ pitch, loudness: 1 })
        expect(typed()).toMatch(/^♪ .+ ♪$/)
      })

      it("ends as they are silent, and is as loud as they are near", async () => {
        await mount(humming(0), "en", "bob")
        const { doors, players, guests } = humming(0)
        const at = [players[1].place, guests[0].place] as const
        const loudness = heardAt(innWorld, doors, ...at, CONFIG)
        expect(play.mock.calls).toEqual([
          ["hum", { pitch, loudness, syllable: 0 }],
        ])
        play.mockClear()
        const state = humming(end)
        const silent = state.guests.map(({ says: _, ...guest }) => {
          void _
          return guest
        })
        await show({ ...state, guests: silent }, state, 1, "bob")
        expect(play).not.toHaveBeenCalled()
      })

      it("piles up no notes that went by unseen", async () => {
        await mount(humming(0))
        play.mockClear()
        const last = TUNE.at(-1)!
        await show(humming(((last.at + 20) / 1000) * CONFIG.stepsPerSecond))
        expect(heardNotes()).toEqual([["hum", TUNE.length - 1]])
      })

      it("is silent to who comes in between two notes", async () => {
        const long = TUNE.find(({ length }) => length > 400)!
        await mount(humming(((long.at + 300) / 1000) * CONFIG.stepsPerSecond))
        expect(play).not.toHaveBeenCalled()
      })
    })

    describe("when it is sung", () => {
      const pitch = pitchOf({ kind: "guest", id: "gus" })
      const [first, second] = MELODY
      /** The guest sings this line, so many steps in. */
      const singing = (steps: number, line: LineId) => {
        const state = telling("assigned")
        const { talk: _, ...ann } = state.players[0]
        void _
        const says = { line, since: 0 }
        return {
          ...{ ...state, step: steps, players: [ann, state.players[1]] },
          guests: state.guests.map((each) => ({ ...each, says })),
        }
      }
      const heardNotes = () => play.mock.calls.map(([, how]) => how?.syllable)
      const end = Math.ceil((PHRASE_MS / 1000) * CONFIG.stepsPerSecond)

      it("has each line its own phrase of the tune, in their voice", async () => {
        await mount(singing(0, "singsOn"))
        for (let step = 1; step < end; step += 1)
          await show(singing(step, "singsOn"))
        expect(heardNotes()).toEqual(second.map((_, i) => first.length + i))
        for (const [sound, how] of play.mock.calls) {
          expect(sound).toBe("song")
          expect(how).toMatchObject({ pitch, loudness: 1 })
          expect(how?.by).toBe("guest gus")
        }
        expect(typed()).toMatch(/^♪ .+ ♪$/)
      })

      it("is cut off as they are asked to keep it down", async () => {
        const state = singing(5, "sings")
        await mount(state)
        expect(cut).not.toHaveBeenCalled()
        const silent = state.guests.map(({ says: _, ...guest }) => {
          void _
          return guest
        })
        await show({ ...state, step: 6, guests: silent }, state)
        expect(cut).toHaveBeenCalledExactlyOnceWith("song", "guest gus")
      })
    })

    describe("as far as it is heard", () => {
      const { allTiles, noneTiles } = CONFIG.earshot
      /** So far from the guest that this much of what they say is heard. */
      const tilesFor = (heard: number) =>
        noneTiles - heard * (noneTiles - allTiles)
      /** Bob, so many tiles to the right of the guest, so many steps in. */
      const bobAt = (tiles: number, steps = 0) => {
        const state = after(steps)
        const [{ place }] = state.guests
        const bob = state.players.find(({ id }) => id === "bob")!
        const away = { x: place.x + tiles * CONFIG.unitsPerTile, y: place.y }
        // Their whole body on the lobby's floor, clear of its walls.
        const half = CONFIG.playerHalfSize
        const onFloor = innWorld.rooms.lobby.floors.some(
          ({ x, y, width, height }) =>
            away.x - half >= x &&
            away.x + half <= x + width &&
            away.y - half >= y &&
            away.y + half <= y + height,
        )
        expect(onFloor, `${tiles} tiles from the guest`).toBe(true)
        const players = state.players.map((each) =>
          each === bob ? { ...bob, place: away } : each,
        )
        return { ...state, players }
      }
      const said = () => document.querySelector<HTMLElement>(".said")!
      const look = () => {
        const { scale, opacity, filter } = said().style
        return {
          scale: Number(scale || 1),
          opacity: Number(opacity || 1),
          blur: Number(/blur\((.*)px\)/.exec(filter)?.[1] ?? 0),
        }
      }
      const shown = () =>
        [...said().querySelectorAll<HTMLElement>(".sentence")]
          .filter((each) => !each.hidden)
          .map(
            (each) =>
              each.querySelector(".typed")?.textContent ?? each.textContent,
          )
      const loudnesses = () =>
        play.mock.calls.map(([, how]) => how?.loudness ?? 1)

      it("is whole, clear and loud up to earshot's near end", async () => {
        await mount(bobAt(allTiles), "en", "bob")
        expect(look()).toEqual({ scale: 1, opacity: 1, blur: 0 })
        expect(loudnesses()).toEqual([1])
      })

      it("only gets smaller and quieter while it can be read clearly", async () => {
        await mount(bobAt(tilesFor(0.7)), "en", "bob")
        expect(look().scale).toBeLessThan(1)
        expect(look()).toMatchObject({ opacity: 1, blur: 0 })
        expect(typed()).toBe(first[0])
        expect(loudnesses()[0]).toBeCloseTo(0.7)
      })

      it("fades and blurs, box and all, past the middle of the way out", async () => {
        await mount(bobAt(tilesFor(0.7)), "en", "bob")
        const nearer = look()
        await show(bobAt(tilesFor(0.3)), undefined, 1, "bob")
        expect(look().scale).toBeLessThan(nearer.scale)
        expect(look().opacity).toBeLessThan(1)
        expect(look().blur).toBeGreaterThan(0)
        expect(typed()).toBe(first[0])
      })

      it("is only dots with a fifth left, and still dots out of earshot", async () => {
        await mount(bobAt(tilesFor(1 / 5)), "en", "bob")
        expect(shown()).toEqual(["· · ·"])
        await show(bobAt(noneTiles + 1, NEXT), undefined, 1, "bob")
        expect(shown()).toEqual(["· · ·"])
        expect(look().opacity).toBeGreaterThan(0)
        await show(bobAt(allTiles, NEXT), undefined, 1, "bob")
        expect(shown()).toEqual([first, second[0]])
      })

      it("is silent out of earshot", async () => {
        await mount(bobAt(noneTiles), "en", "bob")
        expect(play).not.toHaveBeenCalled()
      })

      it("is whole from further away when it is shouted", async () => {
        const state = bobAt(noneTiles)
        const guests = state.guests.map((guest) => ({
          ...guest,
          says: { line: "getOut", since: state.step } as const,
        }))
        const players = state.players.map(({ talk: _, ...player }) => {
          void _
          return player
        })
        await mount({ ...state, players, guests }, "en", "bob")
        expect(look()).toEqual({ scale: 1, opacity: 1, blur: 0 })
        expect(loudnesses()).toEqual([1])
      })

      it("is heard from Sally too", async () => {
        const state = bobAt(allTiles)
        const says = { line: "ohMyBack", since: state.step } as const
        const { place } = state.guests[0]
        await mount(
          {
            ...{ ...state, guests: [] },
            players: state.players.map(({ id, place }) => ({ id, place })),
            maid: { ...state.maid, here: { place, says } },
          },
          ...(["en", "bob"] as const),
        )
        expect(shown()).toEqual(["O"])
        expect(loudnesses()).toEqual([1])
      })

      it("is over the shut door that it is shouted through, and softer", async () => {
        const room = "room-3"
        const { hallwayEntrance, guestDestination } = innWorld.guestRooms[room]
        const door = innWorld.rooms.hallway.doors.find(
          ({ to }) => to.room === room,
        )!
        const [guest] = after(0).guests
        const says = { line: "getOut", since: 0 } as const
        const settled = { plan: "stay", room, waited: 0 } as const
        const state = gameWith(
          { ann: { place: hallwayEntrance } },
          { guests: [{ ...guest, ...settled, place: guestDestination, says }] },
        )
        await mount(state)
        const loudness = loudnesses()[0]
        expect(loudness).toBeGreaterThan(0)
        expect(loudness).toBeLessThan(1)
        expect(shown()).toEqual(["G"])
        const { style } = said().closest<HTMLElement>(".floating")!
        // Nothing has a size here.
        const { x, y } = overDoor(door)(pictureOf(state))!
        expect(style.transform).toBe(
          `translate(${Math.round(x)}px, ${Math.round(y)}px)`,
        )
      })

      it("is told to screen readers only while it can be read", async () => {
        await mount(bobAt(tilesFor(1 / 5)), "en", "bob")
        expect(aloud()).toBe("")
        await show(bobAt(allTiles), undefined, 1, "bob")
        expect(aloud()).toBe(first)
      })

      it("tells screen readers each sentence once, however often they come and go", async () => {
        await mount(bobAt(allTiles), "en", "bob")
        expect(aloud()).toBe(first)
        const seen: MutationRecord[] = []
        const changes = new MutationObserver((records) => seen.push(...records))
        changes.observe(document.querySelector(".aloud")!, {
          subtree: true,
          childList: true,
          characterData: true,
        })
        await show(bobAt(tilesFor(1 / 5)), undefined, 1, "bob")
        await show(bobAt(allTiles), undefined, 1, "bob")
        expect([...seen, ...changes.takeRecords()]).toEqual([])
        changes.disconnect()
        // Out of earshot as the next comes, and back: it is told then.
        await show(bobAt(tilesFor(1 / 5), NEXT), undefined, 1, "bob")
        expect(aloud()).toBe(first)
        await show(bobAt(allTiles, NEXT), undefined, 1, "bob")
        expect(aloud()).toBe(second)
      })

      it("draws nothing anew for a step too small to change how it is heard", async () => {
        const step = CONFIG.playerSpeed / CONFIG.unitsPerTile
        await mount(bobAt(tilesFor(0.32)), "en", "bob")
        expect(look().blur).toBeGreaterThan(0)
        const seen: MutationRecord[] = []
        const changes = new MutationObserver((records) => seen.push(...records))
        changes.observe(said(), {
          attributes: true,
          attributeFilter: ["style"],
        })
        await show(bobAt(tilesFor(0.32) + step / 4), undefined, 1, "bob")
        expect([...seen, ...changes.takeRecords()]).toEqual([])
        changes.disconnect()
      })

      it("is for each player as far as they are, in the same game", async () => {
        const state = bobAt(tilesFor(1 / 5))
        await mount(state)
        expect(shown()).toEqual([first[0]])
        expect(look()).toEqual({ scale: 1, opacity: 1, blur: 0 })
      })
    })

    it("is told to screen readers a sentence at a time, once each", async () => {
      await mount(after(0))
      const live = document.querySelector(".aloud")?.closest("[aria-live]")
      expect(live?.getAttribute("aria-live")).toBe("polite")
      expect(
        document.querySelector(".said")?.closest("[aria-hidden]"),
      ).toBeTruthy()
      expect(aloud()).toBe(first)
      await show(after(NEXT - 1))
      expect(aloud()).toBe(first)
      await show(after(NEXT))
      expect(aloud()).toBe(second)
      expect(document.querySelectorAll(".aloud")).toHaveLength(1)
    })
  })

  describe("what a player answers", () => {
    const answer = createWords("en").choice("offerRoom5", null)
    const { stepsPerCharacter: PER } = CONFIG.sentence
    /** Ann has just answered, and the guest goes on to what comes of it. */
    const answered = (steps: number) => {
      const talk = {
        guest: "gus",
        line: "willWait",
        since: 0,
      } as const
      const said = { choice: "offerRoom5", since: 0 } as const
      const state = gameWith({
        ann: { place: BY_GUEST, talk, said },
        bob: { place: IN_LOBBY },
      })
      return { ...state, step: steps }
    }
    /** What is typed over someone's head. */
    const typedOver = (person: { kind: "guest" | "player"; id: string }) => {
      const picture = pictureOf(answered(0), "bob")
      const head = overPerson(person)(picture)!
      const boxes = [...document.querySelectorAll<HTMLElement>(".floating")]
      const over = boxes.filter((each) => {
        const { x } = placeBy(
          "over",
          head,
          each.getBoundingClientRect(),
          picture.view,
        )
        return (
          each.style.transform.startsWith(`translate(${x}px,`) &&
          each.querySelector(".said")
        )
      })
      return over.map(
        (each) =>
          each.querySelector(".sentence:not(.going) .typed")?.textContent,
      )
    }
    const ann = { kind: "player", id: "ann" } as const

    it("types out over their head, for everyone in the room", async () => {
      await mount(answered(0), "en", "bob")
      expect(typedOver(ann)).toEqual([answer[0]])
      await show(answered(Math.ceil(PER * answer.length)))
      expect(typedOver(ann)).toEqual([answer])
      expect(typedOver({ kind: "guest", id: "gus" })).not.toContain(answer)
    })

    it("is for themselves too", async () => {
      await mount(answered(0))
      expect(typedOver(ann)).toEqual([answer[0]])
    })

    it("is for nobody in another room", async () => {
      const state = answered(0)
      const cat = { id: "cat", place: IN_ROOM_1 }
      await mount({ ...state, players: [...state.players, cat] }, "en", "cat")
      expect(document.querySelector(".said")).toBeNull()
    })

    it("is said in their voice, as loud as they are near", async () => {
      await mount(answered(0), "en", "bob")
      const state = answered(0)
      const [annAt, bobAt] = state.players.map(({ place }) => place)
      const loudness = heardAt(innWorld, state.doors, bobAt, annAt, CONFIG)
      const [{ syllable }] = blipsOf(answer)
      expect(play.mock.calls).toContainEqual([
        "voice",
        { pitch: pitchOf(ann), loudness, syllable },
      ])
    })

    it("is told to screen readers", async () => {
      await mount(answered(0), "en", "bob")
      const told = [...document.querySelectorAll(".aloud")].map(
        (each) => each.textContent,
      )
      expect(told).toContain(answer)
    })
  })

  it.each([
    ["en", "Away"],
    ["es", "Ausente"],
  ] as const)(
    "says over who is away that they are, in %s",
    async (locale, word) => {
      const ann = { place: IN_HALLWAY }
      const bob = { place: IN_HALLWAY }
      await mount(gameWith({ ann, bob: { ...bob, away: true } }), locale)
      expect(screen.getByText(word).closest(".floating")).not.toBeNull()
      await show(gameWith({ ann, bob }))
      expect(screen.queryByText(word)).toBeNull()
    },
  )

  describe("a conversation", () => {
    const button = (name: string) => screen.getByRole("button", { name })
    const tell = async (line: LineId) => {
      await show(telling(line))
      // The game's next step
      await act(async () => controls.takeInput(told(line)))
    }
    const marked = () =>
      screen
        .getAllByRole("button")
        .filter((each) => each.getAttribute("aria-current") === "true")
        .map((each) => within(each).getByText(/ /).textContent)

    beforeEach(async () => {
      await mount(telling("needsRoom"))
    })

    it("shows the answers by the player's head, in no box, and leaves what is said to the guest's", async () => {
      const answers = screen
        .getByRole("heading", { name: "Guest" })
        .closest("section")!
      expect(within(answers).queryByText(/That storm flooded/)).toBeNull()
      // The four answers, and Q
      expect(screen.getAllByRole("button")).toHaveLength(5)
      expect(marked()).toEqual([ROOM_5])
      expect(screen.queryByRole("button", { name: "Continue" })).toBeNull()
      expect(answers.classList.contains("note")).toBe(false)
      // Beside their head, on the side away from the guest, whose words are
      // over theirs, and no higher than those end. Over the head is for what the player says.
      const picture = pictureOf(telling("needsRoom"), "ann")
      const head = overPerson({ kind: "player", id: "ann" })(picture)!
      const guest = overPerson({ kind: "guest", id: "gus" })(picture)!
      const side = sideAwayFrom(head, guest)
      const none = { width: 0, height: 0 }
      const { x, y } = placeBy(side, head, none, picture.view, guest.y)
      const floating = answers.closest<HTMLElement>(".floating")
      expect(floating?.style.transform).toBe(`translate(${x}px, ${y}px)`)
    })

    it("has the answers on the side away from Sally, clear of her words", async () => {
      const asked = telling("sallyAsksForJoan")
      const [ann, ...others] = asked.players
      const state = {
        ...asked,
        // To the right of the player, and further from the camera
        maid: {
          ...asked.maid,
          here: { place: { x: ann.place.x + 3200, y: ann.place.y } },
        },
        players: [{ ...ann, talk: { ...ann.talk!, guest: SALLY } }, ...others],
      }
      await show(state)
      const picture = pictureOf(state, "ann")
      const head = overPerson({ kind: "player", id: "ann" })(picture)!
      const sally = overPerson({ kind: "maid", id: SALLY })(picture)!
      expect(sally.x).toBeGreaterThan(head.x)
      const none = { width: 0, height: 0 }
      const { x, y } = placeBy("left", head, none, picture.view, sally.y)
      const answers = screen.getByRole("list").closest<HTMLElement>(".floating")
      expect(answers?.style.transform).toBe(`translate(${x}px, ${y}px)`)
    })

    it("has the answers clear of the guest's words, from behind the guest too", async () => {
      const asked = telling("needsRoom")
      const [ann, ...others] = asked.players
      const { place } = asked.guests[0]
      // Further from the camera than the guest
      const behind = { ...ann, place: { ...place, x: place.x - 3200 } }
      const state = { ...asked, players: [behind, ...others] }
      await show(state)
      const picture = pictureOf(state, "ann")
      const over = (kind: "player" | "guest", id: string) =>
        overPerson({ kind, id })(picture)!
      const theirs = over("guest", "gus").y
      expect(over("player", "ann").y).toBeLessThan(theirs)
      const answers = screen.getByRole("list").closest<HTMLElement>(".floating")
      const y = Number(/, (.*)px\)/.exec(answers!.style.transform)![1])
      expect(y).toBe(Math.round(theirs))
    })

    it("shows nothing by the player's head on a line without answers, which ends by itself", async () => {
      await tell("willWait")
      expect(aloud()).toBe("Thank you.")
      expect(screen.queryByRole("heading")).toBeNull()
      expect(screen.queryByRole("button")).toBeNull()
    })

    it("has the guest name what they pay as they check out", async () => {
      const start = telling("checksOut")
      const stay = { room: "room-1", cameOn: -1, checksOut: 1 }
      const guests = [
        { ...start.guests[0], ...stay, plan: "checkOut" as const },
      ]
      const state = { ...start, guests, step: 0 }
      const [first] = createWords("en").sentences("checksOut", NOTHING)
      const { steps, stepsPerCharacter } = CONFIG.sentence
      const next = Math.ceil(steps + stepsPerCharacter * first.length)
      await show({ ...state, step: state.step + next })
      expect(aloud()).toBe("Here's my key, and 180 for the room.")
    })

    it("has the number that picks it on each answer, and Q under them", async () => {
      const onButtons = () =>
        screen.getAllByRole("button").map((each) => each.textContent)
      expect(onButtons()).toEqual([
        `1${ROOM_5}`,
        `2${MASTER}`,
        "3You can choose.",
        "4I'm sorry, we have no room.",
        "QI'll be right with you.",
      ])
      expect(button("I'll be right with you.").ariaKeyShortcuts).toBe("Q")
      // Screen readers are told it as a key, not as part of the answer.
      expect(button(ROOM_5).ariaKeyShortcuts).toBe("1")
      expect(button("You can choose.").ariaKeyShortcuts).toBe("3")
    })

    it("marks the choice at the cursor, which a mouse or Tab moves", async () => {
      await tell("needsRoom")
      const no = button("I'm sorry, we have no room.")
      fireEvent.pointerMove(no)
      expect(controls.cursor()).toBe("noRoomTonight")
      expect(marked()).toEqual(["I'm sorry, we have no room."])
      act(() => button(ROOM_5).focus())
      expect(controls.cursor()).toBe("offerRoom5")
      expect(marked()).toEqual([ROOM_5])
    })

    it("says they'll be right with the guest with a click on Q, which marks nothing", async () => {
      await tell("needsRoom")
      const later = button("I'll be right with you.")
      expect(fireEvent.mouseDown(later)).toBe(false)
      fireEvent.click(later)
      expect(marked()).toEqual([ROOM_5])
      expect(controls.takeInput(told("needsRoom")).choice).toBe("rightWithYou")
    })

    it("has one answer to the first guest, and no Q", async () => {
      const start = telling("needsRoom")
      const [ann, ...others] = start.players
      const talk = { ...ann.talk!, guest: FIRST_GUEST }
      const guests = [{ ...start.guests[0], id: FIRST_GUEST }]
      await show({ ...start, guests, players: [{ ...ann, talk }, ...others] })
      const answers = screen.getAllByRole("button")
      expect(answers.map((each) => each.textContent)).toEqual([
        "1Yes, I just need to go clean the room real quick.",
      ])
    })

    it("has no Q on the phone, whose caller can't be told to wait", async () => {
      const phone = innWorld.phone!
      const place = { x: phone.x, y: phone.y - 2000 }
      const talk = { guest: "gus", line: "asksForTowel", since: 0 }
      await show(
        gameWith(
          { ann: { place, talk } as const } as Parameters<typeof gameWith>[0],
          { step: askedAt("asksForTowel", 0) },
        ),
      )
      const answers = screen.getAllByRole("button")
      expect(answers.map((each) => each.textContent)).toEqual([
        "1Of course, I'll bring you one.",
        "2I'm on my way!",
      ])
    })

    it("says it in Spanish too", async () => {
      await mount(telling("needsRoom"), "es")
      expect(
        screen.getByRole("button", { name: "Enseguida estoy con usted." })
          .ariaKeyShortcuts,
      ).toBe("Q")
    })

    it("picks a choice with a click, without giving it focus", async () => {
      const no = button("I'm sorry, we have no room.")
      expect(fireEvent.mouseDown(no)).toBe(false)
      fireEvent.click(no)
      expect(controls.takeInput(told("needsRoom")).choice).toBe("noRoomTonight")
    })

    describe("with Tab and Enter", () => {
      const yes = ROOM_5
      const master = MASTER
      const no = "I'm sorry, we have no room."
      const step = async () => {
        let choice: string | null = null
        await act(async () => {
          ;({ choice } = controls.takeInput(told("needsRoom")))
        })
        return choice
      }
      /** What a browser does: a key clicks the button, unless it is stopped. */
      const pressOnFocused = (key: string, repeat = false) =>
        act(async () => {
          const focused = document.activeElement!
          if (fireEvent.keyDown(focused, { key, repeat })) {
            fireEvent.click(focused)
          }
        })
      beforeEach(async () => {
        await step()
        act(() => button(yes).focus())
      })

      it.each([
        ["answerDown", "Enter", master, "offerMaster"],
        ["answerUp", "Enter", no, "noRoomTonight"],
        ["answerDown", " ", master, "offerMaster"],
      ] as const)(
        "picks the one marked, after %s: %j",
        async (way, key, label, id) => {
          presses.push(way)
          await step()
          expect(marked()).toEqual([label])
          expect(document.activeElement).toBe(button(label))
          await pressOnFocused(key)
          expect(await step()).toBe(id)
        },
      )

      it("picks in the order pressed, even within a step", async () => {
        presses.push("answerUp")
        await pressOnFocused("Enter")
        expect(await step()).toBe("noRoomTonight")
        expect(marked()).toEqual([no])
      })

      it("picks only once for a key held down", async () => {
        await pressOnFocused("Enter", true)
        expect(await step()).toBeNull()
      })

      it("keeps focus and mark together when a mouse marks another", async () => {
        fireEvent.pointerMove(button(no))
        expect(document.activeElement).toBe(button(no))
        expect(marked()).toEqual([no])
      })

      it("picks what is clicked, marking it, wherever the cursor is", async () => {
        presses.push("answerDown")
        await step()
        // The mouse lay there all along.
        fireEvent.pointerDown(button(yes))
        expect(marked()).toEqual([yes])
        fireEvent.click(button(yes))
        expect(await step()).toBe("offerRoom5")
      })
    })

    it("never takes focus that isn't on a choice", async () => {
      await tell("needsRoom")
      presses.push("answerUp")
      await tell("needsRoom")
      expect(marked()).toEqual(["I'm sorry, we have no room."])
      expect(document.activeElement).toBe(document.body)
    })

    it("never leaves focus on a button of the next line", async () => {
      button(ROOM_5).focus()
      await tell("willWait")
      expect(document.activeElement).toBe(document.body)
    })

    it("is told to screen readers", () => {
      const live = screen.getByRole("heading").closest("[aria-live]")
      expect(live?.getAttribute("aria-live")).toBe("polite")
    })

    describe("with a guest who complains", () => {
      const started = telling("complaint")
      const guest = { ...started.guests[0], plan: "complain" } as const
      const state = {
        ...started,
        guests: [{ ...guest, room: "room-1", wrong: "both" as const }],
      }
      const ready = {
        ...state,
        fixtures: { ...state.fixtures, "bed-1": { done: true, work: 0 } },
        litter: lyingOnly(state.litter),
      }
      const see = async (now: GameState) => {
        await show(now)
        // The game's next step
        await act(async () => controls.takeInput(toldTo(innWorld, now, "ann")))
      }
      /** The answers on the buttons, without their numbers. */
      const onButtons = () =>
        within(screen.getByRole("list"))
          .getAllByRole("button")
          .map((each) => within(each).getByText(/ /).textContent)

      it("shows what was wrong, and the answers there are once they ask", async () => {
        await see({ ...state, step: 0 })
        expect(aloud()).toMatch(/the bed wasn't made,$/)
        expect(screen.queryByRole("list")).toBeNull()
        await see(state)
        expect(aloud()).toBe("I can't sleep in there like that.")
        expect(onButtons()).toEqual([
          "I'll get it ready.",
          "Room 2 is ready now.",
        ])
      })

      it("shows that the room can be gone back to, once a friend is done", async () => {
        await see(state)
        act(() => button("I'll get it ready.").focus())
        await see(ready)
        // It is still what they asked.
        expect(aloud()).toBe("I can't sleep in there like that.")
        expect(onButtons()).toEqual([
          "Your room is ready now.",
          "Room 2 is ready now.",
        ])
        expect(marked()).toEqual(["Your room is ready now."])
        // For whoever got to it with Tab
        expect(document.activeElement).toBe(button("Your room is ready now."))
      })

      it("marks an answer even before the game's next step knows it", async () => {
        await see(state)
        await show(ready)
        expect(marked()).toEqual(["Your room is ready now."])
      })
    })

    it("closes when it is over", async () => {
      await show(gameWith({ ann: { place: BY_GUEST } }))
      expect(screen.queryByRole("heading")).toBeNull()
      expect(screen.queryByRole("button")).toBeNull()
      expect(hints()).toEqual(["E Talk"])
    })
  })

  it("renders nothing again while it says the same", async () => {
    const words = createWords("en")
    const tap = vi.spyOn(words, "tap")
    render(
      <GameHud
        words={words}
        playing={{ world: innWorld, playerId: "ann", pictures, controls }}
      />,
    )
    await show(gameWith({ ann: { place: BY_GUEST } }))
    tap.mockClear()
    const { x } = BY_GUEST
    await show(
      gameWith({ ann: { place: { ...BY_GUEST, x: x + 300 } } }, { step: 1 }),
    )
    expect(tap).not.toHaveBeenCalled()
  })
})
