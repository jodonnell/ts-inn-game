import { eating } from "../sim/cheeseNight"
import { BOX, lyingOnDesk } from "@/src/sim/boxOnDesk"
import { inFrontOf, roomsOf, withBob } from "../sim/bobDay"
import { CLUCKS_EVERY } from "@/src/session/sounds/hen"
import { describe, expect, it, vi } from "vitest"
import { CALLS } from "@/src/session/outdoors"
import {
  createEars,
  type HowHeard,
  type Loop,
  type Sound,
} from "@/src/session/sounds"
import {
  HONK_EVERY,
  PATTER_EVERY,
  SQUEAKS_EVERY,
} from "@/src/session/sounds/animals"
import {
  CHILDREN_SECONDS,
  GUST_SECONDS,
  TITLE_BLOWS,
  TITLE_RISES_SECONDS,
} from "@/src/session/sounds/cues"
import { TRUCK_EMPTIES_AFTER } from "@/src/session/sounds/truck"
import { ceremonyOf } from "@/src/sim/ceremony"
import { strikesWith } from "@/src/sim/lightning"
import { BLACKOUT } from "@/src/sim/blackout"
import { clockSpots } from "@/src/sim/alarmClocks"
import { CONFIG, type Config } from "@/src/sim/config"
import { foamSpotsOf } from "@/src/sim/foam"
import { quietInn as innWorld } from "../quietInn"
import { stepsIn } from "@/src/sim/clock"
import { TITLE, VISITOR } from "@/src/sim/ending"
import { bookedInn } from "../bookedInn"
import { OVER, SERVED, startOf } from "../ending"
import {
  createGame,
  type Bob,
  type GameState,
  type Goose,
  type Skunk,
  type Guest,
  type Mouse,
  type Raccoon,
  type Player,
} from "@/src/sim/state"
import { dropNumbers, numberIdOf } from "@/src/sim/numbers"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import {
  at as inRoomAt,
  BEHIND_DESK,
  gameWith,
  IN_HALLWAY,
  IN_MANAGER_ROOM,
  IN_ROOM_1,
  MUD,
} from "../ui/inn"
import { lyingOnly } from "../sim/lying"

const IN_ROOM_3 = innWorld.guestRooms["room-3"].guestDestination

/** A game without a storm, as its thunder would be heard among the rest. */
const STILL: Config = {
  ...CONFIG,
  storm: { ...CONFIG.storm, clearsFrom: -1, over: 0 },
}

/** What a player hears as each of these states comes in. */
const heardBy = (
  playerId: string,
  states: readonly GameState[],
  {
    config = STILL,
    world = innWorld,
    hush = () => {},
    isMusicSnoring = (): boolean => false,
  } = {},
) => {
  let heard: Sound[] = []
  const listen = createEars({
    ...{ world, playerId, config, hush, isMusicSnoring },
    // Birds call all day: see below.
    play: (sound) => sound !== "birds" && heard.push(sound),
    loop() {},
  })
  return states.map((state) => {
    heard = []
    listen(state)
    return heard
  })
}

