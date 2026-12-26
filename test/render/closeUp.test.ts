import { describe, expect, it } from "vitest"
import { flatten, toScreen, type View } from "@/src/shared/render/camera"
import { CLOSE_UP, createCloseUp, talkIn } from "@/src/render/closeUp"
import type { Frame } from "@/src/render/frame"
import { toSpace } from "@/src/shared/render/space"
import type { GameState } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { at, BY_GUEST, gameWith, IN_ROOM_1 } from "../ui/inn"
import { still } from "./still"

const talking = (place = BY_GUEST): GameState => {
  const game = gameWith({ ann: { place } }, { step: 500 })
  const [{ id }] = game.guests
  const talk = { guest: id, line: "needsRoom", since: 480 } as const
  return { ...game, players: [{ ...game.players[0], talk }] }
}
const moved = (state: GameState, who: "players" | "guests"): GameState => ({
  ...state,
  [who]: state[who].map((each) => ({
    ...each,
    place: { ...each.place, x: each.place.x + 200 },
  })),
})

describe("whom the camera goes closer to", () => {
  it("is a player who talks and their guest, from the middle between them", () => {
    const state = talking()
    const [me, them] = [state.players[0], state.guests[0]].map(({ place }) =>
      toSpace(place),
    )
    const middle = talkIn(world, still(state), "ann")!
    expect(middle.x).toBeCloseTo((me.x + them.x) / 2)
    expect(middle.z).toBeCloseTo((me.z + them.z) / 2)
  })

  it("is nobody while they don't talk, or for who only watches", () => {
    const quiet = gameWith({ ann: { place: BY_GUEST } }, { step: 500 })
    expect(talkIn(world, still(quiet), "ann")).toBeNull()
    expect(talkIn(world, still(talking()), "bob")).toBeNull()
  })

  it("is nobody while either of them walks", () => {
    const state = talking()
    for (const who of ["players", "guests"] as const) {
      const frame: Frame = { ...still(state), current: moved(state, who) }
      expect(talkIn(world, frame, "ann"), who).toBeNull()
    }
    // One who is ahead of the rest walks by themselves.
    const [{ place }] = state.players
    const ownWay = { previous: place, current: { ...place, x: place.x + 200 } }
    expect(talkIn(world, { ...still(state), ownWay }, "ann")).toBeNull()
  })

  it("is only the player while the guest is in another room, as on the phone", () => {
    const state = talking(IN_ROOM_1)
    const { x, z } = toSpace(IN_ROOM_1)
    expect(talkIn(world, still(state), "ann")).toMatchObject({ x, z })
  })
})

describe("the camera in a conversation", () => {
  const view: View = {
    ...{ width: 1280, height: 720, pixelsPerTile: 80 },
    centre: flatten(toSpace(at("lobby", 8, 9))),
  }
  const about = toSpace(at("lobby", 5, 8.8))
  const other = toSpace(at("lobby", 9, 8.8))
  const frames = (from: number, to: number) =>
    Array.from(
      { length: Math.round((to - from) * 60) + 1 },
      (_, i) => from + i / 60,
    )
  /** The view at each of these times, in one go. */
  const run = (
    closeUp: ReturnType<typeof createCloseUp>,
    times: readonly number[],
    to: typeof about | null,
    cut = false,
  ) => times.map((seconds) => closeUp(view, to, seconds, cut))

  it("goes a little closer, slowly, with those who talk where they were", () => {
    const views = run(createCloseUp(), frames(0, 3), about)
    expect(views[0]).toEqual(view)
    const last = views.at(-1)!
    expect(last.pixelsPerTile / view.pixelsPerTile).toBeCloseTo(CLOSE_UP.by)
    expect(CLOSE_UP.by).toBeGreaterThan(1.03)
    expect(CLOSE_UP.by).toBeLessThan(1.15)
    const [before, after] = [view, last].map((each) => toScreen(each, about))
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
    views.slice(1).forEach(({ pixelsPerTile }, i) => {
      const by = pixelsPerTile / views[i].pixelsPerTile
      expect(by).toBeGreaterThanOrEqual(1)
      expect(by).toBeLessThan(1.002)
    })
  })

  it("goes back once it is over, and is where it was", () => {
    const closeUp = createCloseUp()
    run(closeUp, frames(0, 3), about)
    const views = run(closeUp, frames(3, 5), null)
    expect(views[0].pixelsPerTile).toBeGreaterThan(view.pixelsPerTile)
    expect(views.at(-1)).toEqual(view)
  })

  it("never jumps, also if it turns back halfway or goes over to others", () => {
    const closeUp = createCloseUp()
    const views = [
      ...run(closeUp, frames(0, 0.8), about),
      ...run(closeUp, frames(0.8, 1), null),
      ...run(closeUp, frames(1, 3), other),
      ...run(closeUp, frames(3, 5), about),
    ]
    const spots = views.map((each) =>
      toScreen(each, toSpace(at("lobby", 7, 9))),
    )
    spots.slice(1).forEach(({ x, y }, i) => {
      expect(Math.hypot(x - spots[i].x, y - spots[i].y)).toBeLessThan(1.5)
    })
  })

  it("stays as it is with reduced motion, also from the middle of it", () => {
    const closeUp = createCloseUp()
    for (const each of run(closeUp, frames(0, 2), about, true))
      expect(each).toEqual(view)
    run(closeUp, frames(2, 4), about)
    expect(run(closeUp, [4.1], about, true)).toEqual([view])
  })
})
