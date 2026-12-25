import { expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { poseAt } from "@/src/render/poses"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Party } from "@/src/sim/state"
import { withFriends } from "@/src/sim/surpriseParty"

const game = createGame(world, { seed: 1, players: ["ann"] })
const [{ id: spot, beside: place }] = world.seats
const FRIEND = { id: "friend-1", look: 8, place, spot }
const having = (party: Partial<Party>): GameState => ({
  ...game,
  party: { guest: "nobody", since: 0, friends: [FRIEND], ...party },
})
const poseIn = (state: GameState) =>
  deedOf(world, withFriends(state), { kind: "guest", id: FRIEND.id }, CONFIG)
    .pose

it("has the friends drawn among the guests, only while there is a party", () => {
  expect(withFriends(game)).toBe(game)
  const party = having({})
  const drawn = withFriends(party)
  expect(drawn.guests).toHaveLength(game.guests.length + 1)
  expect(drawn.guests.at(-1)).toMatchObject({ place, look: FRIEND.look })
  expect(withFriends(party)).toBe(drawn)
})

it("has them crouch as they hide, stand once they are up, and cheer if it works", () => {
  expect(poseIn(having({}))).toBe("stand")
  expect(poseIn(having({ friends: [{ ...FRIEND, hid: 0 }] }))).toBe("hide")
  expect(poseIn(having({ ends: { at: 0, went: "well" } }))).toBe("cheer")
  expect(poseIn(having({ ends: { at: 0, went: "badly" } }))).toBe("stand")
  const moment = { seconds: 0, isCalm: true, job: null, hand: undefined }
  const rise = (pose: "hide" | "stand") => poseAt(pose, moment).body.rise
  expect(rise("hide")).toBeLessThan(rise("stand") - 0.1)
})
