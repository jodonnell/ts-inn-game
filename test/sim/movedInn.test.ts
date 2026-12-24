import { beforeAll, describe, expect, it } from "vitest"
import { quietInn } from "../quietInn"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { innMovedBy, movedInto } from "../save/movedInn"
import { playAlone, playTogether } from "../save/stories"
import { anyGuestOf } from "../ui/inn"
import { Story } from "./play"
import { wellKept } from "../dusted"

const innWorld = wellKept(quietInn)

/*
 * Where the inn is changes no rule: the same story, played in the inn moved by
 * a few tiles, ends the same, in the same spot of the same room.
 */

/** None is a whole number of a player's steps, as a tile isn't either. */
const MOVES = {
  right: { x: 4, y: 0 },
  down: { x: 0, y: 2 },
  "right and down": { x: 4, y: 2 },
}

/**
 * The guest, who asks Ann as she passes, is told there is no room, and she goes
 * to see room 1 all the same.
 */
const playTurnedAway = (world: World) => {
  const story = new Story(["ann"], world)
  // The first guest can't be turned away.
  story.state = { ...story.state, guests: [anyGuestOf(story.state)] }
  story.play({
    *ann(me) {
      yield* me.meetTheGuest()
      yield* me.hear("needsRoom")
      yield* me.answer("noRoomTonight")
      yield* me.hearOut("turnedAway")
      yield* me.goThroughDoorTo("room-1")
      yield* me.goThroughDoorTo("lobby")
    },
  })
  return story
}

describe.each([
  ["alone, with the guest moved from room 1 to room 3", playAlone],
  ["with a friend, the same way", playTogether],
  ["alone, with the guest turned away", playTurnedAway],
])("the story played %s", (_, play) => {
  let inInn: GameState
  beforeAll(() => {
    inInn = play(innWorld).state
  })

  it.each(Object.entries(MOVES))(
    "ends the same in the inn moved %s",
    (__, by) => {
      const moved = wellKept(innMovedBy(by))
      expect(play(moved).state).toEqual(movedInto(innWorld, moved, inInn))
    },
  )
})
