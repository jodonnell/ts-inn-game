// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { act, render } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import { ceremonyOf } from "@/src/sim/ceremony"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { GameHud } from "@/src/ui/GameHud"
import { hudOf } from "@/src/ui/hud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { SERVED } from "../ending"
import { quietInn as inn } from "../quietInn"
import { gameWith, IN_LOBBY, pictureOf } from "./inn"

const { from } = CONFIG.bedtime
const BY_BED = inn.rooms["manager-room"].markers["by-bed"]
const BY_DESK = inn.rooms["manager-room"].markers["by-desk"]
type Someone = Omit<Player, "id">

/** So many minutes after one can go to bed. */
const evening = (
  players: Readonly<Record<string, Someone>>,
  later = 120,
): GameState =>
  gameWith(players, {
    visit: SERVED.visit,
    step: stepsIn(from + later - CONFIG.startMinute, CONFIG),
  })
/** To the second evening: the first day has an ending of its own. */
const TOMORROW = MINUTES_PER_DAY
const hudFor = (current: GameState, id = "ann") =>
  hudOf(inn, { previous: current, current, alpha: 1 }, id, CONFIG)!
const inBed = { place: BY_BED, inBed: 0 }

const mount = async (
  state: GameState,
  locale: Locale = "en",
  friend?: string,
) => {
  const pictures = createPictures()
  const playing = {
    ...{ world: inn, playerId: "ann", pictures, friend },
    controls: createControls([]),
  }
  const { container } = render(
    <GameHud words={createWords(locale)} playing={playing} />,
  )
  await act(async () => pictures.show(pictureOf(state)))
  return container
}

describe("the bed in the evening", () => {
  it("is marked, with what E does there", () => {
    const bed = inn.rooms["manager-room"].furniture.find(
      ({ kind }) => kind === "bed",
    )!
    const { x, y, width, height } = bed
    expect(hudFor(evening({ ann: { place: BY_BED } }))).toMatchObject({
      tap: { kind: "goToBed" },
      marks: [{ kind: "bed", area: { x, y, width, height } }],
    })
    expect(createWords("en").tap({ kind: "goToBed" })).toBe("Go to bed")
    expect(createWords("es").tap({ kind: "goToBed" })).toBe("Irse a la cama")
  })

  it("is told of for a moment, to those who are up", () => {
    const tells = (later: number, change = {}) =>
      hudFor(evening({ ann: { place: IN_LOBBY, ...change } }, later)).isLate
    expect(tells(TOMORROW - 1)).toBe(false)
    expect(tells(TOMORROW)).toBe(true)
    expect(tells(TOMORROW, { inBed: 1 })).toBe(false)
    expect(tells(TOMORROW + 60)).toBe(false)
  })

  it.each([
    ["en", "It's getting late. You can go to bed in your room."],
    ["es", "Se hace tarde. Puedes irte a la cama en tu habitación."],
  ] as const)("is told of in words: %s", async (locale, text) => {
    const container = await mount(
      evening({ ann: { place: IN_LOBBY } }, TOMORROW),
      locale,
    )
    expect(container.querySelector(".news")!.textContent).toBe(text)
  })
})

describe("an hour before midnight", () => {
  const { warnsAt, at: midnight } = CONFIG.bedtime.falls
  const LATE = TOMORROW + warnsAt - from

  it("tells who is still up that they will fall asleep where they are", () => {
    const tells = (later: number, change = {}) =>
      hudFor(evening({ ann: { place: IN_LOBBY, ...change } }, later)).isLastCall
    expect(tells(LATE - 1)).toBe(false)
    expect(tells(LATE)).toBe(true)
    expect(tells(LATE, { inBed: 1 })).toBe(false)
    expect(tells(LATE + (midnight - warnsAt) / 2)).toBe(false)
  })

  it.each([
    [
      "en",
      "An hour to midnight. Be in bed by then, or you'll fall asleep where you are.",
    ],
    [
      "es",
      "Falta una hora para medianoche. Acuéstate antes o te dormirás donde estés.",
    ],
  ] as const)("does so in words: %s", async (locale, text) => {
    const container = await mount(
      evening({ ann: { place: IN_LOBBY } }, LATE),
      locale,
    )
    expect(container.querySelector(".news")!.textContent).toBe(text)
  })
})

