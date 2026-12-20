import { describe, expect, it, vi } from "vitest"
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
  { world = innWorld, config = STILL, hush = () => {} } = {},
) => {
  let heard: Sound[] = []
  const listen = createEars({
    ...{ world, playerId, config, hush },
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

/** A moment of the opening scene. */
const inScene = (step: number, state = newGame) =>
  at(step, { ...state, playFrom: null })
/** The first moment of play, after a scene of so many steps. */
const begun = (step: number) => at(step, { ...newGame, playFrom: step })

describe("the opening scene", () => {
  const LENGTH = 390
  const everyStep = Array.from({ length: LENGTH }, (_, i) => inScene(i))

  it.each(["ann", "bob"])("is heard in its order, by %s", (id) => {
    const heard = heardBy(id, [...everyStep, begun(LENGTH)])
    const bySecond = heard.flatMap((sounds, step) =>
      sounds.map((sound) => [step / CONFIG.stepsPerSecond, sound]),
    )
    expect(bySecond).toEqual([
      [0.05, "bell"],
      [2, "thunderclap"],
      [4.5, "bell"],
      [5.2, "bell"],
      [8.5, "thunderclap"],
      [11.5, "buzz"],
      [14, "buzz"],
    ])
  })

  it("is heard from where it is, after loading or rejoining", () => {
    expect(heardBy("ann", everyStep.slice(1, 40)).flat()).toEqual([])
    expect(heardBy("ann", everyStep.slice(90)).flat()).toEqual([
      ...["bell", "thunderclap", "buzz", "buzz"],
    ])
    // Nor does a text that is already there buzz again.
    expect(heardBy("ann", everyStep.slice(230)).flat()).toEqual(["buzz"])
    expect(heardBy("ann", everyStep.slice(280)).flat()).toEqual([])
    const without = { ...newGame, players: [newGame.players[1]] }
    expect(heardBy("ann", [inScene(90, without), inScene(91)])).toEqual([
      [],
      [],
    ])
  })

  it("is heard when the states around it are skipped, but not long after", () => {
    const heard = (...steps: number[]) =>
      heardBy(
        "ann",
        steps.map((step) => inScene(step)),
      )
    expect(heard(0, 9, 17)).toEqual([[], ["bell"], []])
    expect(heard(89, 105)).toEqual([[], ["bell"]])
    expect(heard(165, 175)).toEqual([[], ["thunderclap"]])
    expect(heard(0, 30, 80, 130, 200).flat()).toEqual([])
  })

  it("is silent from the moment it is skipped", () => {
    for (const [before, after] of [
      [0, 1],
      [89, 90],
      [165, 171],
      [229, 230],
      [270, 271],
    ]) {
      const later = Array.from({ length: 200 }, (_, i) => ({
        ...begun(after),
        step: after + i,
      }))
      expect(heardBy("ann", [inScene(before), ...later]).flat()).toEqual([])
    }
  })

  it("is hushed when it ends, and nothing else is", () => {
    const hush = vi.fn()
    heardBy("ann", [inScene(3), inScene(4)], { hush })
    heardBy("ann", [begun(5), at(6), at(400)], { hush })
    expect(hush).not.toHaveBeenCalled()
    heardBy("ann", [inScene(4), begun(5), { ...begun(5), step: 6 }], { hush })
    expect(hush).toHaveBeenCalledOnce()
  })
})

describe("the bell", () => {
  it("doesn't ring in play", () => {
    const states = Array.from({ length: 400 }, (_, i) => at(i))
    expect(heardBy("ann", states).flat()).toEqual([])
  })

  it("is heard where it is and in the rooms next to it, but not in guest rooms", () => {
    const apart = {
      ann: { place: IN_HALLWAY },
      meg: { place: IN_MANAGER_ROOM },
      bob: { place: IN_ROOM_1 },
      cid: { place: IN_ROOM_2 },
      dan: { place: innWorld.desk },
    }
    const states = [0, 1].map((step) => inScene(step, gameWith(apart)))
    expect(heardBy("ann", states)).toEqual([[], ["bell"]])
    expect(heardBy("meg", states)).toEqual([[], ["bell"]])
    expect(heardBy("dan", states)).toEqual([[], ["bell"]])
    expect(heardBy("bob", states)).toEqual([[], []])
    expect(heardBy("cid", states)).toEqual([[], []])
  })

  it("is silent for someone who isn't in the game", () => {
    expect(heardBy("cat", [inScene(0), inScene(1)])).toEqual([[], []])
  })
})

describe("picking something up", () => {
  /** Ann and Cat are where it happens, and Bob isn't. */
  const when = (step: number, ...gone: string[]) => {
    const { litter } = newGame
    const isThere = (id: string) => !gone.includes(id)
    return gameWith(
      {
        ...{ ann: { place: IN_ROOM_2 }, bob: { place: IN_ROOM_1 } },
        cat: { place: IN_ROOM_2 },
      },
      {
        step,
        litter: Object.fromEntries(
          Object.keys(litter).map((id) => [id, isThere(id)]),
        ),
      },
    )
  }

  it("is heard once for each thing, by everyone in the room", () => {
    const states = [
      ...[when(1), when(2, "tray-1"), when(3, "tray-1")],
      when(4, "tray-1", "bottle-1"),
    ]
    for (const id of ["ann", "cat"]) {
      expect(heardBy(id, states)).toEqual([[], ["rustle"], [], ["rustle"]])
    }
    expect(heardBy("bob", states).flat()).toEqual([])
  })

  it("isn't heard of what was gone before they came", () => {
    expect(
      heardBy("ann", [when(1, "tray-1"), when(2, "tray-1")]).flat(),
    ).toEqual([])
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

  it("goes by the steps of play, after the opening scene", () => {
    const states = [501, 502, 602, 612].map((step) =>
      at(step, { ...newGame, playFrom: 500 }),
    )
    expect(heardBy("ann", states, { config }).slice(1)).toEqual([
      [],
      [],
      ["thunderclap"],
    ])
  })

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
