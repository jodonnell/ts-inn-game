import { expect, it } from "vitest"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

/*
 * There are over a hundred rules, and nearly none has anything to do in most steps. One that
 * copies a guest, with all that is known of them, only to find that nothing is up with them
 * takes longer than one that looks first: all of them together once took most of a step.
 */

/** Who is copied, by their id, once for each time that all there is of them is asked for. */
const watching = () => {
  const copied: string[] = []
  const watched = (guest: Guest): Guest =>
    new Proxy(guest, {
      ownKeys(them) {
        copied.push(them.id)
        return Reflect.ownKeys(them)
      },
    })
  return { copied, watched }
}

it("copies nobody to whom nothing happens in a step", () => {
  let state = createGame(world, { seed: 1, players: ["ann", "bob"] })
  let unchanged = 0
  for (let i = 0; i < 200; i += 1) {
    const { copied, watched } = watching()
    const guests = state.guests.map(watched)
    const next = tick(world, { ...state, guests }, {})
    const same = guests.filter((guest) => next.guests.includes(guest))
    expect(
      same.map(({ id }) => id).filter((id) => copied.includes(id)),
    ).toEqual([])
    unchanged += same.length
    state = tick(world, state, {})
  }
  expect(unchanged).toBeGreaterThan(0)
})
