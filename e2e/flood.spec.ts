import { toSpace } from "@/src/shared/render/space"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import {
  ALL_LIGHT,
  lookAround,
  momentAt,
  openEmptyPage,
  showInn,
} from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

test("a bathroom is flooded, and drained, without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const [guest] = createGame(innWorld, { seed: 1, players: [] }).guests.filter(
    ({ room }) => room !== null && innWorld.guestRooms[room].bathroom,
  )
  const { bathroom, guestDestination } = innWorld.guestRooms[guest.room!]
  const [floor] = innWorld.rooms[bathroom!].floors
  const { unitsPerTile, toilet } = CONFIG
  /** Before the front wall, past the rug, and as far to the west of the player. */
  const onFloor = (along: number) => ({
    x: floor.x + along * floor.width,
    y: floor.y + floor.height - 0.7 * unitsPerTile,
  })
  const minutes = CONFIG.firstDay.pileUp + 10
  const dry = momentAt(minutes / 60, onFloor(0.6))
  const since = dry.step - stepsIn(5, CONFIG)
  const flooded = (work: number): GameState => ({
    ...dry,
    guests: [
      {
        ...{ ...guest, plan: "stay", doing: "reading", busyUntil: 1e6 },
        place: guestDestination,
        wants: { what: "toilet", since, ...(work > 0 && { work }) },
      },
    ],
  })
  /** How much more blue than red there is in the floor. */
  const blueness = async (state: GameState) => {
    await showInn(page, state, ALL_LIGHT)
    const { r, b } = (await lookAround(page, onFloor(0.6))).at(
      toSpace(onFloor(0.2)),
    )
    return b - r
  }
  const before = await blueness(dry)
  const made = await programs()
  expect(made).toBeGreaterThan(0)

  const full = await blueness(flooded(0))
  expect(full).toBeGreaterThan(before + 15)
  await blueness(flooded(toilet.floodSteps / 2))
  await blueness(flooded(toilet.floodSteps - 1))
  expect(await programs()).toBe(made)
})
