import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { spotOnPass } from "@/src/sim/pass"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { spotIn } from "./helpers/newGame"
import { countPrograms } from "./helpers/programs"

const AT = spotIn("kitchen", 6, 3.2)
const [{ takes, burnsAfter }] = CONFIG.recipes.eggs.steps

test("a whole breakfast, from raw eggs to the dishes, makes no shader anew @draws", async ({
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

  const moments: Partial<GameState>[] = [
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
      kitchen: {
        ...{ opensOn: 0, sink: 1, rack: 1, left: { toast: 1, eggs: 2 } },
      },
      guests: calm.guests.map((guest) => ({
        ...{ ...guest, room: "room-1", plan: "stay" },
        breakfast: { what: "both", by: 31 * 60 },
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
  const { guests } = createGame(innWorld, { seed: 1, players: ["ann"] })
  const first = guests.find(({ room }) => room === "room-1")!
  const tray = "breakfast-tray-1"
  const ready = { eggs: "good", since: calm.step - 1, for: first.id } as const
  const moments: Partial<GameState>[] = [
    {
      chef: chef({ busy: { id: "chop", steps: 3 } }),
      guests: [first],
      trays: { [tray]: { ...spotOnPass(innWorld, tray, CONFIG)!, ...ready } },
    },
    { chef: chef({ sits: true, coffee: 5 }) },
  ]
  for (const moment of moments) {
    await showInn(page, { ...calm, ...moment })
    expect(await programs()).toBe(before)
  }
})
