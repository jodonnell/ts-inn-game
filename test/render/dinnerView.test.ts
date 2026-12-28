import type { Object3D } from "three"
import { expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { serveDinner } from "@/src/sim/dinner"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { morning } from "../sim/downstairs"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

/* What is seen of a hot dinner in the lobby. */

const { scene, show } = createInnScene(innWorld)
const [hers, his] = innWorld.seats
const start = morning({ rooms: ["room-1", "room-2"], minutes: 18.5 * 60 })
/** One of them has come down for it, and the other is still in their room. */
const oneDown = {
  ...start,
  players: [{ id: "ann", place: innWorld.desk }],
  guests: start.guests.map((guest, i) =>
    i > 0
      ? guest
      : {
          ...{ ...guest, plan: "sit" as const, doing: "sitting" as const },
          ...{ seat: hers.id, place: hers.down },
        },
  ),
}
const seenIn = (state: GameState) => {
  // As it is once all has been made ready to be drawn
  scene.traverse((each: Object3D) => {
    if (each.name) each.visible = true
  })
  show(still(state), "ann")
  return shownIn(scene)
}

it("has a pot on the table, and something hot for each who has come down", () => {
  const seen = seenIn(serveDinner(oneDown, CONFIG))
  expect(seen).toContain("dinner on the table")
  expect(seen).toContain("steam of dinner")
  expect(seen).toContain(`steam at ${hers.id}`)
  expect(seen).not.toContain(`steam at ${his.id}`)
  expect(seen).toContain(`${oneDown.guests[0].id}: cup`)
})

it("has candles all along the desk for the first of all, and only for that", () => {
  const name = "candles on the desk"
  expect(seenIn(serveDinner(oneDown, CONFIG, true))).toContain(name)
  expect(seenIn(serveDinner(oneDown, CONFIG))).not.toContain(name)
})

it("shows which it is: soup by itself, the usual by candlelight, and more beside a feast", () => {
  const seen = (["soup", "usual", "feast"] as const).map((dish) =>
    seenIn(serveDinner(oneDown, CONFIG, false, dish)),
  )
  for (const each of seen) expect(each).toContain("dinner on the table")
  const has = (name: string) => seen.map((each) => each.includes(name))
  expect(has("soup in the pot")).toEqual([true, false, false])
  expect(has("stew in the pot")).toEqual([false, true, true])
  expect(has("candles at dinner")).toEqual([false, true, true])
  expect(has("flames of candles")).toEqual([false, true, true])
  expect(has("feast on the table")).toEqual([false, false, true])
})

it("has none of it at any other time", () => {
  const served = serveDinner(oneDown, CONFIG)
  const over = { ...served, dinner: { from: 1, until: 2 } }
  for (const state of [oneDown, over]) {
    const seen = seenIn(state)
    for (const name of [
      ...["dinner on the table", "steam of dinner", `steam at ${hers.id}`],
      `${oneDown.guests[0].id}: cup`,
    ])
      expect(seen).not.toContain(name)
  }
})

it("has nobody look at a phone as they eat", () => {
  const phone = `${oneDown.guests[0].id}: phone`
  /** Whether one is seen in the next so many seconds, a few times each. */
  const isSeen = (state: GameState) =>
    Array.from({ length: 120 }, (_, i) => {
      show(still({ ...state, step: state.step + 5 * i }), "ann")
      return shownIn(scene).includes(phone)
    }).includes(true)
  expect(isSeen(oneDown)).toBe(true)
  // Whoever had one in hand puts it away first
  show(still(oneDown), "ann")
  const served = serveDinner(oneDown, CONFIG)
  for (let i = 0; i < 20; i += 1)
    show(still({ ...served, step: served.step + 5 * i }), "ann")
  const later = { ...served, step: served.step + 100 }
  expect(isSeen(later)).toBe(false)
})