describe("somebody asleep on the floor", () => {
  const { at: midnight } = CONFIG.bedtime.falls
  const NIGHT = midnight - from + 30
  const onFloor = { place: IN_LOBBY, inBed: 0 }
  const night = (container: HTMLElement) =>
    container.querySelector<HTMLElement>(".night")!.dataset

  it("can be seen by whoever plays them, until all pages are closed", async () => {
    const reads = evening({ ann: { ...onFloor, reads: 0 } }, NIGHT)
    expect(night(await mount(reads)).isDim).toBe("true")
    const closed = evening({ ann: onFloor }, NIGHT)
    expect(night(await mount(closed)).isDim).toBe("false")
    const inBedAndReads = evening({ ann: { ...inBed, reads: 0 } }, NIGHT)
    expect(night(await mount(inBedAndReads)).isDim).toBe("false")
  })

  it("is there before the report is", () => {
    const { steps } = ceremonyOf([], CONFIG)
    const hudWith = (reads: number) =>
      hudFor(evening({ ann: { ...onFloor, reads } }, NIGHT))
    expect(hudWith(steps + 1).report).toBeNull()
    expect(hudWith(steps + 1).isDim).toBe(true)
    expect(hudWith(steps).report).not.toBeNull()
  })

  it("isn't said to be in bed", async () => {
    const state = evening({ ann: { place: IN_LOBBY }, bob: onFloor }, NIGHT)
    expect((await mount(state)).textContent).toContain("Asleep on the floor")
    expect((await mount(state, "es")).textContent).toContain(
      "Duerme en el suelo",
    )
    expect((await mount(state)).textContent).not.toContain("In bed")
  })

  it("isn't told how to get up, as nobody can after midnight", async () => {
    const reads = { ...onFloor, reads: 0 }
    const waits = (later: number) =>
      mount(evening({ ann: inBed, bob: reads }, later))
    expect((await waits(NIGHT)).textContent).not.toContain("Get up")
    expect((await waits(60)).textContent).toContain("Get up")
  })
})

