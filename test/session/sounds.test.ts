import { describe, expect, it } from "vitest"
import { createEars, type Sound } from "@/src/session/sounds"
import { CONFIG, type Config } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { gameWith, IN_HALLWAY, IN_MANAGER_ROOM, IN_ROOM_2 } from "../ui/inn"

const IN_ROOM_1 = innWorld.guestRooms["room-1"].guestDestination

/** A game without a storm, as its thunder would be heard among the rest. */
const STILL: Config = {
  ...CONFIG,
  storm: { ...CONFIG.storm, clearsFrom: -1, over: 0 },
}

/** What a player hears as each of these states comes in. */
const heardBy = (
  playerId: string,
  states: readonly GameState[],
  { world = innWorld, config = STILL } = {},
) => {
  let heard: Sound[] = []
  const listen = createEars({
    ...{ world, playerId, config },
    play: (sound) => heard.push(sound),
  })
  return states.map((state) => {
    heard = []
    listen(state)
    return heard
  })
}

const newGame = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const at = (step: number, state = newGame): GameState => ({ ...state, step })

describe("the bell", () => {
  it("rings once, in a new game's first step, for everyone by it", () => {
    const states = [0, 1, 2, 3].map((step) => at(step))
    for (const id of ["ann", "bob"]) {
      expect(heardBy(id, states)).toEqual([[], ["bell"], [], []])
    }
  })

  it("rings once when states are skipped", () => {
    expect(heardBy("ann", [at(0), at(9), at(17)])).toEqual([[], ["bell"], []])
  })

  it("doesn't ring again after loading or rejoining", () => {
    expect(heardBy("ann", [at(1), at(2), at(50)])).toEqual([[], [], []])
    const without = { ...newGame, players: [newGame.players[1]] }
    expect(heardBy("ann", [at(5, without), at(6)])).toEqual([[], []])
  })

  it("is heard where it is and in the manager's room, but not in guest rooms", () => {
    const apart = {
      ann: { place: IN_HALLWAY },
      meg: { place: IN_MANAGER_ROOM },
      bob: { place: IN_ROOM_1 },
      cid: { place: IN_ROOM_2 },
    }
    const states = [0, 1].map((step) => gameWith(apart, { step }))
    expect(heardBy("ann", states)).toEqual([[], ["bell"]])
    expect(heardBy("meg", states)).toEqual([[], ["bell"]])
    expect(heardBy("bob", states)).toEqual([[], []])
    expect(heardBy("cid", states)).toEqual([[], []])
  })

  it("is heard by someone who has left its room since, in a skipped state", () => {
    const states = [
      gameWith({ ann: { place: IN_HALLWAY } }, { step: 0 }),
      gameWith({ ann: { place: IN_ROOM_1 } }, { step: 4 }),
    ]
    expect(heardBy("ann", states)).toEqual([[], ["bell"]])
  })

  it("is silent for someone who isn't in the game", () => {
    expect(heardBy("cat", [at(0), at(1)])).toEqual([[], []])
  })
})

