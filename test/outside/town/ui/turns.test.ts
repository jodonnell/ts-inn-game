import { expect, it } from "vitest"
import type { Moment } from "@/src/outside/town/ui/stakes"
import type { StreetMusic } from "@/src/outside/town/ui/streetMusic"
import { inTurns } from "@/src/outside/town/ui/turns"

const moment = (seed: number): Moment => ({
  ...{ much: 0, isDear: false, isHunted: false, search: null, seed },
})
/** Three that write down what they are told, and who plays. */
const three = () => {
  const told: string[] = []
  const player = (name: string): StreetMusic => ({
    follow: (now) => void told.push(`${name} ${now ? "plays" : "ends"}`),
    pause: () => void told.push(`${name} waits`),
    setVolume: (share) => void told.push(`${name} at ${share}`),
    dispose: () => void told.push(`${name} goes`),
  })
  return { told, music: inTurns(["a", "b", "c"].map(player)) }
}

it("has another one play on each trip, from one that goes by the night", () => {
  const { told, music } = three()
  for (const seed of [4, 9, 9, 9]) {
    music.follow(moment(seed))
    music.follow(moment(seed))
    // At home it is told again and again that there is no trip.
    music.follow(null)
    music.follow(null)
  }
  expect(told.filter((each) => each.endsWith("plays"))).toEqual(
    ["b", "b", "c", "c", "a", "a", "b", "b"].map((name) => `${name} plays`),
  )
  expect(told.filter((each) => each.endsWith("ends"))).toEqual(
    ["b", "c", "a", "b"].map((name) => `${name} ends`),
  )
})

it("has all as loud as the player says, and all gone at the end", () => {
  const { told, music } = three()
  music.setVolume(0.4)
  music.dispose()
  expect(told).toEqual([
    ...["a at 0.4", "b at 0.4", "c at 0.4"],
    ...["a goes", "b goes", "c goes"],
  ])
})
