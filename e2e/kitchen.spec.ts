import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { serveDinner } from "@/src/sim/dinner"
import { lyingAt } from "@/src/sim/loose"
import { MENU } from "@/src/sim/menu"
import { FILLINGS } from "@/src/sim/recipes"
import { innWorld } from "@/src/sim/rooms"
import {
  type Course,
  type Filling,
  type GameState,
  type Kitchen,
} from "@/src/sim/state"
import { freeOnPass, placesOnPass } from "@/src/sim/pass"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { spotIn } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"
import { busyMorning } from "../test/sim/busyMorning"

const AT = spotIn("kitchen", 6, 3.2)
const [{ takes, burnsAfter }] = CONFIG.recipes.eggs.steps

test("all meals, from raw eggs to the dishes, make no shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm: GameState = {
    ...momentAt(24 + 7.5, AT),
    ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0 } },
  }
  const { step } = calm
  const inHand = { kind: "carried", by: "ann", since: step - 1 } as const
  const made = (minutes: number): Partial<GameState> => {
    const since = step - stepsIn(minutes, CONFIG)
    return { kitchen: { opensOn: 0, eggs: since, toast: since } }
  }
  await showInn(page, calm)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  // All that can be bought, as it is made, stands under the lamp and is on slips
  const menu = Object.fromEntries(MENU.map((id) => [id, 0]))
  const since = step - stepsIn(1, CONFIG)
  const { traySize } = CONFIG.breakfast
  const [first, second] = placesOnPass(innWorld, CONFIG).map((place) => ({
    ...lyingAt(place, traySize),
    ...{ since, warm: step - 1 },
  }))
  const full: Kitchen = { opensOn: 0, menu }
  const onSlips = (what: readonly Course[], fillings?: readonly Filling[]) =>
    calm.guests.map((guest) => ({
      ...{ ...guest, room: "room-1", plan: "stay" as const },
      breakfast: { what, by: 31 * 60, ...(fillings && { fillings }) },
    }))
  const bought: Partial<GameState>[] = [
    { kitchen: full },
    ...([0, 1, 2] as const).map((stage) => ({
      kitchen: {
        ...{ ...full, pancakes: since, soup: since, pressed: step - 1 },
        ...{ eggs: since, bacon: since },
        ...(stage > 0 && { stage: { pancakes: 1, soup: stage } }),
      },
    })),
    {
      kitchen: full,
      guests: onSlips(["pancakes", "juice"]),
      trays: {
        "breakfast-tray-1": { ...first, pancakes: "good", juice: "good" },
        "breakfast-tray-2": {
          ...{ ...second, soup: "good", sandwich: "good" },
          fillings: FILLINGS,
        },
      },
    },
    {
      kitchen: full,
      guests: onSlips(["soup", "sandwich"], FILLINGS),
      trays: {
        "breakfast-tray-1": {
          ...{ ...inHand, eggs: "good", toast: "good", bacon: "good" },
        },
      },
    },
    { kitchen: full, trays: { pot: { ...inHand, soup: "burnt" } } },
    { kitchen: full, trays: { skillet: { ...inHand, pancakes: "burnt" } } },
  ]
  const moments: Partial<GameState>[] = [
    ...bought,
    // Raw, ready, soon too late, and burnt
    ...[
      takes / 2,
      takes,
      takes + 0.8 * burnsAfter!,
      takes + 2 * burnsAfter!,
    ].map(made),
    { trays: { pan: { ...inHand, eggs: "burnt" } } },
    { trays: { "breakfast-tray-1": { ...inHand, eggs: "good" } } },
    {
      kitchen: { opensOn: 0, sink: 1, rack: 1 },
      guests: calm.guests.map((guest) => ({
        ...{ ...guest, room: "room-1", plan: "stay" },
        breakfast: { what: ["toast", "eggs"], by: 31 * 60 },
      })),
    },
  ]
  for (const moment of moments) {
    await showInn(page, { ...calm, ...moment })
    expect(await programs()).toBe(before)
  }
})

test("the chef, with his knife, his coffee and a tray that is ready, makes none either @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const calm: GameState = {
    ...momentAt(24 + 7.5, AT),
    ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0 } },
  }
  await showInn(page, calm)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  const chef = (doing: object): GameState["chef"] => ({
    hired: [1],
    here: { place: spotIn("kitchen", 5, 3.2), ...doing },
  })
  const { guests } = busyMorning(innWorld, { seed: 1, players: ["ann"] })
  const first = guests.find(({ room }) => room === "room-1")!
  const tray = "breakfast-tray-1"
  const ready = { eggs: "good", since: calm.step - 1, for: first.id } as const
  const moments: Partial<GameState>[] = [
    {
      chef: chef({ busy: { id: "chop", steps: 3 } }),
      guests: [first],
      trays: {
        [tray]: { ...freeOnPass(innWorld, { trays: {} }, CONFIG)!, ...ready },
      },
    },
    { chef: chef({ sits: true, coffee: 5 }) },
  ]
  for (const moment of moments) {
    await showInn(page, { ...calm, ...moment })
    expect(await programs()).toBe(before)
  }
})

test("no dinner, from thin soup to a feast, makes a shader anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const evening: GameState = {
    ...momentAt(24 + 19, spotIn("lobby", 6, 6)),
    ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0 } },
  }
  await showInn(page, evening)
  const before = await programs()
  expect(before).toBeGreaterThan(0)
  const calm = await page.screenshot()
  for (const what of ["soup", "usual", "feast"] as const) {
    await showInn(page, serveDinner(evening, CONFIG, false, what))
    expect((await page.screenshot()).equals(calm)).toBe(false)
    expect(await programs()).toBe(before)
  }
})