/** How loud what goes on by itself is for a player in each of these states. */
const loudnessOf = (
  loop: Loop,
  playerId: string,
  states: readonly GameState[],
) => {
  let loudness: number | undefined
  const listen = createEars({
    ...{ world: innWorld, playerId, play() {}, hush() {} },
    loop: (name, now) => name === loop && (loudness = now),
  })
  return states.map((state) => {
    listen(state)
    return loudness!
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
  const LENGTH = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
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
    ])
  })

  it("is heard from where it is, after loading or rejoining", () => {
    expect(heardBy("ann", everyStep.slice(1, 40)).flat()).toEqual([])
    expect(heardBy("ann", everyStep.slice(90)).flat()).toEqual([
      ...["bell", "thunderclap", "buzz"],
    ])
    // Nor does a text that is already there buzz again.
    expect(heardBy("ann", everyStep.slice(231)).flat()).toEqual([])
    expect(heardBy("ann", everyStep.slice(350)).flat()).toEqual([])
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
  it("doesn't ring in play with nobody who checks out", () => {
    const states = Array.from({ length: 400 }, (_, i) => at(i))
    expect(heardBy("ann", states).flat()).toEqual([])
  })

  it("is heard where it is and in the rooms next to it, but not in guest rooms", () => {
    const apart = {
      ann: { place: IN_HALLWAY },
      meg: { place: IN_MANAGER_ROOM },
      bob: { place: IN_ROOM_3 },
      cid: { place: IN_ROOM_1 },
      dan: { place: innWorld.desk },
    }
    const states = [0, 1].map((step) => inScene(step, gameWith(apart)))
    expect(heardBy("ann", states)).toEqual([[], ["bell"]])
    expect(heardBy("meg", states)).toEqual([[], ["bell"]])
    expect(heardBy("dan", states)).toEqual([[], ["bell"]])
    expect(heardBy("bob", states)).toEqual([[], []])
    expect(heardBy("cid", states)).toEqual([[], []])
  })

  describe("as somebody waits for the room they have reserved", () => {
    const asks = startOf("asks")
    const { unanswered } = CONFIG.ending.waits
    /** The steps at which it rings, from when they get to the desk. */
    const ringsWith = (change: Partial<GameState>, player: Partial<Player>) => {
      const states = Array.from({ length: unanswered }, (_, i) =>
        gameWith(
          { ann: { place: IN_MANAGER_ROOM, ...player } },
          { step: asks - 1 + i, ...change },
        ),
      )
      return heardBy("ann", states).flatMap((heard, i) =>
        heard.includes("bell") ? [i] : [],
      )
    }
    const alone = ringsWith({}, {})

    it("rings rapidly, in bursts that come sooner and get longer", () => {
      expect(alone[0]).toBe(1)
      const { stepsPerSecond } = CONFIG
      const starts = alone.filter(
        (at, i) => i === 0 || at - alone[i - 1] > stepsPerSecond,
      )
      const ends = starts.slice(1).map((start) => alone.indexOf(start))
      const lengths = ends.map((end, i) => end - (ends[i - 1] ?? 0))
      expect(starts.length).toBeGreaterThan(5)
      expect(lengths[0]).toBeGreaterThan(2)
      expect(lengths).toEqual(lengths.toSorted((one, other) => one - other))
      expect(lengths.at(-1)).toBeGreaterThan(lengths[0])
      const gaps = starts.slice(1).map((start, i) => start - starts[i])
      expect(gaps).toEqual(gaps.toSorted((one, other) => other - one))
      expect(gaps.at(-1)).toBeLessThan(gaps[0])
    })

    it("stops while somebody talks to them, and for a while after", () => {
      const line = "hasReservation" as const
      const talk = { guest: VISITOR, line, since: asks }
      expect(ringsWith({}, { talk })).toEqual([])
      const told = asks + 1
      const after = ringsWith({ visit: { told } }, {})
      expect(after[0] - 1).toBeGreaterThan(5 * CONFIG.stepsPerSecond)
    })

    it("is quiet once they have the key", () => {
      const rings = ringsWith({ visit: { served: asks } }, {})
      // But for the one of the title
      const title = startOf("word3") - startOf("looks")
      expect(rings.filter((at) => at < title)).toEqual([])
    })
  })

  describe("as nobody comes to the first guest", () => {
    const { impatientBell, personalities, stepsPerSecond } = CONFIG
    const [first] = newGame.guests
    const { impatientAt } = personalities[first.personality]
    /** Every step of play for a minute, in which they are left to wait. */
    const waiting = (change: Partial<Guest> = {}, player = {}) =>
      Array.from({ length: 60 * stepsPerSecond }, (_, step) =>
        gameWith(
          { ann: { place: IN_MANAGER_ROOM, ...player } },
          { step, guests: [{ ...first, unanswered: step, ...change }] },
        ),
      )
    const ringsIn = (states: readonly GameState[]) =>
      heardBy("ann", states).flatMap((heard, step) =>
        heard.includes("bell") ? [step] : [],
      )

    it("rings twice, over and over, from 10 to 20 seconds in", () => {
      const [one, two, three, four] = ringsIn(waiting())
      expect(one).toBeGreaterThanOrEqual(stepsIn(impatientAt, CONFIG))
      expect(one).toBeGreaterThanOrEqual(10 * stepsPerSecond)
      expect(one).toBeLessThanOrEqual(20 * stepsPerSecond)
      expect(two - one).toBe(impatientBell.apart)
      expect(three - one).toBe(impatientBell.every)
      expect(four - two).toBe(impatientBell.every)
    })

    it("stops once somebody talks to them, or has answered them", () => {
      const talk = { guest: first.id, line: "needsRoom", since: 0 } as const
      expect(ringsIn(waiting({}, { talk }))).toEqual([])
      expect(ringsIn(waiting({ answer: "given" }))).toEqual([])
    })
  })

  describe("as a guest checks out", () => {
    const { personality } = newGame.guests[0]
    const { impatientAt, angryAt } = CONFIG.personalities[personality]
    const players = {
      ann: { place: innWorld.desk },
      bob: { place: IN_ROOM_3 },
      meg: { place: IN_MANAGER_ROOM },
    }
    const checkingOut = (step: number, change: Partial<Guest>) =>
      gameWith(players, {
        step,
        guests: [
          { ...newGame.guests[0], plan: "checkOut", room: "room-1", ...change },
        ],
      })
    const waited = (minutes: number) => ({
      unanswered: stepsIn(minutes, CONFIG),
    })
    const states = [
      checkingOut(1, { plan: "bringKey" }),
      checkingOut(2, {}),
      checkingOut(3, waited(impatientAt - 1)),
      checkingOut(4, waited(impatientAt)),
      checkingOut(5, waited(angryAt)),
      checkingOut(6, { plan: "leave" }),
    ]

    it("rings when they come to the desk, and again as they lose patience", () => {
      expect(heardBy("ann", states)).toEqual([
        ...[[], ["bell"], [], ["bell"], ["bell"], []],
      ])
      // Not for who comes into a game in which they wait already
      expect(heardBy("ann", states.slice(1, 3)).flat()).toEqual([])
    })

    it("rings so too for somebody new who asks for a room, not for who was there", () => {
      const asks = { plan: "wait", room: null, cameLater: true } as const
      const comeIn = { ...asks, plan: "comeIn" } as const
      const all = [
        checkingOut(1, comeIn),
        checkingOut(2, asks),
        checkingOut(3, { ...asks, ...waited(impatientAt) }),
        checkingOut(4, { ...asks, ...waited(angryAt) }),
      ]
      expect(heardBy("ann", all)).toEqual([[], ["bell"], ["bell"], ["bell"]])
      const walkIn = all.map((state) => ({
        ...state,
        guests: state.guests.map(({ cameLater: _, ...guest }) => {
          void _
          return guest
        }),
      }))
      expect(heardBy("ann", walkIn).flat()).toEqual([])
    })

    it("is heard all over the inn, softer from behind doors", () => {
      const loudnessFor = (playerId: string) => {
        const heard: number[] = []
        const listen = createEars({
          ...{ world: innWorld, playerId, config: STILL, hush() {} },
          play: (_, how) => heard.push(how?.loudness ?? 1),
          loop() {},
        })
        states.slice(0, 2).forEach(listen)
        return heard[0]
      }
      expect(loudnessFor("ann")).toBe(1)
      expect(loudnessFor("meg")).toBeLessThan(1)
      expect(loudnessFor("bob")).toBeLessThan(loudnessFor("meg"))
      expect(loudnessFor("bob")).toBeGreaterThan(0.2)
    })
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
        ...{ ann: { place: IN_ROOM_1 }, bob: { place: IN_ROOM_3 } },
        cat: { place: IN_ROOM_1 },
      },
      {
        step,
        litter: lyingOnly(litter, isThere),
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

  it("is heard for luggage as well", () => {
    const id = "suitcase-1-guest-1"
    const luggage = { [id]: { kind: "floor", ...IN_ROOM_1 } } as const
    const states = [{ ...when(1), luggage }, when(2)]
    expect(heardBy("ann", states)).toEqual([[], ["rustle"]])
    expect(heardBy("bob", states).flat()).toEqual([])
  })

  it("is heard once for all that goes in skipped states", () => {
    const states = [when(1), when(60, "tray-1", "bottle-1")]
    expect(heardBy("ann", states)).toEqual([[], ["rustle"]])
  })

  it("is heard for an old key too", () => {
    const { x, y } = IN_ROOM_1
    const lies = { ...when(1), oldKeys: { moonKey: { kind: "floor", x, y } } }
    const held = { kind: "carried", by: "cat" } as const
    const states = [lies, { ...when(2), oldKeys: { moonKey: held } }]
    expect(heardBy("ann", states as GameState[])).toEqual([[], ["rustle"]])
  })

  it("is silent for someone who isn't in the game", () => {
    const states = [when(1), when(2, "tray-1")]
    expect(heardBy("dan", states)).toEqual([[], []])
  })

  it("isn't heard of what was gone before they came", () => {
    expect(
      heardBy("ann", [when(1, "tray-1"), when(2, "tray-1")]).flat(),
    ).toEqual([])
  })
})

describe("a door", () => {
  const ROOM_1 = "hallway/room-1"
  /** Ann is in the hallway, Bob in Room 3 and Meg in the manager's room. */
  const when = (step: number, doors: Record<string, boolean> = {}) =>
    gameWith(
      {
        ...{ ann: { place: IN_HALLWAY }, bob: { place: IN_ROOM_3 } },
        meg: { place: IN_MANAGER_ROOM },
      },
      { step, doors: { ...newGame.doors, ...doors } },
    )

  it("is unlatched as it opens and latches shut, for everyone in a room it is in", () => {
    const states = [
      ...[when(1), when(2, { [ROOM_1]: true }), when(3, { [ROOM_1]: true })],
      when(4),
    ]
    expect(heardBy("ann", states)).toEqual([[], ["unlatch"], [], ["latch"]])
    expect(heardBy("bob", states).flat()).toEqual([])
    expect(heardBy("meg", states).flat()).toEqual([])
  })

  it("is heard in a room one sees through an open door", () => {
    const open = { "hallway/room-3": true }
    const states = [when(1, open), when(2, { ...open, [ROOM_1]: true })]
    expect(heardBy("bob", states)).toEqual([[], ["unlatch"]])
  })

  it("is heard from as near as this, through a wall", () => {
    const door = "lobby/manager-room"
    const states = [when(1), when(2, { [door]: true })]
    // In Room 1, by its right wall, the manager's room's left
    const near = gameWith({ dan: { place: inRoomAt("room-1", 15.5, 11.5) } })
    const nearBy = states.map((state) => ({ ...state, players: near.players }))
    expect(heardBy("dan", nearBy)).toEqual([[], ["unlatch"]])
    expect(heardBy("ann", states).flat()).toEqual([])
  })
})

describe("the cut to black at the end of the first day", () => {
  const black = startOf("black")
  const by = (step: number, change: Partial<GameState> = {}) =>
    gameWith({ ann: { place: innWorld.desk } }, { ...SERVED, step, ...change })

  it("ends every sound, and nothing is heard until it is over", () => {
    const hush = vi.fn()
    const opened = { doors: { ...newGame.doors, "lobby/manager-room": true } }
    const states = [by(black - 1), by(black), by(black + 1, opened)]
    const heard = heardBy("ann", states, { hush })
    expect(heard.flat()).toEqual([])
    expect(hush).toHaveBeenCalledTimes(1)
  })

  /** What is heard from one step of play to another, with the steps it comes at. */
  const heardFrom = (from: number, to: number) => {
    const steps = Array.from({ length: to - from }, (_, i) => from + i)
    const heard = heardBy(
      "ann",
      steps.map((step) => by(step)),
    )
    return steps.flatMap((step, i) =>
      heard[i].map((sound) => ({ step, sound })),
    )
  }

  it("has the title come as the end of the music, which runs up to the cut", () => {
    const [first, ...others] = TITLE.map(({ part }) => startOf(part))
    const last = others.at(-1)!
    const heard = heardFrom(black, OVER)
    // One recording, in which each word has its blow
    expect(heard).toEqual([
      { step: first, sound: "title" },
      { step: last, sound: "bell" },
    ])
    expect([first, ...others]).toEqual(
      TITLE_BLOWS.map((at) => first + at * CONFIG.stepsPerSecond),
    )
    const rises = heardFrom(startOf("children"), black).filter(
      ({ sound }) => sound === "titleRise",
    )
    const step = black - TITLE_RISES_SECONDS * CONFIG.stepsPerSecond
    expect(rises).toEqual([{ step, sound: "titleRise" }])
    // No more than a breath between the two
    expect(first - black).toBeLessThan(CONFIG.stepsPerSecond / 4)
  })

  it("has a bus come with the headlights, and children with the door", () => {
    const heard = heardFrom(startOf("headlights") - 1, black)
    const [bus, burst, more] = ["bus", "childrenBurst", "children"].map(
      (sound) => heard.filter((each) => each.sound === sound),
    )
    expect(bus).toEqual([{ step: startOf("headlights"), sound: "bus" }])
    const bursts = { step: startOf("children"), sound: "childrenBurst" }
    expect(burst).toEqual([bursts])
    // It is a recording of so long, which goes on from its end until the cut.
    const steps = CHILDREN_SECONDS * CONFIG.stepsPerSecond
    expect(more[0].step).toBeGreaterThan(bursts.step)
    more
      .slice(1)
      .forEach(({ step }, i) => expect(step - more[i].step).toBe(steps))
    expect(black - more.at(-1)!.step).toBeLessThanOrEqual(steps)
  })

  it("has no rain and no phone in it", () => {
    const loud: Record<string, number> = {}
    const listen = createEars({
      ...{ world: innWorld, playerId: "ann", play() {}, hush() {} },
      loop: (name, now) => (loud[name] = now),
    })
    const phone = {
      ...newGame.phone,
      rings: { since: 0, tries: 0 },
    } as unknown as GameState["phone"]
    listen(by(black - 1, { phone }))
    expect(loud.rain).toBeGreaterThan(0)
    expect(loud.ring).toBeGreaterThan(0)
    listen(by(black, { phone }))
    expect(loud).toMatchObject({ rain: 0, ring: 0 })
    listen(by(OVER, { phone }))
    expect(loud.rain).toBeGreaterThan(0)
  })
})

describe("rain", () => {
  /** How loud the rain is for a player in each of these states. */
  const rainFor = (playerId: string, states: readonly GameState[]) =>
    loudnessOf("rain", playerId, states)
  const IN_STREET = innWorld.rooms.street.markers["front-door"]
  const { clearsFrom, over } = CONFIG.storm
  const stepAt = (minute: number) =>
    ((minute - CONFIG.startMinute) * CONFIG.stepsPerDay) / (24 * 60)
  const apart = {
    ann: { place: IN_STREET },
    bob: { place: IN_ROOM_3 },
    cid: { place: innWorld.desk },
  }
  const when = (step: number) => gameWith(apart, { step })

  it("is heard from the first state on, louder in the street than inside", () => {
    const [street] = rainFor("ann", [when(1)])
    const [inside] = rainFor("bob", [when(1)])
    expect(street).toBe(1)
    expect(inside).toBeGreaterThan(0)
    expect(inside).toBeLessThan(street)
    expect(rainFor("cid", [when(1)])).toEqual([inside])
  })

  it("is heard in a storm that is no planned weather too", () => {
    const noon = 3 * 24 * 60 + 12 * 60
    const dry = when(Math.round(stepAt(noon)))
    expect(rainFor("ann", [dry])).toEqual([0])
    const storm = { random: 1, from: noon - 300, until: noon + 300, due: [] }
    expect(rainFor("ann", [{ ...dry, stormIn: storm }])).toEqual([1])
  })

  it("gets louder for whoever walks out, and softer as they come in", () => {
    const outside = gameWith({ ...apart, cid: { place: IN_STREET } })
    const states = [when(1), { ...outside, step: 2 }, when(3)]
    const [before, out, back] = rainFor("cid", states)
    expect(out).toBeGreaterThan(before)
    expect(back).toBe(before)
    const [bobs] = rainFor("bob", [when(1)])
    expect(rainFor("bob", states)).toEqual([bobs, bobs, bobs])
  })

  it.each(["ann", "bob"])("fades as the storm clears, for %s", (id) => {
    const minutes = [clearsFrom, (clearsFrom + over) / 2, over, over + 60]
    const [full, half, ...after] = rainFor(
      id,
      minutes.map((minute) => when(Math.ceil(stepAt(minute)))),
    )
    expect(half).toBeGreaterThan(0)
    expect(half).toBeLessThan(full)
    expect(after).toEqual([0, 0])
  })

  it("is heard on later days too while it rains, no louder than in the storm", () => {
    for (const { from, full, clearsFrom, over } of CONFIG.weather) {
      const minutes = [from, full, clearsFrom, over]
      const [before, most, last, after] = rainFor(
        "ann",
        minutes.map((minute) => when(Math.ceil(stepAt(minute)))),
      )
      expect([before, after]).toEqual([0, 0])
      for (const rain of [most, last]) {
        expect(rain).toBeGreaterThan(0.5)
        expect(rain).toBeLessThanOrEqual(1)
      }
    }
  })

  it("is heard all through the opening scene, and on into play", () => {
    const states = [inScene(0), inScene(100), begun(101)]
    const [first, ...rest] = rainFor("ann", states)
    expect(first).toBeGreaterThan(0)
    expect(rest).toEqual([first, first])
  })

  it("is silent for someone who isn't in the game", () => {
    expect(rainFor("cat", [when(1)])).toEqual([0])
  })
})

describe("the garbage truck", () => {
  const { stepsPerSecond, startMinute, garbage } = CONFIG
  const day = 3
  const truckAt = day * 24 * 60 + garbage.comesAt
  const empties = stepsIn(truckAt - startMinute, CONFIG)
  const heardFrom = empties - TRUCK_EMPTIES_AFTER * stepsPerSecond
  const comes = (step: number, place?: Place): GameState => ({
    ...at(step),
    ...(place && {
      players: newGame.players.map((player) => ({ ...player, place })),
    }),
  })
  const around = (state = comes) =>
    [-2, -1, 0, 1, 2].map((by) => state(heardFrom + by))

  it("is heard once, some time before it empties the bin", () => {
    const heard = heardBy("ann", around())
    expect(heard.flat().filter((sound) => sound === "truck")).toHaveLength(1)
    // For whoever still has a bag in hand to run
    expect(TRUCK_EMPTIES_AFTER).toBeGreaterThan(5)
    const rest = [empties - 1, empties, empties + 1].map((step) => comes(step))
    expect(heardBy("ann", rest).flat()).not.toContain("truck")
  })

  it("isn't heard on another day", () => {
    const dayBefore = stepsIn(24 * 60, CONFIG)
    const none = (step: number) => at(step - dayBefore)
    expect(heardBy("ann", around(none)).flat()).not.toContain("truck")
  })

  it("is louder in the street than in the inn", () => {
    const loudIn = (place: Place) => {
      const heard: number[] = []
      const listen = createEars({
        ...{ world: innWorld, playerId: "ann", loop() {}, hush() {} },
        play: (sound, how) =>
          sound === "truck" && heard.push(how?.loudness ?? 1),
      })
      around((step) => comes(step, place)).forEach(listen)
      return heard[0]
    }
    const outside = loudIn(innWorld.rooms.street.markers["front-door"])
    expect(loudIn(IN_HALLWAY)).toBeGreaterThan(0)
    expect(outside).toBeGreaterThan(loudIn(IN_HALLWAY))
  })
})

describe("outdoors when it is dry", () => {
  type Heard = {
    air: number
    crickets: number
    birds: Required<HowHeard>[]
  }
  /** What of it a player hears in each of these states. */
  const heardOutside = (playerId: string, states: readonly GameState[]) => {
    let now: Heard
    const listen = createEars({
      ...{ world: innWorld, playerId, hush() {} },
      play(sound, how) {
        if (sound === "birds") now.birds.push(how as Required<HowHeard>)
      },
      loop(name, loudness) {
        if (name === "air" || name === "crickets") now[name] = loudness
      },
    })
    return states.map((state) => {
      now = { air: -1, crickets: -1, birds: [] }
      listen(state)
      return now
    })
  }
  const players = {
    ann: { place: innWorld.rooms.street.markers["front-door"] },
    bob: { place: IN_ROOM_3 },
  }
  const { stepsPerSecond, startMinute, storm, nightStart, nightFade } = CONFIG
  const DAY = 24 * 60
  const when = (step: number) => gameWith(players, { step })
  /** The step at so many minutes after the first midnight. */
  const stepAt = (minute: number) => stepsIn(minute - startMinute, CONFIG)
  const from = (minute: number, seconds = 0) =>
    Array.from({ length: seconds * stepsPerSecond + 1 }, (_, i) =>
      when(stepAt(minute) + i),
    )
  /** Two minutes of play from noon, on the day after the storm and another dry one. */
  const [noon, nextNoon] = [1.5, 3.5].map((days) => from(days * DAY, 120))
  const midnight = from(2 * DAY, 60)
  const birdsIn = (heard: readonly Heard[]) => heard.flatMap((h) => h.birds)

  it("is never silent, day or night, and softer inside", () => {
    for (const states of [noon, midnight]) {
      const [street, inside] = ["ann", "bob"].map((id) =>
        heardOutside(id, states).map(({ air }) => air),
      )
      expect(Math.min(...inside)).toBeGreaterThan(0)
      expect(Math.max(...street)).toBeLessThanOrEqual(1)
      street.forEach((air, i) => expect(inside[i]).toBeLessThan(air))
    }
  })

  it("has air that comes and goes slowly, never by much", () => {
    const air = heardOutside("ann", noon).map((heard) => heard.air)
    expect(Math.max(...air) - Math.min(...air)).toBeGreaterThan(0.15)
    expect(Math.min(...air)).toBeGreaterThan(0.5)
    air.slice(1).forEach((each, i) => {
      expect(Math.abs(each - air[i])).toBeLessThan(0.01)
    })
  })

  it("comes up as the storm clears, and none of it is heard before", () => {
    const { clearsFrom, over } = storm
    for (const states of [from(DAY / 2, 60), from(clearsFrom - 60)]) {
      for (const { air, crickets, birds } of heardOutside("ann", states)) {
        expect([air, crickets, birds]).toEqual([0, 0, []])
      }
    }
    const [half] = heardOutside("ann", from((clearsFrom + over) / 2))
    // By the time it is over, it starts to get light.
    const [clear] = heardOutside("ann", from(over))
    const [nextNight] = heardOutside("ann", midnight)
    expect(half.air).toBeGreaterThan(0)
    expect(half.air).toBeLessThan(clear.air)
    expect(half.crickets).toBeGreaterThan(0)
    expect(half.crickets).toBeLessThan(nextNight.crickets)
  })

  it("has birds by day, now and then, and none at night", () => {
    const heard = birdsIn(heardOutside("ann", noon))
    // In two minutes: often, but with room between them
    expect(heard.length).toBeGreaterThan(12)
    expect(heard.length).toBeLessThan(40)
    expect(birdsIn(heardOutside("ann", midnight))).toEqual([])
  })

  it("has no birds while it rains by day, on whichever", () => {
    for (const { full } of CONFIG.weather)
      expect(birdsIn(heardOutside("ann", from(full, 60)))).toEqual([])
  })

  it("has birds that are softer inside, and call as the same ones to all", () => {
    const [street, inside] = ["ann", "bob"].map((id) =>
      birdsIn(heardOutside(id, noon)),
    )
    expect(inside).toHaveLength(street.length)
    street.forEach((bird, i) => {
      expect(bird.loudness).toBeLessThanOrEqual(1)
      expect(inside[i].loudness).toBeLessThan(bird.loudness)
      expect(inside[i].loudness).toBeGreaterThan(0)
      expect({ ...inside[i], loudness: 0 }).toEqual({ ...bird, loudness: 0 })
    })
  })

  it("has birds that call in many ways, and otherwise each day", () => {
    const [one, other] = [noon, nextNoon].map((states) => {
      const heard = heardOutside("ann", states)
      return heard.flatMap(({ birds }, step) =>
        birds.map((bird) => ({ step, ...bird })),
      )
    })
    expect(new Set(one.map(({ syllable }) => syllable)).size).toBeGreaterThan(4)
    for (const { syllable, pitch } of [...one, ...other]) {
      expect(CALLS[syllable]).toBeDefined()
      expect(pitch).toBeGreaterThan(0.8)
      expect(pitch).toBeLessThan(1.25)
    }
    expect(new Set(one.map(({ pitch }) => pitch)).size).toBeGreaterThan(5)
    const gaps = one.slice(1).map(({ step }, i) => step - one[i].step)
    expect(new Set(gaps).size).toBeGreaterThan(gaps.length / 2)
    expect(other).not.toEqual(one)
  })

  it("has crickets at night, which fall silent as it gets light", () => {
    const [night] = heardOutside("ann", midnight)
    const [inside] = heardOutside("bob", midnight)
    expect(night.crickets).toBe(1)
    expect(inside.crickets).toBeGreaterThan(0)
    expect(inside.crickets).toBeLessThan(night.crickets)
    expect(heardOutside("ann", noon)[0].crickets).toBe(0)
    const [dusk] = heardOutside("ann", from(DAY + nightStart + nightFade / 2))
    expect(dusk.crickets).toBeGreaterThan(0)
    expect(dusk.crickets).toBeLessThan(1)
  })

  it("has the birds of skipped states too, but not of long ago", () => {
    const all = birdsIn(heardOutside("ann", noon))
    const everyThird = noon.filter((_, i) => i % 3 === 0)
    expect(birdsIn(heardOutside("ann", everyThird))).toEqual(all)
    expect(birdsIn(heardOutside("ann", [noon[0]]))).toEqual([])
    const jump = [noon[0], ...noon.slice(-1)]
    expect(birdsIn(heardOutside("ann", jump)).length).toBeLessThan(2)
  })

  it("is silent for someone who isn't in the game", () => {
    for (const { air, crickets, birds } of heardOutside("dan", noon)) {
      expect([air, crickets, birds]).toEqual([0, 0, []])
    }
  })
})

describe("the phone at the desk", () => {
  /** How loud it rings for a player in each of these states. */
  const ringFor = (playerId: string, states: readonly GameState[]) =>
    loudnessOf("ring", playerId, states)
  const quiet = gameWith({
    ann: { place: innWorld.desk },
    bob: { place: IN_HALLWAY },
    cid: { place: IN_ROOM_3 },
  })
  const rings = { by: "someone", since: 1 }
  const ringing = { ...quiet, phone: { ...quiet.phone, rings } }

  it("is heard for as long as it rings, from the first state on", () => {
    const states = [ringing, ringing, quiet, ringing]
    const [first, ...rest] = ringFor("ann", states)
    expect(first).toBeGreaterThan(0.9)
    expect(rest).toEqual([first, 0, first])
  })

  it("is heard in the hallway, and more softly in the rooms", () => {
    const [ann, bob, cid] = ["ann", "bob", "cid"].map(
      (id) => ringFor(id, [ringing])[0],
    )
    expect(bob).toBeLessThan(ann)
    expect(cid).toBeLessThan(bob)
    expect(cid).toBeGreaterThan(0)
  })

  it("is silent for someone who isn't in the game", () => {
    expect(ringFor("dan", [ringing])).toEqual([0])
  })
})

describe("an alarm clock", () => {
  const room = "room-3"
  const all = clockSpots(innWorld, room, CONFIG).map(() => ({ at: 0 }))
  const ringing = {
    ...gameWith({ ann: { place: IN_HALLWAY }, bob: { place: innWorld.desk } }),
    clocks: {
      ...{ by: "kevin", room, day: 0 },
      all: all.with(5, { at: 0, rings: 1 } as (typeof all)[number]),
    },
  }

  it("is heard while it rings, less from further away, and else not", () => {
    const quiet = { ...ringing, clocks: { ...ringing.clocks, all } }
    const [near, far] = ["ann", "bob"].map((id) =>
      loudnessOf("alarm", id, [ringing, quiet]),
    )
    expect(near[0]).toBeGreaterThan(far[0])
    expect(far[0]).toBeGreaterThan(0)
    expect([near[1], far[1]]).toEqual([0, 0])
  })
})

describe("mopping", () => {
  /** How loud it is for a player in each of these states. */
  const mopFor = (playerId: string, states: readonly GameState[]) =>
    loudnessOf("mop", playerId, states)
  const players = {
    ann: { place: IN_HALLWAY },
    bob: { place: IN_HALLWAY },
    cid: { place: IN_ROOM_1 },
  }
  /** Mud in the hallway that has had so many steps of work, or is gone. */
  const when = (step: number, work: number | null) =>
    gameWith(players, { step, mud: work === null ? [] : [{ ...MUD, work }] })

  it("is heard while somebody mops, by all in the room, until they stop", () => {
    const states = [
      ...[when(1, 0), when(2, 1), when(3, 2)],
      // They let go, and it dries.
      ...[when(4, 1), when(5, 0), when(6, 0)],
    ]
    for (const id of ["ann", "bob"])
      expect(mopFor(id, states)).toEqual([0, 1, 1, 0, 0, 0])
    expect(mopFor("cid", states)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it("stops once the floor is clean, also when states are skipped", () => {
    const most = CONFIG.mudWorkSteps - 1
    const states = [when(1, 0), when(most, most - 1), when(most + 2, null)]
    expect(mopFor("ann", states)).toEqual([0, 1, 0])
  })

  it("isn't heard of mud that was worked on before they came", () => {
    expect(mopFor("ann", [when(1, 5), when(2, 5)])).toEqual([0, 0])
  })

  it("is heard of foam too", () => {
    const { id } = foamSpotsOf(innWorld).find(({ room }) => room === "hallway")!
    const foamy = [0, 1].map((work) =>
      gameWith(players, {
        ...{ step: work + 1, mud: [] },
        foam: { since: 0, stopped: 0, spots: { [id]: work } },
      }),
    )
    expect(mopFor("ann", foamy)).toEqual([0, 1])
  })

  it("isn't heard of a bed that is made", () => {
    const [where, bed] = Object.entries(innWorld.rooms).flatMap(
      ([name, { fixtures }]) =>
        fixtures
          .filter(({ type }) => type === "bed")
          .map(({ id }) => [name, id]),
    )[0]
    const { guestDestination: place } = innWorld.guestRooms[where]
    const making = [0, 1].map((work) =>
      gameWith(
        { ann: { place } },
        {
          step: work,
          fixtures: { ...newGame.fixtures, [bed]: { done: false, work } },
        },
      ),
    )
    expect(mopFor("ann", making)).toEqual([0, 0])
  })

  it("is silent for someone who isn't in the game", () => {
    expect(mopFor("dan", [when(1, 0), when(2, 1)])).toEqual([0, 0])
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

  it("comes from right outside as the power goes out", () => {
    const CUT = 200
    const states = everyStep
      .filter(({ step }) => step >= CUT - 1 && step < CUT + 100)
      .map((state) => ({
        ...state,
        power: state.step < CUT ? null : { out: CUT, work: 0 },
      }))
    const thunderIn = (some: readonly GameState[]) =>
      heardBy("ann", some, { config })
        .flat()
        .filter((sound) => sound === "thunderclap")
    expect(thunderIn(states)).toHaveLength(1)
    // Not again for who loads the game
    expect(thunderIn(states.slice(1))).toEqual([])
  })

  it("follows each flash while the power is out", () => {
    const CUT = 200
    const states = Array.from({ length: 1200 }, (_, i) => ({
      ...at(CUT - 1 + i),
      power: i === 0 ? null : { out: CUT, work: 0 },
    }))
    const struck = strikesWith([], states.at(-1)!, config)
    const last = struck.at(-1)!
    const isHeard = last.step + last.thunderAfter <= states.at(-1)!.step
    const heard = heardBy("ann", states, { config }).flat()
    const thunder = heard.filter((sound) =>
      ["thunderclap", "rumble"].includes(sound),
    )
    expect(thunder).toHaveLength(struck.length - (isHeard ? 0 : 1))
    expect(new Set(thunder).size).toBe(2)
  })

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
    const apart = { ann: { place: IN_HALLWAY }, bob: { place: IN_ROOM_3 } }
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

describe("the hen", () => {
  const { desk } = innWorld
  const SPOT = { x: desk.x + CONFIG.unitsPerTile, y: desk.y }
  const about = (
    step: number,
    change: Partial<GameState> = {},
    laid = 0,
    ann: Partial<Player> = {},
  ) =>
    gameWith(
      { ann: { place: desk, ...ann }, bob: { place: IN_ROOM_1 } },
      {
        step,
        hen: {
          bird: { place: SPOT, random: 1, sits: 1, lays: 0 },
          ...{ laid, eggs: [] },
        },
        ...change,
      },
    )

  it("clucks now and then, and tells of each egg, far less through walls", () => {
    const steps = Array.from({ length: 2 * CLUCKS_EVERY }, (_, i) => i + 1)
    const all = (who: string) =>
      heardBy(
        who,
        steps.map((step) => about(step)),
      ).flat()
    expect(all("ann")).toEqual(["cluck", "cluck"])
    expect(all("bob")).toEqual([])
    expect(heardBy("ann", [about(1), about(2, {}, 1)]).flat()).toEqual([
      "cackle",
    ])
  })

  it("has an egg go splat, and whoever stepped on it yelp, with no bite", () => {
    const patch = { ...CONFIG.mudPatch, ...SPOT, work: 0, id: "mud-2-egg-0" }
    const bitten = { left: 20, moveX: 0, moveY: 0, by: "egg" } as const
    const states = [
      about(1),
      about(2, { mud: [patch] }, 0, { bitten }),
      about(3, { mud: [patch] }, 0, { bitten }),
    ]
    expect(heardBy("ann", states).flat()).toEqual(["splat", "yelp"])
  })
})

it("hears the dog bark twice in a row, less so through walls", () => {
  const place = innWorld.desk
  const { every, at } = CONFIG.dog.barks
  const barking = (step: number) =>
    gameWith(
      { ann: { place }, bob: { place: IN_ROOM_1 } },
      {
        step,
        dog: {
          ...{ place, owner: "gus", random: 1, does: "homes", sinceMud: 0 },
          barks: { door: "hallway/lobby", since: 1 },
        },
      },
    )
  const [near, behind] = ["ann", "bob"].map((playerId) => {
    const heard: number[] = []
    const listen = createEars({
      ...{ world: innWorld, playerId, config: STILL, hush() {} },
      play(sound, how) {
        if (sound === "bark") heard.push(how!.loudness!)
      },
      loop() {},
    })
    for (let step = 0; step < every; step += 1) listen(barking(1 + step))
    return heard
  })
  expect(near).toEqual(at.map(() => 1))
  for (const loudness of behind) expect(loudness).toBeLessThan(0.5)
})

describe("the skunk", () => {
  const place = innWorld.desk
  const about = (step: number, does?: Skunk["does"]): GameState => ({
    ...{ ...createGame(innWorld, { seed: 1, players: ["ann"] }), step },
    players: [{ id: "ann", place }],
    ...(does && { skunk: { place, does, since: 1 } }),
  })
  const heardAs = (does: Skunk["does"]) =>
    heardBy("ann", [
      about(0),
      ...Array.from({ length: 30 }, (_, i) => about(i + 1, does)),
    ])
      .flat()
      .filter((sound) => sound === "patter" || sound === "goose")

  it("stamps its feet as a warning, and hisses once as it sprays", () => {
    const stamps = heardAs("warns")
    expect(stamps.length).toBeGreaterThan(1)
    expect(new Set(stamps)).toEqual(new Set(["patter"]))
    expect(heardAs("sprays")).toEqual(["goose"])
    expect(heardAs("sits")).toEqual([])
  })
})

describe("the goose", () => {
  const { place } = { place: innWorld.desk }
  const about = (
    step: number,
    goose: Partial<Goose> | "notYet" | "gone",
    {
      ann = {},
      ...change
    }: Partial<GameState> & { ann?: Partial<Player> } = {},
  ) =>
    gameWith(
      { ann: { place, ...ann }, bob: { place: IN_ROOM_1 } },
      {
        step,
        goose:
          typeof goose === "string"
            ? goose
            : { ...{ place, does: "stalks", since: 1 }, ...goose },
        ...change,
      },
    )
  const steps = Array.from({ length: 30 }, (_, i) => i + 1)
  const heardAs = (does: Goose["does"], who = "ann") =>
    heardBy(who, [
      about(0, "notYet"),
      ...steps.map((step) => about(step, { does })),
    ]).flat()

  it("honks as often as its beak opens, and hisses once before it charges", () => {
    const often = steps.length / CONFIG.stepsPerSecond / HONK_EVERY
    const honks = heardAs("honks").filter((sound) => sound === "goose")
    expect(Math.abs(honks.length - often)).toBeLessThanOrEqual(1)
    expect(heardAs("hisses")).toEqual(["goose"])
    expect(heardAs("stalks")).toEqual([])
  })

  it("is heard far less through walls, and so is its bite", () => {
    const loudnessFor = (playerId: string) => {
      const heard: number[] = []
      const listen = createEars({
        ...{ world: innWorld, playerId, config: STILL, hush() {} },
        play(sound, how) {
          if (sound === "goose" || sound === "chomp") heard.push(how!.loudness!)
        },
        loop() {},
      })
      const bitten = { left: 20, moveX: 0, moveY: 0 } as const
      listen(about(0, "notYet"))
      listen(about(1, { does: "hisses" }, { ann: { bitten } }))
      return heard
    }
    const [near, behind] = ["ann", "bob"].map(loudnessFor)
    expect(near).toEqual([1, 1])
    for (const loudness of behind) expect(loudness).toBeLessThan(0.4)
  })

  it("honks in the street on a later day while the front door is open", () => {
    const waits = (step: number, openSince?: number) =>
      about(step, "gone", {
        gooseReturns: openSince === undefined ? "waits" : { openSince },
      })
    const heard = heardBy("ann", [
      waits(0),
      ...steps.map((step) => waits(step, 1)),
    ])
    expect(heard.flat()).toEqual(["goose"])
    expect(heard[1]).toEqual(["goose"])
    expect(
      heardBy(
        "ann",
        steps.map((step) => waits(step)),
      ).flat(),
    ).toEqual([])
  })

  it("bangs at a door over and over", () => {
    const bangs = heardAs("bangs").filter((sound) => sound === "slam")
    expect(bangs.length).toBeGreaterThan(1)
  })

  it("bites with a chomp, and whoever it was yelps", () => {
    const bitten = { left: 20, moveX: 0, moveY: 0 } as const
    const states = [1, 2, 3].map((step) =>
      about(step, {}, step > 1 ? { ann: { bitten } } : {}),
    )
    expect(heardBy("ann", states).flat()).toEqual(["chomp", "yelp"])
  })

  it("throws the front door open as it comes in", () => {
    const { id } = frontDoorOf(innWorld)!
    const shut = about(0, "notYet")
    const open = about(
      1,
      { does: "storms" },
      { doors: { ...shut.doors, [id]: true } },
    )
    const near = { ann: { place: insideFrontDoor(innWorld)! } }
    const heard = heardBy("ann", [
      { ...shut, players: [{ ...shut.players[0], ...near.ann }] },
      { ...open, players: [{ ...open.players[0], ...near.ann }] },
    ])
    expect(heard.flat()).toContain("slam")
  })
})

describe("a raccoon", () => {
  const { guestDestination: IN_THERE } = innWorld.guestRooms["room-1"]
  const about = (step: number, change: Partial<Raccoon>, place = IN_THERE) =>
    gameWith(
      { ann: { place } },
      {
        step,
        raccoon: {
          ...{ place: IN_THERE, random: 1, sits: 1, loot: 0 },
          ...change,
        },
      },
    )
  const steps = Array.from({ length: 3 * PATTER_EVERY }, (_, i) => i + 1)
  const way = [{ x: IN_THERE.x + CONFIG.unitsPerTile, y: IN_THERE.y }]

  it("squeaks once as it takes flight, and its feet patter", () => {
    const heard = heardBy("ann", [
      about(0, {}),
      ...steps.map((step) => about(step, { way, flees: true })),
    ]).flat()
    expect(heard.filter((sound) => sound === "squeak")).toHaveLength(1)
    expect(heard.filter((sound) => sound === "patter")).toHaveLength(3)
  })

  it("rustles in a bin, for who is near enough", () => {
    const digs = (place?: Place) =>
      heardBy(
        "ann",
        Array.from({ length: CONFIG.raccoon.digSteps + 1 }, (_, step) =>
          about(step, { does: "digs" }, place),
        ),
      ).flat()
    expect(new Set(digs())).toEqual(new Set(["rustle"]))
    expect(digs(middleOf(innWorld.rooms["supply-closet"].floors[0]))).toEqual(
      [],
    )
  })
})

describe("a bat", () => {
  const { hallwayEntrance: HERE } = innWorld.guestRooms["room-1"]
  const batty = (step: number, change: Partial<Mouse> = {}, dark = [""]) =>
    gameWith(
      { ann: { place: HERE } },
      {
        step,
        bat: {
          flies: { ...{ place: HERE, random: 1, sits: 0 }, ...change },
          ...{ until: 1000, seenBy: [] },
          dark: dark.filter((room) => room !== ""),
        },
      },
    )
  const steps = Array.from({ length: 4 * SQUEAKS_EVERY }, (_, i) => i + 1)

  it("squeaks now and then and flutters, and squeaks at once in a fright", () => {
    const calm = heardBy(
      "ann",
      steps.map((step) => batty(step)),
    ).flat()
    const squeaks = calm.filter((sound) => sound === "squeak").length
    expect(squeaks).toBeGreaterThanOrEqual(3)
    expect(squeaks).toBeLessThanOrEqual(5)
    expect(calm).toContain("rustle")
    const at = 1
    const fright = heardBy("ann", [batty(at), batty(at + 1, { flees: true })])
    expect(fright.flat()).toContain("squeak")
  })

  it("has lamps click as they are put out and lit, but not as it is gone", () => {
    const out = batty(2, {}, ["hallway"])
    expect(heardBy("ann", [batty(1), out]).flat()).toContain("latch")
    expect(heardBy("ann", [out, batty(3)]).flat()).toContain("unlatch")
    const gone = { ...batty(3), bat: null }
    expect(heardBy("ann", [out, gone]).flat()).not.toContain("unlatch")
  })
})

describe("a mouse", () => {
  const [room, { guestDestination: IN_THERE }] = Object.entries(
    innWorld.guestRooms,
  ).find(([, each]) => each.mouse)!
  const way = [{ x: IN_THERE.x + 5 * CONFIG.unitsPerTile, y: IN_THERE.y }]
  const mousy = (
    step: number,
    mouse: Partial<Mouse> | "gone",
    { bob = IN_THERE, ...change }: Partial<GameState> & { bob?: Place } = {},
  ) =>
    gameWith(
      { ann: { place: IN_THERE }, bob: { place: bob } },
      {
        step,
        mice: {
          [room]:
            mouse === "gone"
              ? mouse
              : { ...{ place: IN_THERE, random: 1, sits: 1 }, ...mouse },
        },
        ...change,
      },
    )
  const steps = Array.from({ length: 3 * PATTER_EVERY }, (_, i) => i + 1)

  it("squeaks once as it takes flight, and its feet patter as it runs", () => {
    const states = [
      mousy(0, {}),
      ...steps.map((step) => mousy(step, { way, flees: true })),
    ]
    const heard = heardBy("ann", states).flat()
    expect(heard.filter((sound) => sound === "squeak")).toHaveLength(1)
    expect(heard.filter((sound) => sound === "patter")).toHaveLength(3)
    const about = steps.map((step) => mousy(step, { way }))
    expect(new Set(heardBy("ann", about).flat())).toEqual(new Set(["patter"]))
  })

  it("is heard as well if it is the magician's", () => {
    const trevor = { place: IN_THERE, random: 1, sits: 1 }
    const states = [
      mousy(0, "gone", { trevor }),
      ...steps.map((step) =>
        mousy(step, "gone", { trevor: { ...trevor, way, flees: true } }),
      ),
    ]
    const heard = heardBy("ann", states).flat()
    expect(heard).toContain("squeak")
    expect(heard).toContain("patter")
  })

  it("is silent while it sits, and once it is gone", () => {
    for (const mouse of [{}, "gone"] as const)
      expect(
        heardBy(
          "ann",
          steps.map((step) => mousy(step, mouse)),
        ).flat(),
      ).toEqual([])
  })

  it("is heard only from near", () => {
    const states = [
      mousy(0, {}, { bob: IN_ROOM_1 }),
      ...steps.map((step) =>
        mousy(step, { way, flees: true }, { bob: IN_ROOM_1 }),
      ),
    ]
    expect(heardBy("bob", states).flat()).toEqual([])
  })

  it("has its guest slam the door behind them", () => {
    const door = `hallway/${room}`
    const ends = (doing: Guest["doing"]) => {
      const isOpen = (open: boolean, step: number, now = doing) => {
        const state = mousy(step, "gone")
        return {
          ...state,
          doors: { ...state.doors, [door]: open },
          guests: [{ ...state.guests[0], place: IN_THERE, room, doing: now }],
        }
      }
      return heardBy("ann", [
        isOpen(true, 1),
        isOpen(false, 2, "calmsDown"),
      ]).flat()
    }
    expect(ends({ flees: 1 })).toEqual(["slam"])
    expect(ends("reading")).toEqual(["latch"])
  })
})

describe("the night", () => {
  /** Bob, who isn't there, opens nothing: the doors do it by themselves. */
  const night = (step: number, isOpen: boolean, inBed?: number): GameState => {
    const state = gameWith(
      {
        ann: { place: IN_MANAGER_ROOM, ...(inBed !== undefined && { inBed }) },
      },
      { step },
    )
    const doors = Object.fromEntries(
      Object.keys(state.doors).map((id) => [id, isOpen]),
    )
    return { ...state, doors }
  }

  it("is slept through: nothing of it is heard", () => {
    const through = (inBed?: number) =>
      heardBy("ann", [
        night(1000, false, inBed),
        night(1100, true, inBed),
        night(1200, false, inBed),
      ]).flat()
    expect(new Set(through())).toEqual(new Set(["unlatch", "latch"]))
    expect(through(0)).toEqual([])
  })
})

describe("the report at the end of the day", () => {
  const paid = (id: string) => ({
    ...{ guest: id, room: "room-1", amount: 90, fullPrice: 90 },
    ...{ stars: 4, reasons: [], paidAt: 0 },
  })
  const payments = [paid("pat"), paid("kim")]
  const { steps, guests, shownAt } = ceremonyOf(payments, STILL)
  /** So many steps after they went to bed, or once they have closed it. */
  const reading = (since: number | null) =>
    gameWith(
      {
        ann: {
          ...{ place: IN_MANAGER_ROOM, inBed: 0 },
          ...(since !== null && { reads: Math.max(0, steps - since) }),
        },
        bob: { place: IN_HALLWAY },
      },
      { payments, step: 0 },
    )
  const all = Array.from({ length: steps + 5 }, (_, i) => reading(i))

  it("rings up each guest as they pay, and the bell once it can be closed", () => {
    const heard = heardBy("ann", all).flatMap((sounds, since) =>
      sounds.map((sound) => [since, sound]),
    )
    expect(heard).toEqual([
      ...guests.map(({ paysAt }) => [paysAt, "register"]),
      [steps, "bell"],
    ])
  })

  it("is heard by nobody else, nor again after a reload or as it closes", () => {
    expect(heardBy("bob", all).flat()).toEqual([])
    expect(heardBy("ann", [reading(steps), reading(null)]).flat()).toEqual([])
  })

  it("rings up those who are left just once when it is skipped", () => {
    const start = CONFIG.closeSteps
    const skipped = [reading(start), reading(shownAt), reading(shownAt + 1)]
    expect(heardBy("ann", skipped)).toEqual([[], ["register"], []])
  })

  it("rings up the mortgage for who pays it, and rings no bell on its page", () => {
    const on = (reads: number, mortgage = 0) => {
      const state = reading(steps)
      const [ann, bob] = state.players
      const page = { page: "mortgage", reads } as const
      return {
        ...{ ...state, spent: { mortgage, shop: 0, wages: 0 } },
        players: [{ ...ann, ...page }, bob],
      }
    }
    const { players: up } = reading(null)
    const paid = { ...on(0, 100), players: up }
    const all = [reading(steps), on(2), on(1), on(0), paid, paid]
    expect(heardBy("ann", all).flat()).toEqual(["register"])
    expect(heardBy("bob", all).flat()).toEqual([])
  })
})

describe("the electricity", () => {
  it("is heard to go out, and to come back, wherever one is", () => {
    const by = (step: number, power: GameState["power"]) =>
      gameWith({ ann: { place: IN_ROOM_1 } }, { step, power })
    const out = { out: 100, work: 0 }
    const heard = heardBy("ann", [
      ...[by(99, null), by(100, out), by(101, out)],
      ...[by(102, { back: 102 }), by(103, { back: 102 })],
    ])
    expect(heard).toEqual([
      ...[[], ["powerOut", "thunderclap"], [], ["powerOn"], []],
    ])
  })
})

it("rings up what those pay who napped in the lobby", () => {
  const by = (step: number, tips?: number) =>
    gameWith({ ann: { place: IN_ROOM_1 } }, { step, ...(tips && { tips }) })
  const heard = heardBy("ann", [by(99), by(100, 8), by(101, 8)])
  expect(heard.map((all) => all.includes("register"))).toEqual([
    ...[false, true, false],
  ])
})

describe("the moment the power goes out", () => {
  const OUT = 100
  const SECOND = CONFIG.stepsPerSecond
  const [black, over] = [BLACKOUT.clunks.at(-1)!, BLACKOUT.over].map((at) =>
    Math.round(at * SECOND),
  )
  const states = Array.from({ length: over + SECOND }, (_, i) =>
    gameWith(
      { ann: { place: BEHIND_DESK } },
      {
        step: OUT - 1 + i,
        power: i === 0 ? null : { out: OUT, work: 0 },
        phone: { ...newGame.phone, rings: { by: "guest-1", since: OUT } },
      },
    ),
  )
  const listen = () => {
    const heard: { step: number; sound: string }[] = []
    const loud: { step: number; loudness: number }[] = []
    let step = 0
    const ears = createEars({
      ...{ world: innWorld, playerId: "ann" },
      loop: (_, loudness) => void loud.push({ step, loudness }),
      play: (sound) => heard.push({ step, sound }),
      hush: () => heard.push({ step, sound: "hush" }),
    })
    for (const state of states) {
      step = state.step - OUT
      ears(state)
    }
    return { heard, loud }
  }

  it("is thunder at once, and the current failing", () => {
    const first = listen().heard.filter(({ step }) => step === 0)
    expect(first.map(({ sound }) => sound).toSorted()).toEqual([
      "powerOut",
      "thunderclap",
    ])
  })

  it("ends with the last lamp, and then all is silent until it is over", () => {
    const { heard, loud } = listen()
    const dark = heard.filter(({ step }) => step >= black && step < over)
    expect(dark).toEqual([
      { step: black, sound: "hush" },
      { step: black, sound: "lastLamp" },
    ])
    const during = (from: number, to: number) =>
      loud.filter(({ step }) => step >= from && step < to)
    const isLoud = ({ loudness }: { loudness: number }) => loudness > 0
    expect(during(0, black).some(isLoud)).toBe(true)
    expect(during(black, over).some(isLoud)).toBe(false)
    expect(during(over, Infinity).some(isLoud)).toBe(true)
  })
})

describe("the wind of the first day", () => {
  it("is heard to rise, once, for as long before its bang as the rules have it", () => {
    const by = (step: number, wind: GameState["wind"]) =>
      gameWith({ ann: { place: IN_ROOM_1 } }, { step, wind })
    const wind = { blows: 100 + CONFIG.firstDay.gustSteps }
    const heard = heardBy("ann", [by(99, null), by(100, wind), by(101, wind)])
    expect(heard).toEqual([[], ["gust"], []])
    // And again as somebody has shut the door, but no more once it is over
    const again = { ...wind, again: 200 + CONFIG.firstDay.gustSteps }
    const shut = heardBy("ann", [
      ...[by(200, wind), by(201, again), by(202, { ...again, over: 202 })],
      by(203, { ...again, over: 202 }),
    ])
    expect(shut).toEqual([[], ["gust"], [], []])
    expect(CONFIG.firstDay.gustSteps).toBe(GUST_SECONDS * CONFIG.stepsPerSecond)
  })
})

describe("the children who sleep on the morning after", () => {
  const { startMinute, stepsPerDay, stepsPerSecond, morningAfter } = CONFIG
  const at = (minutes: number) =>
    stepsPerDay + stepsIn(minutes - startMinute, CONFIG)
  /** How often one is heard in half a minute, and how loud at most. */
  const snoresFrom = (
    minutes: number,
    player: Partial<Player> = {},
    change: Partial<GameState> = {},
    isMusicSnoring = (): boolean => false,
  ) => {
    const states = Array.from({ length: 30 * stepsPerSecond }, (_, i) =>
      gameWith(
        { ann: { place: innWorld.desk, ...player } },
        { ...SERVED, step: at(minutes) + i, ...change },
      ),
    )
    return heardBy("ann", states, { world: bookedInn, isMusicSnoring })
      .flat()
      .filter((each) => each === "snore").length
  }

  it("snore, for who is in a room with them, until they get up", () => {
    const { leaves } = morningAfter
    const count = snoresFrom(7 * 60)
    expect(count).toBeGreaterThan(5)
    expect(count).toBeLessThan(20)
    expect(snoresFrom(7 * 60, { place: IN_ROOM_3 })).toBe(0)
    expect(snoresFrom(leaves + 60)).toBe(0)
    expect(snoresFrom(7 * 60, {}, { visit: null })).toBe(0)
    expect(snoresFrom(7 * 60, { inBed: 1 })).toBe(0)
  })

  it("are silent while the music has snores of its own", () => {
    expect(snoresFrom(7 * 60, {}, {}, () => true)).toBe(0)
    let count = 0
    // It begins, or ends, somewhere in between.
    const some = snoresFrom(7 * 60, {}, {}, () => (count += 1) > 3)
    expect(some).toBe(3)
  })

  it("slam the front door behind the last of them, all over the inn", () => {
    const states = [
      gameWith(
        { ann: { place: IN_ROOM_3 }, bob: { place: innWorld.desk } },
        {
          ...{ ...SERVED, step: at(morningAfter.leaves) },
          // No guest goes through it just then.
          ...{ guests: [], arrivals: { day: 0, came: 0, due: [] } },
        },
      ),
    ]
    while (states.at(-1)!.step < at(9 * 60))
      states.push(tick(bookedInn, states.at(-1)!, {}))
    const front = frontDoorOf(bookedInn)!.id
    const shuts = states.findIndex(
      ({ doors }, i) => i > 0 && !doors[front] && states[i - 1].doors[front],
    )
    expect(shuts).toBeGreaterThan(0)
    for (const id of ["ann", "bob"]) {
      const heard = heardBy(id, states, { world: bookedInn })
      expect(heard[shuts], id).toContain("slam")
      expect(heard[shuts], id).not.toContain("latch")
      expect(heard.flat().filter((each) => each === "slam")).toHaveLength(1)
      // And then they sigh, once.
      const sighs = heard.flatMap((each, i) =>
        each.includes("sigh") ? [i] : [],
      )
      expect(sighs, id).toHaveLength(1)
      expect(sighs[0]).toBeGreaterThan(shuts)
    }
  })
})

describe("work on the fuse box", () => {
  const { fuseBox } = innWorld
  const foot = {
    x: fuseBox!.x + fuseBox!.width / 2,
    y: fuseBox!.y + fuseBox!.height + CONFIG.unitsPerTile,
  }
  const players = {
    ann: { place: foot },
    bob: { place: foot },
    cid: { place: IN_ROOM_1 },
  }
  /** The power out, with so many steps of work done, or back. */
  const when = (step: number, work: number | null) =>
    gameWith(players, {
      step,
      power: work === null ? { back: step } : { out: 0, work },
    })
  /** How loud it is for a player in each of these states. */
  const sparksFor = (playerId: string, states: readonly GameState[]) =>
    loudnessOf("spark", playerId, states)

  it("is heard while somebody is at it, by all in the room, until they stop", () => {
    const states = [when(1, 0), when(2, 1), when(3, 2), when(4, 1), when(5, 0)]
    for (const id of ["ann", "bob"])
      expect(sparksFor(id, states)).toEqual([0, 1, 1, 0, 0])
    expect(sparksFor("cid", states)).toEqual([0, 0, 0, 0, 0])
  })

  it("stops once the power is back", () => {
    const most = CONFIG.power.workSteps - 1
    const states = [when(1, most - 1), when(2, most), when(3, null)]
    expect(sparksFor("ann", states)).toEqual([0, 1, 0])
  })

  it("is no mopping", () => {
    expect(loudnessOf("mop", "ann", [when(1, 0), when(2, 1)])[1]).toBe(0)
  })
})

describe("a toilet that has run over", () => {
  const { bathroom, guestDestination, hallwayEntrance } =
    innWorld.guestRooms["room-3"]
  const wet = innWorld.rooms[bathroom!]
  const toiletAt = wet.furniture.find(({ kind }) => kind === "toilet")!
  const ann: Place = { x: toiletAt.x, y: toiletAt.y + 2 * CONFIG.unitsPerTile }
  const players = {
    ann: { place: ann },
    bob: { place: guestDestination },
    cid: { place: hallwayEntrance },
    dan: { place: innWorld.desk },
  }
  const since = stepsIn(CONFIG.firstDay.pileUp + 1 - CONFIG.startMinute, CONFIG)
  const most = CONFIG.toilet.floodSteps
  /** So many steps after it ran over, with so much work done, or all if null. */
  const when = (step: number, work: number | null, more: Partial<Guest> = {}) =>
    gameWith(players, {
      ...{ playFrom: 0, step: since + step },
      guests: [
        {
          ...{ ...newGame.guests[0], room: "room-3", plan: "stay" },
          ...{ doing: "reading", place: guestDestination, wants: null },
          ...(work !== null && {
            wants: { what: "toilet", since, ...(work > 0 && { work }) },
          }),
          ...more,
        } as Guest,
      ],
    })
  const floodFor = (playerId: string, states: readonly GameState[]) =>
    loudnessOf("flood", playerId, states)

  it("is heard to run beside it, more softly through doors, and not from afar", () => {
    const [beside, inRoom, inHallway, atDesk] = [
      "ann",
      "bob",
      "cid",
      "dan",
    ].map((id) => floodFor(id, [when(0, 0)])[0])
    expect(beside).toBeGreaterThan(0.9)
    expect(inRoom).toBeLessThan(beside)
    expect(inHallway).toBeLessThan(beside / 2)
    expect(Math.min(inRoom, inHallway)).toBeGreaterThan(0)
    expect(atDesk).toBe(0)
  })

  it("is softer as the water goes down, and silent once it is gone", () => {
    const [full, half, dry] = floodFor("ann", [
      ...[when(0, 0), when(1, most / 2), when(2, null)],
    ])
    expect(half).toBeLessThan(full)
    expect(half).toBeGreaterThan(0)
    expect(dry).toBe(0)
  })

  it("gurgles as the last of it goes, once, for who is near", () => {
    const states = [
      ...[when(0, 0), when(1, most - 2), when(2, most - 1)],
      ...[when(3, null), when(4, null)],
    ]
    expect(heardBy("ann", states)).toEqual([[], [], [], ["drain"], []])
    expect(heardBy("cid", states).flat()).toEqual(["drain"])
    expect(heardBy("dan", states).flat()).toEqual([])
  })

  it("doesn't gurgle if the water is gone with its guest", () => {
    const gone = { ...when(1, null), guests: [] }
    expect(heardBy("ann", [when(0, 0), gone]).flat()).toEqual([])
  })

  it("isn't heard of a toilet that is only blocked", () => {
    const wants = { what: "toilet", since: since + stepsIn(24 * 60, CONFIG) }
    const blocked = when(stepsIn(25 * 60, CONFIG), 0, {
      wants: wants as Guest["wants"],
    })
    expect(floodFor("ann", [blocked])).toEqual([0])
  })
})

describe("the bell that is stuck", () => {
  const stuck = Array.from({ length: 30 * CONFIG.stepsPerSecond }, (_, i) => ({
    ...at(1000 + i),
    players: newGame.players.map((each) => ({
      ...each,
      place: innWorld.desk,
    })),
    guests: [],
    bell: { since: 1001 },
  }))
  /** How loud each ding is, with how many steps after the bell stuck it comes. */
  const dingsIn = (states: readonly GameState[]) => {
    const dings: (readonly [number, number])[] = []
    let step = 0
    const listen = createEars({
      ...{ world: innWorld, playerId: "ann", hush() {}, loop() {} },
      play: (sound, { loudness } = { loudness: 1 }) => {
        if (sound === "bell") dings.push([step, loudness])
      },
    })
    for (const state of states) {
      step = state.step - 1001
      listen(state)
    }
    return dings
  }

  it("rings on and on, but softly after the first, and not too often", () => {
    const dings = dingsIn(stuck)
    const [[first, loud], ...others] = dings
    expect(first).toBe(0)
    expect(others.length).toBeGreaterThan(5)
    for (const [i, [step, loudness]] of others.entries()) {
      expect(loudness).toBeLessThan(loud / 2)
      expect(step - dings[i][0]).toBeGreaterThanOrEqual(
        2 * CONFIG.stepsPerSecond,
      )
    }
  })

  it("is silent while somebody holds it still", () => {
    const held = stuck.map((state, i) => ({
      ...state,
      bell: { since: 1001, work: i + 1 },
    }))
    expect(dingsIn(held.slice(5))).toEqual([])
  })
})

describe("a taxi whose guest has vanished", () => {
  const { waits } = CONFIG.vanished
  const DAY_2 = 2 * 24 * 60 + 8 * 60
  const [pat] = createGame(innWorld, { seed: 1, players: ["ann"] }).guests
  /** So many steps after it has come. */
  const after = (steps: number, says?: Guest["says"], isHidden = true) => {
    const step = stepsIn(DAY_2 - CONFIG.startMinute, CONFIG) + steps
    const hides = { at: "room-3/wardrobe", until: DAY_2 + waits }
    const guest: Guest = {
      ...{ ...pat, plan: "out", place: IN_ROOM_3 },
      ...(isHidden && { hides }),
      ...(says && { says }),
    }
    return gameWith(
      { ann: { place: IN_HALLWAY }, bob: { place: IN_ROOM_3 } },
      { step, playFrom: 0, guests: [guest] },
    )
  }
  const count = (id: string, states: readonly GameState[], sound: Sound) =>
    heardBy(id, states)
      .flat()
      .filter((each) => each === sound).length

  it("honks as it comes, and again until they are found, all over the inn", () => {
    const some = Array.from({ length: 60 }, (_, i) => after(10 * i))
    const states = [after(-1, undefined, false), ...some]
    for (const id of ["ann", "bob"]) {
      expect(count(id, states.slice(0, 2), "horn")).toBe(1)
      expect(count(id, states, "horn")).toBeGreaterThan(1)
      expect(count(id, states, "horn")).toBeLessThan(6)
    }
    const found = [after(0), ...some.map(() => after(600, undefined, false))]
    expect(count("ann", found, "horn")).toBe(0)
  })

  it("has them snore each time they mumble, for who is near", () => {
    const { step } = after(20)
    const states = [
      after(1),
      after(20, { line: "snoresInWardrobe", since: step }),
    ]
    expect(count("bob", states, "snore")).toBe(1)
    expect(count("bob", [...states, states[1]], "snore")).toBe(1)
  })
})

describe("the switch of the sign out front", () => {
  const { x, y, width, height } = innWorld.vacancy!.switch
  const place = {
    x: x + width / 2,
    y: y + height + CONFIG.playerHalfSize + 1,
  }
  const players = [
    { id: "ann", place },
    { id: "bob", place: innWorld.guestRooms["room-3"].interiorEntrance },
  ]
  const on = { ...newGame, players, guests: [] }
  const off: GameState = { ...at(1, on), noVacancy: true }

  it("clicks each time, and not for who is far from it", () => {
    const states = [on, off, at(2, off), at(3, on)]
    expect(heardBy("ann", states)).toEqual([[], ["latch"], [], ["latch"]])
    expect(heardBy("bob", states).flat()).toEqual([])
  })
})

describe("the box on the desk", () => {
  const players = [{ id: "ann", place: BEHIND_DESK }]
  const up = lyingOnDesk(innWorld, CONFIG)
  const down = { ...up, y: up.y + 3 * CONFIG.unitsPerTile }
  const withBoxAt = (step: number, thing: GameState["keepsakes"][string]) =>
    at(step, { ...newGame, players, guests: [], keepsakes: { [BOX]: thing } })

  it("thuds as it falls off, but not as it is put down", () => {
    const falls = [withBoxAt(1, up), withBoxAt(2, down), withBoxAt(3, down)]
    expect(heardBy("ann", falls)).toEqual([[], ["clunk"], []])
    const inHand = withBoxAt(2, { kind: "carried", by: "ann" })
    const isPutDown = [withBoxAt(1, up), inHand, withBoxAt(3, down)]
    expect(heardBy("ann", isPutDown).flat()).not.toContain("clunk")
  })
})

describe("who looks for his wife", () => {
  const start = withBob()
  const { other } = roomsOf(start)
  const place = inFrontOf(other)
  const his = (step: number, does: Bob["does"]): GameState => ({
    ...at(step, { ...start, players: [{ id: "ann", place }] }),
    strayBob: { ...start.strayBob!, does, place },
  })

  it("is heard as he begins to knock, once for each door", () => {
    const states = [his(1, "goes"), his(2, "knocks"), his(3, "knocks")]
    const heard = heardBy("ann", states)
    expect(heard.map((each) => each.includes("knock"))).toEqual([
      ...[false, true, false],
    ])
  })
})

describe("somebody who eats in the kitchen at night", () => {
  const { munchEvery } = CONFIG.cheese
  const eats = (steps: number) => eating(steps, {}, { ann: innWorld.desk })
  /** How often one hears them in the lobby in so many steps. */
  const bitesIn = (states: readonly GameState[]) =>
    heardBy("ann", states)
      .flat()
      .filter((each) => each === "chomp").length

  it("is heard in the lobby, bite after bite", () => {
    const start = eats(0)
    const states = Array.from({ length: munchEvery + 2 }, (_, i) => ({
      ...start,
      step: start.step + i,
    }))
    expect(bitesIn(states)).toBeGreaterThan(1)
    expect(bitesIn(states)).toBeLessThan(munchEvery / 10)
    const isGone = states.map((state) => ({ ...state, guests: [] }))
    expect(bitesIn(isGone)).toBe(0)
  })
})

describe("the numbers of rooms", () => {
  const players = [
    { id: "ann", place: IN_HALLWAY },
    { id: "bob", place: BEHIND_DESK },
  ]
  const before = { ...newGame, players, guests: [] }
  const fallen = dropNumbers(innWorld, at(1, before), CONFIG)
  // The one that lies nearest to ann, who hears it click
  const id = numberIdOf("room-1")
  const { [id]: lies, ...others } = fallen.numbers
  const numbers = { ...others, [id]: { kind: "carried", by: "ann" } } as const
  const inHand = at(2, { ...fallen, numbers })
  const hung = at(3, { ...fallen, numbers: others })
  const byDoor = innWorld.guestRooms["room-1"].hallwayEntrance
  const near = (state: GameState): GameState => ({
    ...state,
    players: [{ id: "ann", place: byDoor }, players[1]],
  })

  it("clatter once as they all fall, all over the inn", () => {
    const states = [before, fallen, at(2, fallen)]
    expect(heardBy("ann", states)).toEqual([[], ["clatter"], []])
    expect(heardBy("bob", states)).toEqual([[], ["clatter"], []])
  })

  it("clatter again as one falls off a wrong door, but not as it is put down", () => {
    expect(lies.kind).toBe("floor")
    expect(heardBy("ann", [hung, at(4, fallen)]).flat()).toEqual(["clatter"])
    expect(heardBy("ann", [inHand, at(4, fallen)]).flat()).toEqual([])
  })

  it("click as one is hung up, for who is near", () => {
    const states = [near(inHand), near(hung)]
    expect(heardBy("ann", states).flat()).toEqual(["latch"])
    expect(heardBy("bob", states).flat()).toEqual([])
  })
})

describe("a geyser", () => {
  const ROOM = "room-3"
  const { bathroom, hallwayEntrance } = innWorld.guestRooms[ROOM]
  const players = {
    ann: { place: middleOf(innWorld.rooms[bathroom!].floors[0]) },
    cid: { place: hallwayEntrance },
    dan: { place: innWorld.desk },
  }
  const START = 1000
  const when = (step: number, geyser?: GameState["geyser"]) =>
    gameWith(players, {
      ...{ playFrom: 0, step: START + step, guests: [] },
      ...(geyser && { geyser }),
    })
  const erupts = (work = 0) => ({
    ...{ since: START, spreadsFrom: START },
    toilets: { [ROOM]: { since: START, work } },
  })
  const gurgles = {
    ...{ since: START, spreadsFrom: START },
    toilets: { "room-1": { since: START, work: 0 } },
    next: { room: ROOM, at: START + 200, work: 0 },
  }

  it("is heard to break out all over the inn, once", () => {
    const states = [when(0), when(1, erupts()), when(2, erupts())]
    for (const id of ["ann", "cid", "dan"])
      expect(heardBy(id, states)).toEqual([[], ["rumble"], []])
  })

  it("runs like any flood, and goes down with a gurgle", () => {
    const most = CONFIG.geyser.plungeSteps
    const states = [when(1, erupts()), when(2, erupts(most - 1)), when(3)]
    const [full, last, dry] = loudnessOf("flood", "ann", states)
    expect(full).toBeGreaterThan(last)
    expect(last).toBeGreaterThan(0)
    expect(dry).toBe(0)
    expect(heardBy("ann", states).flat()).toEqual(["drain"])
  })

  it("is announced by a toilet that gurgles, again and again", () => {
    const states = Array.from({ length: 100 }, (_, i) => when(i, gurgles))
    const near = heardBy("cid", states).flat()
    expect(near.length).toBeGreaterThan(1)
    expect(near.length).toBeLessThan(6)
    expect(new Set(near)).toEqual(new Set(["drain"]))
  })
})

describe("the teeth of a séance", () => {
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const at = innWorld.guestRooms["room-1"].hallwayEntrance
  const heardFrom = (place: Place) => {
    const state: GameState = {
      ...game,
      players: [{ id: "ann", place }],
      seance: {
        ...{ random: 1, since: 0, until: 9999, next: 9999, circle: [] },
        teeth: { at },
      },
    }
    return loudnessOf("chatter", "ann", [state])[0]
  }

  it("chatter louder the nearer one is, also through walls", () => {
    const near = heardFrom(at)
    const { x, y } = at
    const further = heardFrom({ x: x + 8 * CONFIG.unitsPerTile, y })
    const inside = heardFrom(innWorld.guestRooms["room-1"].guestDestination)
    expect(near).toBe(1)
    expect(further).toBeLessThan(near)
    expect(further).toBeGreaterThan(0)
    expect(inside).toBeGreaterThan(0)
    expect(inside).toBeLessThan(near)
  })

  it("aren't heard without one", () => {
    expect(loudnessOf("chatter", "ann", [game])).toEqual([0])
  })
})

describe("a snowball fight", () => {
  const { place } = gameWith({ ann: { place: BEHIND_DESK } }).players[0]
  const fight = (balls: number, step = 1): GameState => ({
    ...{ ...gameWith({ ann: { place: BEHIND_DESK } }), step },
    snowFight: {
      ...{ since: 0, random: 1, fighters: [] },
      balls: Array.from({ length: balls }, (_, i) => ({
        ...{ by: `neighbor-${i}`, from: place, to: place },
        ...{ since: 0, lands: 2 },
      })),
    },
  })

  it("is heard as each ball lands, and not as it flies", () => {
    const heard = heardBy("ann", [fight(1), fight(1, 2), fight(0, 3)])
    expect(heard.map((all) => all.filter((each) => each === "rustle"))).toEqual(
      [...[[], [], ["rustle"]]],
    )
  })

  it("is not heard in another room", () => {
    const upstairs = [fight(1), fight(0, 3)].map((state) => ({
      ...state,
      players: gameWith({ ann: { place: IN_ROOM_1 } }).players,
    }))
    expect(heardBy("ann", upstairs).flat()).not.toContain("rustle")
  })
})
