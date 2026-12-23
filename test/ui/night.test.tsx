// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { act, render } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { hudOf } from "@/src/ui/hud"
import { createPictures } from "@/src/ui/pictures"
import { createWords, type Locale } from "@/src/ui/words"
import { quietInn as inn } from "../quietInn"
import { gameWith, IN_LOBBY, pictureOf } from "./inn"

const { from } = CONFIG.bedtime
const BY_BED = inn.rooms["manager-room"].markers["by-bed"]
const BY_DESK = inn.rooms["manager-room"].markers["by-desk"]
type Someone = Omit<Player, "id">

/** So many minutes after one can go to bed. */
const evening = (
  players: Readonly<Record<string, Someone>>,
  later = 60,
): GameState =>
  gameWith(players, {
    step: stepsIn(from + later - CONFIG.startMinute, CONFIG),
  })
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
    expect(tells(-1)).toBe(false)
    expect(tells(0)).toBe(true)
    expect(tells(0, { inBed: 0 })).toBe(false)
    expect(tells(60)).toBe(false)
  })

  it.each([
    ["en", "It's getting late. You can go to bed in your room."],
    ["es", "Se hace tarde. Puedes irte a la cama en tu habitación."],
  ] as const)("is told of in words: %s", async (locale, text) => {
    const container = await mount(
      evening({ ann: { place: IN_LOBBY } }, 0),
      locale,
    )
    expect(container.querySelector(".news")!.textContent).toBe(text)
  })
})

describe("the night", () => {
  const dark = (container: HTMLElement) =>
    container.querySelector<HTMLElement>(".night")!.dataset.isDark

  it("is dark for who is in bed, with only the time to be seen", async () => {
    const container = await mount(evening({ ann: inBed }))
    expect(dark(container)).toBe("true")
    expect(container.querySelector(".in-bed")!.textContent).toBe("21:00")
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
      ...["21:00", "Waiting for Bob to go to bed", "E Get up"],
    ])
    expect(await said("en")).toContain(
      "Waiting for the other player to go to bed",
    )
    expect(await said("es", "Bob")).toEqual([
      ...["21:00", "Esperando a que Bob se acueste", "E Levantarse"],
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
