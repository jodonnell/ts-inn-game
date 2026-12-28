import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { bakesAt, lobbySeats } from "@/src/game/sim/places"
import { withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { RESCUED, type RescuedId } from "@/src/outside/town/sim/place"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { interactionsOf } from "@/src/sim/interaction"
import { FLOOR } from "../../sim/bots"
import { isBuyer } from "@/src/game/sim/selling"
import { isAsleep, isAtDesk } from "@/src/sim/beds"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { innWorld } from "@/src/sim/rooms"
import { findRoom } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  emptied,
  livingHere,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* The rooms of those who were brought home: how they get one, and that they live there. */

const HOUR = 60
const SEATS = lobbySeats(innWorld)
const press = { ann: pressing }
const HEARD = ["armorer", "baker", "villa"] as const
/** Both at home without a room, whom ann has heard out, and she stands beside one of them. */
const home = withTown(
  livingHere(
    emptied(begun(["ann", "bob"]), "room-3"),
    {
      armorer: { thanked: ["ann", "bob"] },
      baker: { thanked: ["ann", "bob"] },
    },
    false,
  ),
  { heard: HEARD },
)
const besideThem = (state: WholeState, who: RescuedId) =>
  withAt(state, state.town!.residents[who]!.place, "ann")
const ROOMS = Object.keys(innWorld.guestRooms)
const ready = ROOMS.find((room) => isReadyToGive(innWorld, home, room))!
const withKey = (state: WholeState, room: string): WholeState => ({
  ...state,
  keys: { ...state.keys, [room]: { kind: "player", id: "ann" } },
})
const roomOf = (state: WholeState, who: string) =>
  ROOMS.find((room) => state.livedIn?.[room] === who)
const actIn = (state: WholeState) =>
  actOf(innWorld, state, state.players[0], CONFIG)
/** One of them as they are drawn. */
const drawn = (state: WholeState, who: string) =>
  withHousemates(innWorld, state).guests.find(({ id }) => id === who)!
const whereIs = (state: WholeState, who: RescuedId) =>
  findRoom(innWorld, state.town!.residents[who]!.place)

describe("giving somebody a room who was brought home", () => {
  it.each(RESCUED)("is done with its key, by E at the %s", (who) => {
    const others = RESCUED.filter((each) => each !== who)
    const { residents } = home.town!
    const alone = withTown(home, {
      residents: { ...residents, [others[0]]: undefined },
    })
    const has = besideThem(withKey(alone, ready), who)
    expect(actIn(has)).toEqual({
      ...{ kind: "giveRoom", who, room: ready, can: true },
    })
    const given = after(has, 1, press)
    expect(roomOf(given, who)).toBe(ready)
    expect(given.keys[ready]).toEqual({ kind: "guest", id: who })
    // They say something about it.
    expect(given.town!.talks.ann).toMatchObject({ who, page: 0 })
    expect(stateOf(given, innWorld)).not.toBeNull()
  })

  it("isn't done with that of a room that isn't ready, or is a guest's", () => {
    const { room } = home.guests.find((guest) => guest.room !== null)!
    const taken = besideThem(withKey(home, room!), "armorer")
    expect(actIn(taken)).toMatchObject({ kind: "giveRoom", can: false })
    expect(after(taken, 1, press).livedIn).toBeUndefined()
  })

  it("comes after their thanks, and is done once", () => {
    const { residents } = home.town!
    const new_ = withTown(home, {
      residents: { armorer: { ...residents.armorer!, thanked: [] } },
    })
    const has = besideThem(withKey(new_, ready), "armorer")
    expect(actIn(has)).toMatchObject({ kind: "talk", line: "armorerThanks" })
    const lives = livingHere(home, { armorer: { thanked: ["ann"] } })
    const more = emptied(lives, "room-2")
    expect(isReadyToGive(innWorld, more, "room-2")).toBe(true)
    const again = besideThem(withKey(more, "room-2"), "armorer")
    expect(actIn(again)?.kind).not.toBe("giveRoom")
  })
})

it("buys nothing, whoever lives there", () => {
  const lives = livingHere(begun(), {
    armorer: { thanked: ["ann"] },
    baker: { thanked: ["ann"] },
  })
  const { guests } = withHousemates(innWorld, lives)
  const up = guests.filter(({ plan }) => plan === "sit" || plan === "leave")
  for (const who of RESCUED) {
    const one = up.find(({ id }) => id === who)!
    expect(isBuyer(lives.town!, one), who).toBe(false)
    expect(isBuyer(lives.town!, { ...one, id: "somebody" })).toBe(true)
  }
})

describe("who has a room for good", () => {
  const lives = withTown(
    livingHere(begun(["ann", "bob"]), {
      armorer: { thanked: ["ann", "bob"] },
      baker: { thanked: ["ann", "bob"] },
    }),
    { heard: HEARD },
  )
  const [armorers, bakers] = RESCUED.map((who) => roomOf(lives, who)!)
  /** The day after, from its small hours on, while nobody of the players sleeps. */
  const night = until(atTime(lives, (24 + 1) * HOUR), (state) =>
    RESCUED.every((who) => isAsleep({ doing: drawn(state, who).doing })),
  )

  it("sleeps in the bed of it, and keeps it", () => {
    for (const who of RESCUED) {
      const { doing, room } = drawn(night, who)
      expect(isAsleep({ doing }), who).toBe(true)
      expect(room).toBe(roomOf(lives, who))
      expect(whereIs(night, who)).toBe(room)
    }
    expect(night.livedIn).toEqual(lives.livedIn)
    expect(stateOf(night, innWorld)).not.toBeNull()
  })

  it("says nothing asleep", () => {
    for (const who of RESCUED)
      expect(actIn(besideThem(night, who))?.kind).not.toBe("talk")
  })

  it("is up in the morning, and works: the armorer at the desk of his room", () => {
    const morning = until(
      atTime(night, (24 + 9) * HOUR),
      (state) => isAtDesk(drawn(state, "armorer")),
      {},
      3000,
    )
    expect(whereIs(morning, "armorer")).toBe(armorers)
    const bakes = findRoom(innWorld, bakesAt(innWorld, CONFIG)!)
    const atWork = until(morning, (state) => whereIs(state, "baker") === bakes)
    expect(bakes).not.toBe(bakers)
    expect(stateOf(atWork, innWorld)).not.toBeNull()
  })

  it("sits in the lobby after work", () => {
    const lobby = findRoom(innWorld, lobbySeats(innWorld)[0].beside)
    const evening = after(atTime(lives, 18.5 * HOUR), 1500)
    for (const who of RESCUED) expect(whereIs(evening, who)).toBe(lobby)
  })
})

describe("who has none yet", () => {
  it("doesn't work, and says so", () => {
    const later = after(atTime(home, (24 + 9) * HOUR), 1500)
    const lobby = findRoom(innWorld, lobbySeats(innWorld)[0].beside)
    for (const who of RESCUED) {
      expect(whereIs(later, who)).toBe(lobby)
      const said = after(besideThem(later, who), 1, press)
      expect(said.town!.talks.ann?.line).toBe(`${who}HasNoRoom`)
    }
    expect(later.town!.bread).toBeUndefined()
  })
})

describe("a key in hand beside somebody without a room", () => {
  const { residents } = home.town!
  /** The armorer in one of the seats, and ann somewhere in reach of him with the key. */
  const inSeat = (seat: (typeof SEATS)[number], room = ready) =>
    withKey(
      withTown(home, {
        residents: { armorer: { ...residents.armorer!, place: seat.beside } },
      }),
      room,
    )
  const around = (state: WholeState) => {
    const { place } = state.town!.residents.armorer!
    return FLOOR.cells
      .filter(
        ({ at }) =>
          farBetween(at, place) < 1.8 * CONFIG.unitsPerTile &&
          findRoom(innWorld, at) === findRoom(innWorld, place),
      )
      .map(({ at }) => withAt(state, at, "ann"))
  }
  const doorsBy = (state: WholeState) =>
    around(state).filter(
      (each) =>
        interactionsOf(innWorld, each, each.players[0], CONFIG).tap?.kind ===
        "door",
    )

  it("opens a door that is in reach, and never gives the room there", () => {
    const [byDoors] = SEATS.map((seat) => doorsBy(inSeat(seat))).filter(
      (all) => all.length > 0,
    )
    expect(byDoors.length).toBeGreaterThan(0)
    for (const state of byDoors) expect(actIn(state)).toBeNull()
  })

  it("can be given from somewhere at any of their seats", () => {
    for (const seat of SEATS)
      expect(
        around(inSeat(seat)).some((each) => actIn(each)?.kind === "giveRoom"),
        seat.id,
      ).toBe(true)
  })

  it("goes before a door that would be shut from afar", () => {
    const far = SEATS.flatMap((seat) => {
      const state = inSeat(seat)
      const doors = Object.fromEntries(
        Object.keys(state.doors).map((id) => [id, true]),
      )
      return around({ ...state, doors })
    }).filter((each) => {
      const { tap } = interactionsOf(
        ...([innWorld, each, each.players[0], CONFIG] as const),
      )
      return tap?.kind === "door" && tap.isFar === true
    })
    expect(far.length).toBeGreaterThan(0)
    for (const state of far) expect(actIn(state)?.kind).toBe("giveRoom")
  })

  it("is the one of a room that is ready, if there are several", () => {
    const taken = home.guests.find(({ room }) => room !== null)!.room!
    const both = withKey(withKey(home, taken), ready)
    expect(actIn(besideThem(both, "armorer"))).toMatchObject({
      ...{ kind: "giveRoom", room: ready, can: true },
    })
  })
})

it("has nobody live in two rooms, or in one without having been saved", () => {
  const lives = after(livingHere(begun(), { armorer: { thanked: ["ann"] } }), 1)
  expect(stateOf(lives, innWorld)).not.toBeNull()
  const { armorer: _, ...others } = lives.town!.residents
  void _
  expect(stateOf(withTown(lives, { residents: others }), innWorld)).toBeNull()
  const two = after(
    livingHere(begun(), {
      armorer: { thanked: ["ann"] },
      baker: { thanked: ["ann"] },
    }),
    1,
  )
  const same = Object.keys(two.livedIn!).map((room) => [room, "armorer"])
  const keys = Object.fromEntries(
    same.map(([room]) => [room, { kind: "guest", id: "armorer" } as const]),
  )
  const twice: WholeState = {
    ...{ ...two, livedIn: Object.fromEntries(same) },
    keys: { ...two.keys, ...keys },
  }
  expect(stateOf(two, innWorld)).not.toBeNull()
  expect(stateOf(twice, innWorld)).toBeNull()
})
