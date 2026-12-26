import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { expect } from "@playwright/test"
import { test } from "./helpers/drawing"
import { ALL_LIGHT, momentAt, openEmptyPage, showInn } from "./helpers/innView"
import { countPrograms } from "./helpers/programs"

test("a skunk comes in, and sprays, without a shader made anew @draws", async ({
  page,
}) => {
  const programs = await countPrograms(page)
  await openEmptyPage(page)
  const place = insideFrontDoor(innWorld)!
  const calm = momentAt(35, place)
  await showInn(page, calm, ALL_LIGHT)
  const before = await programs()
  expect(before).toBeGreaterThan(0)

  const { step: since } = calm
  const skunk = { place, does: "sprays", since, sprayed: since } as const
  const reeks = { left: 100, work: 0 }
  const players = calm.players.map((player) => ({ ...player, reeks }))
  const fumes = { room: "lobby", left: 100 }
  await showInn(page, { ...calm, players, skunk, fumes }, ALL_LIGHT)
  expect(await programs()).toBe(before)
})
