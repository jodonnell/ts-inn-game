// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { createControls } from "@/src/session/controls"
import { createEars, type Sound } from "@/src/session/sounds"
import { CONFIG } from "@/src/sim/config"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords, type Locale } from "@/src/ui/words"
import {
  DAY_OPENED,
  grownInn,
  grownState,
  innWithWing,
  wing,
  WING,
} from "../sim/grownInn"
import { FLOOR, floor, tallState } from "../sim/tallInn"
import { at, DAY } from "../sim/saturday"
import { pictureOf } from "./inn"

/* A wing of the inn, as it is sold, told of and gone about in: see sim/wings.ts. */

const { price, buildDays } = CONFIG.wing
const [FIRST] = wing.guestRooms
const BEFORE_ROOM = grownInn.guestRooms[FIRST].hallwayEntrance

const mount = async (state: GameState, locale: Locale = "en") => {
  const controls = createControls([])
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<GameHud words={createWords(locale)} playing={playing} />)
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  return show
}

it.each<[Locale, string, string]>([
  [
    "en",
    "A new wing",
    `${wing.guestRooms.length} more rooms, ${wing.boardedUp.length} of them boarded up. It takes ${buildDays} days to build.`,
  ],
  [
    "es",
    "Un ala nueva",
    `${wing.guestRooms.length} habitaciones más, ${wing.boardedUp.length} de ellas tapiadas. La obra dura ${buildDays} días.`,
  ],
])("is in the shop in %s", async (locale, name, about) => {
  const place = innWorld.rooms["manager-room"].markers["by-bed"]
  const state: GameState = {
    ...innWithWing(DAY_OPENED, null),
    players: [{ id: "ann", place, inBed: DAY_OPENED, page: "shop", reads: 0 }],
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4, amount: price },
        ...{ fullPrice: price, reasons: [], paidAt: 0 },
      },
    ],
  }
  const show = await mount(state, locale)
  const find = () =>
    screen.queryByRole("button", { name: `${name}, $${price}` })
  for (let i = 0; i < 20 && !find(); i += 1)
    fireEvent.click(document.querySelector(".turns.next")!)
  expect(screen.getByRole("dialog").textContent).toContain(about)
  fireEvent.click(find()!)
  expect(await show(state)).toBe(`wing:${WING}`)
})

it.each<[Locale, string, string]>([
  [
    "en",
    "A floor above",
    `Up new stairs, ${floor.guestRooms.length} more rooms, ${floor.boardedUp.length} of them boarded up. It takes ${buildDays} days to build.`,
  ],
  [
    "es",
    "Una planta más",
    `Por una escalera nueva, ${floor.guestRooms.length} habitaciones más, ${floor.boardedUp.length} de ellas tapiadas. La obra dura ${buildDays} días.`,
  ],
])("is followed by a floor in the shop in %s", async (locale, name, about) => {
  const place = innWorld.rooms["manager-room"].markers["by-bed"]
  const state: GameState = {
    ...grownState,
    players: [{ id: "ann", place, inBed: DAY_OPENED, page: "shop", reads: 0 }],
  }
  await mount(state, locale)
  const find = () => screen.queryByText(name)
  for (let i = 0; i < 20 && !find(); i += 1)
    fireEvent.click(document.querySelector(".turns.next")!)
  expect(screen.getByRole("dialog").textContent).toContain(about)
})

describe("once it is open", () => {
  const inWing: GameState = {
    ...grownState,
    players: [{ id: "ann", place: BEFORE_ROOM }],
  }

  it.each<[Locale, string]>([
    ["en", "The new wing is open. Its rooms are filthy."],
    ["es", "El ala nueva está abierta. Sus habitaciones están sucísimas."],
  ])("is told of on its first morning in %s", async (locale, text) => {
    const morning = at(inWing, DAY_OPENED * DAY + CONFIG.bedtime.wakeAt)
    await mount(morning, locale)
    expect(document.querySelector(".news")!.textContent).toContain(text)
  })

  it.each<[Locale, string]>([
    ["en", "The floor above is open. Its rooms are filthy."],
    [
      "es",
      "La planta de arriba está abierta. Sus habitaciones están sucísimas.",
    ],
  ])("has the floor over it told of in %s", async (locale, text) => {
    const players = [{ id: "ann", place: BEFORE_ROOM }]
    const opened = tallState.wings![FLOOR].opensOn
    const wing = { ...tallState.wings![WING], opensOn: opened - 1 }
    const wings = { ...tallState.wings, [WING]: wing }
    const minutes = opened * DAY + CONFIG.bedtime.wakeAt
    await mount(at({ ...tallState, players, wings }, minutes), locale)
    const news = document.querySelector(".news")!.textContent
    expect(news).toContain(text)
    expect(news).not.toContain(createWords(locale).wingNew())
  })

  it("has what can be done there shown, from the state before on", async () => {
    const place = innWorld.desk
    const before = { ...innWithWing(DAY_OPENED, DAY_OPENED) }
    const show = await mount({ ...before, players: [{ id: "ann", place }] })
    await show(inWing)
    expect(document.querySelector(".hint")).not.toBeNull()
  })

  it("has its doors heard", () => {
    const heard: Sound[] = []
    const listen = createEars({
      ...{ world: innWorld, playerId: "ann", loop() {}, hush() {} },
      play: (sound) => heard.push(sound),
    })
    const door = grownInn.rooms[wing.hallway].doors.find(
      ({ to }) => to.room === FIRST,
    )!
    const place = innWorld.desk
    listen({
      ...innWithWing(DAY_OPENED, DAY_OPENED),
      players: [{ id: "ann", place }],
    })
    listen(inWing)
    listen({ ...inWing, doors: { ...inWing.doors, [door.id]: true } })
    expect(heard).toContain("unlatch")
  })
})
