import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { Player } from "@/src/sim/state"
import { saidAside } from "@/src/sim/aside"
import { saysSoothing } from "@/src/sim/fedUp"
import { stagedEvening } from "./stagedEvening"

/*
 * Several things may go on at the same time: here is what one does so that the other goes on.
 */

const evening = stagedEvening(world, { seed: 1, players: ["ann"] })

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
    ["by anybody else", (each) => saidAside(each, "andStayOut", since + 1)],
  ]

  it.each(says)(
    "isn't said in the place of an answer in a talk: %s",
    (_, say) => {
      expect(say(inTalk).said).toBe(answered)
      expect(say(ann).said).toMatchObject({ since: since + 1 })
    },
  )
})
