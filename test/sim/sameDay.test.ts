import { describe, expect, it } from "vitest"
import { biteGuest } from "@/src/sim/bitten"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { saidAside } from "@/src/sim/aside"
import { saysSoothing } from "@/src/sim/fedUp"
import { stagedEvening } from "./stagedEvening"
import { NINE, stormyMorning, untilStormy } from "./stormyDay"

/*
 * Two events come on most later days: here is what one does so that the other goes on, and
 * which are kept apart, as both want the same guests.
 */

const evening = stagedEvening(world, { seed: 1, players: ["ann"] })

describe("somebody who sits in the lobby without a room", () => {
  const sheltered = untilStormy(stormyMorning({ due: [NINE + 1] }), (state) =>
    state.guests.some(({ shelters, plan }) => shelters && plan === "sit"),
  ).at(-1)!
  const strangerIn = ({ guests }: GameState) =>
    guests.find(({ shelters }) => shelters)
  it("goes out once the goose has bitten them, if they came in for shelter", () => {
    const { id, place } = strangerIn(sheltered)!
    const bitten = biteGuest(world, sheltered, id, place, CONFIG)
    expect(strangerIn(bitten)?.plan).toBe("leave")
  })
})

describe("what is said aside", () => {
  const [ann] = evening.players
  const since = evening.step
  const answered = { choice: "weHaveRoom", since } as const
  const talk = {
    ...({ guest: evening.guests[0].id, line: "assigned" } as const),
    since: since + CONFIG.replySteps,
  } as const
  const inTalk: Player = { ...ann, talk, said: answered }
  const says: [string, (each: Player) => Player][] = [
    ["by who soothes somebody", (each) => saysSoothing(each, since)],
    ["by anybody else", (each) => saidAside(each, "theDoor", since + 1)],
  ]

  it.each(says)(
    "isn't said in the place of an answer in a talk: %s",
    (_, say) => {
      expect(say(inTalk).said).toBe(answered)
      expect(say(ann).said).toMatchObject({ since: since + 1 })
    },
  )
})
