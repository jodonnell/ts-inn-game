import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { speakUp } from "@/src/sim/talking"
import { innWorld } from "@/src/sim/rooms"
import { busyMorning } from "./busyMorning"

/* Who hears somebody else out, of whom the rules of talking know nothing. */

it("has nobody at the desk speak to who hears somebody else out", () => {
  const game = busyMorning(innWorld, { seed: 1, players: ["ann"] })
  const waits = game.guests.find(({ plan }) => plan === "wait")!
  const players = game.players.map((each) => ({ ...each, place: waits.place }))
  const talkOf = (hearing: readonly string[]) =>
    speakUp(innWorld, { ...game, players }, 1, CONFIG, [], hearing).players[0]
      .talk
  expect(talkOf(["bob"])?.guest).toBe(waits.id)
  expect(talkOf(["ann"])).toBeUndefined()
})