describe("the drip", () => {
  const { dripSteps } = CONFIG
  /** Ann is in the leaking room and Bob isn't. */
  const leaking = (step: number, change: Partial<GameState> = {}) =>
    gameWith(
      { ann: { place: IN_ROOM_2 }, bob: { place: IN_ROOM_1 } },
      { step, ...change },
    )
  const everyStep = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i)

  it("comes as often as in the old game: every 0.8 seconds", () => {
    expect(dripSteps / CONFIG.stepsPerSecond).toBe(0.8)
  })

  it("is heard each time a drop lands, only by who is in the room", () => {
    const steps = everyStep(1, 3 * dripSteps)
    const states = steps.map((step) => leaking(step))
    const heard = heardBy("ann", states)
    expect(steps.filter((_, i) => heard[i].length > 0)).toEqual([
      dripSteps,
      2 * dripSteps,
      3 * dripSteps,
    ])
    expect(heard.flat()).toEqual(["drip", "drip", "drip"])
    expect(heardBy("bob", states).flat()).toEqual([])
  })

  it("is heard once for all the drops that land in skipped states", () => {
    const states = [1, 5 * dripSteps + 3, 5 * dripSteps + 4]
    expect(
      heardBy(
        "ann",
        states.map((step) => leaking(step)),
      ),
    ).toEqual([[], ["drip"], []])
  })

  it("starts when they come in, and stops when they leave", () => {
    const states = everyStep(1, 6).map((drops) =>
      gameWith(
        { ann: { place: drops === 3 || drops === 4 ? IN_ROOM_2 : IN_ROOM_1 } },
        { step: drops * dripSteps },
      ),
    )
    const heard = heardBy("ann", states)
    expect(heard).toEqual([[], [], ["drip"], ["drip"], [], []])
  })

  it("goes on in the bucket once the leak is contained", () => {
    const fixtures = { ...newGame.fixtures, "leak-1": { done: true, work: 0 } }
    const states = [
      leaking(1),
      leaking(dripSteps),
      leaking(2 * dripSteps, { fixtures }),
      leaking(3 * dripSteps, { fixtures }),
    ]
    expect(heardBy("ann", states)).toEqual([[], ["drip"], ["drip"], ["drip"]])
    expect(heardBy("bob", states).flat()).toEqual([])
  })

  it("is one sound for several leaks", () => {
    const room = innWorld.maps["room-2"]
    const leak = room.fixtures.find(({ type }) => type === "leak")!
    const fixtures = [...room.fixtures, { ...leak, id: "leak-2" }]
    const world: World = {
      ...innWorld,
      maps: { ...innWorld.maps, "room-2": { ...room, fixtures } },
    }
    const states = [leaking(1), leaking(dripSteps), leaking(2 * dripSteps)]
    expect(heardBy("ann", states, { world })).toEqual([[], ["drip"], ["drip"]])
  })

  it("is silent for someone who isn't in the game", () => {
    const states = [leaking(1), leaking(dripSteps)]
    expect(heardBy("cat", states)).toEqual([[], []])
  })
})

describe("thunder", () => {
  /** One strike right outside and one far away. */
  const config: Config = {
    ...CONFIG,
    storm: {
      ...CONFIG.storm,
      firstStrikes: [
        { step: 100, thunderAfter: 12 },
        { step: 400, thunderAfter: 70 },
      ],
    },
  }
  const everyStep = Array.from({ length: 480 }, (_, i) => at(i + 2))

  it.each(["ann", "bob"])(
    "follows its flash, cracking near and rolling far, for %s",
    (id) => {
      const heard = heardBy(id, everyStep, { config })
      const byStep = heard.flatMap((sounds, i) =>
        sounds.map((sound) => [everyStep[i].step, sound]),
      )
      expect(byStep).toEqual([
        [112, "thunderclap"],
        [470, "rumble"],
      ])
    },
  )

  it("is heard in every room", () => {
    const apart = { ann: { place: IN_HALLWAY }, bob: { place: IN_ROOM_1 } }
    const states = [111, 112].map((step) => gameWith(apart, { step }))
    for (const id of ["ann", "bob"]) {
      expect(heardBy(id, states, { config })).toEqual([[], ["thunderclap"]])
    }
  })

  it("is heard when the states around it are skipped, but not long after", () => {
    expect(heardBy("ann", [at(109), at(115)], { config })).toEqual([
      [],
      ["thunderclap"],
    ])
    expect(heardBy("ann", [at(109), at(300)], { config })).toEqual([[], []])
  })

  it("doesn't come again after loading or rejoining", () => {
    expect(heardBy("ann", [at(112), at(113)], { config })).toEqual([[], []])
  })

  it("is silent for someone who isn't in the game", () => {
    expect(heardBy("cat", [at(111), at(112)], { config })).toEqual([[], []])
  })
})