describe("the night", () => {
  const dark = (container: HTMLElement) =>
    container.querySelector<HTMLElement>(".night")!.dataset.isDark

  it("is dark for who is in bed, with only the time to be seen", async () => {
    const container = await mount(evening({ ann: inBed }))
    expect(dark(container)).toBe("true")
    expect(container.querySelector(".in-bed")!.textContent).toBe("22:00")
    const up = await mount(evening({ ann: { place: BY_BED } }))
    expect(dark(up)).toBe("false")
    expect(up.querySelector(".in-bed")).toBeNull()
  })

  it("says who it waits for, and how to get up again", async () => {
    const waiting = evening({ ann: inBed, bob: { place: BY_DESK } })
    const said = async (locale: Locale, friend?: string) =>
      [
        ...(await mount(waiting, locale, friend)).querySelectorAll(".in-bed p"),
      ].map((each) => each.textContent)
    expect(await said("en", "Bob")).toEqual([
      ...["22:00", "Waiting for Bob to go to bed", "E Get up"],
    ])
    expect(await said("en")).toContain(
      "Waiting for the other player to go to bed",
    )
    expect(await said("es", "Bob")).toEqual([
      ...["22:00", "Esperando a que Bob se acueste", "E Levantarse"],
    ])
  })

  it("says that the other is in bed too, and still reads", async () => {
    const reading = evening({ ann: inBed, bob: { ...inBed, reads: 0 } })
    const said = async (locale: Locale, friend?: string) =>
      (await mount(reading, locale, friend)).querySelector(".in-bed")!
        .textContent
    expect(await said("en", "Bob")).toContain("Waiting for Bob to finish")
    expect(await said("en")).toContain("Waiting for the other player to finish")
    expect(await said("es", "Bob")).toContain("Esperando a que Bob termine")
  })

  it("says that somebody is about in their sleep, and how to get up", async () => {
    const state = evening({ ann: inBed })
    const [guest] = state.guests
    const walks: Guest = {
      ...{ ...guest, plan: "stay", room: "room-1" },
      doing: { sleepwalks: "about", steps: 0 },
    }
    const about = { ...state, guests: [walks] }
    expect(hudFor(about).inBed).toBe("disturbed")
    const said = async (locale: Locale) =>
      [...(await mount(about, locale)).querySelectorAll(".in-bed p")].map(
        (each) => each.textContent,
      )
    expect(await said("en")).toEqual([
      ...["22:00", "Somebody is walking about in the hallway", "E Get up"],
    ])
    expect(await said("es")).toEqual([
      ...["22:00", "Alguien anda por el pasillo", "E Levantarse"],
    ])
  })

  it("shows nothing that is said or going on around the bed", () => {
    const talking = evening({
      ann: inBed,
      bob: { place: BY_DESK, said: { choice: "goodEvening", since: 0 } },
    })
    const state = {
      ...talking,
      players: talking.players.map((each) =>
        each.said
          ? { ...each, said: { ...each.said, since: talking.step } }
          : each,
      ),
    }
    expect(hudFor(state)).toMatchObject({
      ...{ inBed: "waiting", tap: null, marks: [], saying: [] },
    })
    expect(hudFor(state, "bob").saying).toHaveLength(1)
  })

  it("tells who is up that the other is in bed", async () => {
    const state = evening({ ann: { place: BY_DESK }, bob: inBed })
    expect(hudFor(state).asleep).toEqual([{ kind: "player", id: "bob" }])
    expect((await mount(state)).textContent).toContain("In bed")
    expect((await mount(state, "es")).textContent).toContain("En la cama")
  })
})

describe("the report at the end of the day", () => {
  const reading = (payments: GameState["payments"] = []) => ({
    ...evening({ ann: { ...inBed, reads: 0 } }),
    payments,
  })
  const pat = {
    guest: "pat",
    room: "room-1",
    amount: 180,
    fullPrice: 180,
    stars: 4,
    reasons: [],
  }
  const kim = {
    ...{ guest: "kim", room: "room-2", amount: 50, stars: 2 },
    fullPrice: 100,
    reasons: ["longWait", "mouse"] as const,
  }
  const partsOf = (container: HTMLElement) =>
    [...container.querySelectorAll(".report dt, .report dd")].map((each) =>
      [
        // What only counts up on screen is left out.
        [...each.childNodes]
          .filter(
            (node) =>
              !(node instanceof Element && node.matches("[aria-hidden]")),
          )
          .map(({ textContent }) => textContent)
          .join(""),
        each.querySelector("[aria-label]")?.getAttribute("aria-label"),
      ]
        .filter(Boolean)
        .join(", "),
    )

  it("tells of the money and of each who checked out, with their stars", async () => {
    const container = await mount(
      reading([
        { ...pat, paidAt: 10 },
        { ...kim, paidAt: 20 },
      ]),
    )
    expect(container.querySelector("h2")!.textContent).toBe("End of the day")
    expect(partsOf(container).slice(0, 8)).toEqual([
      ...["Taken in today", "$230", "Checked out"],
      "Room 1 $180, 4 out of 5 stars",
      "Room 2 $50, 2 out of 5 stars",
      "They waited a long time.",
      "There was a mouse in their room.",
      "They paid $50 less.",
    ])
    expect(container.querySelector(".report button")!.textContent).toBe(
      "Continue",
    )
  })

  it("says so if nobody did", async () => {
    const parts = partsOf(await mount(reading()))
    expect(parts.slice(0, 4)).toEqual([
      ...["Taken in today", "$0", "Checked out", "Nobody today."],
    ])
  })

  it("tells only of the money of that day, with its name for screen readers", async () => {
    const state = reading([{ ...pat, paidAt: 10 }])
    const tomorrow = {
      ...state,
      step: state.step + CONFIG.stepsPerDay,
      players: state.players.map((each) => ({ ...each, inBed: 1 })),
    }
    const container = await mount(tomorrow)
    expect(partsOf(container).slice(0, 3)).toEqual([
      ...["Taken in today", "$0", "Checked out"],
    ])
    expect(container.textContent).not.toContain("$180")
    const name = container.querySelector(".takings dt")!
    expect(name.className).toBe("read-out")
  })

  it("says who checks out on the next day, with about how much that brings", async () => {
    const state = reading()
    const [guest] = state.guests
    const stays = { ...guest, plan: "stay", cameOn: 0, checksOut: 1 } as const
    const guests: Guest[] = [
      { ...stays, id: "kim", room: "room-2" },
      { ...stays, id: "pat", room: "room-1" },
    ]
    const said = async (all: readonly Guest[], locale: Locale = "en") => {
      const container = await mount({ ...state, guests: all }, locale)
      return [...container.querySelectorAll(".leaving")].map(
        ({ textContent }) => textContent,
      )
    }
    expect(await said(guests)).toEqual([
      "The master bedroom checks out: about $90",
      "Room 2 checks out: about $50",
      "About $140 in all",
    ])
    expect(await said(guests.slice(0, 1))).toEqual([
      "Room 2 checks out: about $50",
    ])
    expect(await said([])).toEqual(["Nobody checks out."])
    expect(await said(guests, "es")).toEqual([
      "Se va la habitación principal: unos $90",
      "Se va la habitación 2: unos $50",
      "Unos $140 en total",
    ])
  })

  it("is in Spanish too", async () => {
    const container = await mount(reading([{ ...pat, paidAt: 10 }]), "es")
    expect(container.querySelector("h2")!.textContent).toBe("Fin del día")
    expect(partsOf(container)[3]).toMatch(/^Habitación 1 \$180/)
    expect(container.querySelector(".report button")!.textContent).toBe(
      "Continuar",
    )
  })
})

describe("what comes at the end of the day, with a friend", () => {
  const reading = { ...inBed, reads: 0 }
  const told = async (
    others: Readonly<Record<string, Someone>>,
    locale: Locale = "en",
    friend?: string,
  ) => {
    const state = evening({ ann: reading, ...others })
    const container = await mount(state, locale, friend)
    return container.querySelector(".report .other")?.textContent ?? null
  }

  it("says whether they still read, or are ready for the next day", async () => {
    expect(await told({ bob: reading }, "en", "Bob")).toBe(
      "Bob is still reading",
    )
    expect(await told({ bob: inBed }, "en", "Bob")).toBe(
      "Bob is ready for the next day",
    )
    expect(await told({ bob: { place: BY_DESK } }, "en", "Bob")).toBe(
      "Bob is still up",
    )
    expect(await told({ bob: inBed })).toBe(
      "The other player is ready for the next day",
    )
    expect(await told({ bob: inBed }, "es", "Bob")).toBe(
      "Bob está listo para el día siguiente",
    )
  })

  it("says nothing of it to who plays alone, or whose friend is gone", async () => {
    expect(await told({})).toBeNull()
    expect(await told({ bob: { ...inBed, away: true } })).toBeNull()
  })

  it("is closed by each for themselves", () => {
    let state = evening({ ann: reading, bob: reading })
    const goOn = { ...NO_INPUT, choice: "goOn" } as const
    state = tick(inn, state, { ann: goOn })
    const [ann, bob] = state.players
    expect([ann.page, bob.page]).toEqual(["mortgage", undefined])
    expect(bob.reads).toBe(0)
  })
})
