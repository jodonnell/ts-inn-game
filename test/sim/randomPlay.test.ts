import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import type { Direction, PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { keyCarriedBy } from "@/src/sim/keys"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { walk } from "@/src/sim/walking"
import {
  roomAt,
  type GuestRoom,
  type InnDoor,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { deepFreeze, frozenTick } from "./frozen"
import { lyingOnly } from "./lying"
import { innBefore } from "./oldHallway"
import { NOBODY_COMES, PILE_UP_OVER } from "./saturday"
import { heardAt } from "@/src/sim/hearing"
import { doorIdOf } from "@/src/sim/buildWorld"
import { asking, pick, type Line, saidOut, atDesk } from "./talkingWithGus"

describe("guests and keys in random play", () => {
  const ids = ["ann", "bob", "cid", "dee"]
  const { "room-3": one, "room-1": two } = innBefore.guestRooms
  const { "room-3": ready, "room-1": messy } = innBefore.rooms
  /** The two more rooms are as far below rooms 3 and 1, clear of the inn. */
  const below = 40 * CONFIG.unitsPerTile
  const lower = <T extends Place>(thing: T): T => ({
    ...thing,
    y: thing.y + below,
  })
  /** A copy of a room, lower down, with its fixtures renamed. */
  const copied = (room: RoomMap, end: string): RoomMap => ({
    ...lower(room),
    walls: room.walls.map(lower),
    furniture: room.furniture.map(lower),
    floors: room.floors.map(lower),
    windows: room.windows.map(lower),
    lamps: room.lamps.map(lower),
    scenery: {
      rugs: room.scenery.rugs.map(lower),
      standing: room.scenery.standing.map(lower),
      hanging: room.scenery.hanging.map(lower),
      onTop: room.scenery.onTop.map(lower),
    },
    markers: Object.fromEntries(
      Object.entries(room.markers).map(([name, at]) => [name, lower(at)]),
    ),
    doors: room.doors.map((door) => ({
      ...lower(door),
      id: `hallway/room${end}`,
    })),
    ...(room.frontDoor && { frontDoor: lower(room.frontDoor) }),
    fixtures: room.fixtures.map((each) => ({
      ...lower(each),
      id: `${each.id}${end}`,
    })),
    litter: room.litter.map(lower),
  })
  const { hallway } = innBefore.rooms
  /**
   * A room like room 1, and a hook so far along the hallway's rack. It is the
   * copy of this one, so its spots are as far from its corner as room 1's.
   */
  const hook = (of: RoomMap, x: number, label: string): GuestRoom => {
    const moved = (place: Place) =>
      lower({ ...place, x: place.x - messy.x + of.x })
    return {
      ...two,
      interiorEntrance: moved(two.interiorEntrance),
      guestDestination: moved(two.guestDestination),
      atDesk: moved(two.atDesk!),
      keySlot: { ...two.keySlot, x: hallway.x + x, label },
    }
  }
  /** A door that guests take, and that is too far from the floor for players. */
  const guestsDoorTo = (room: string): InnDoor => ({
    ...hallway.doors[0],
    ...{ y: hallway.y, to: { room, marker: "entrance" } },
    id: doorIdOf("hallway", { to: { room, marker: "entrance" } }),
  })
  /**
   * That inn with two more rooms, one made up, so a complaint can be settled. No door
   * leads to the manager's room, where wanderers would only lose time.
   */
  const bigInn: World = {
    ...innBefore,
    rooms: {
      ...innBefore.rooms,
      hallway: {
        ...hallway,
        doors: [
          ...hallway.doors.map((door) =>
            door.to.room === "manager-room"
              ? { ...door, to: hallway.doors[0].to, id: hallway.doors[0].id }
              : door,
          ),
          guestsDoorTo("room-5"),
          guestsDoorTo("room-2"),
        ],
      },
      "room-5": copied(messy, "-3"),
      // Its door is where room 1's is.
      "room-2": copied(
        {
          ...ready,
          doors: messy.doors.map((door) => ({
            ...door,
            x: door.x - messy.x + ready.x,
          })),
        },
        "-4",
      ),
    },
    guestRooms: {
      "room-3": one,
      "room-1": two,
      "room-5": hook(messy, 50400, "3"),
      "room-2": hook(ready, 46400, "4"),
    },
  }
  const roomPrices = { "room-3": 50, "room-1": 90, "room-5": 20, "room-2": 70 }
  const config = { ...CONFIG, roomPrices }
  const spots = [
    atDesk,
    { ...atDesk, x: hallway.x + 48000 },
    { ...atDesk, y: hallway.y + 30000 },
  ]

  it.each([1, 2, 3, 11, 13])("are never lost or doubled, seed %i", (seed) => {
    let random = seedRandom(seed)
    const draw = (max: number) => {
      const next = randomBelow(random, max)
      random = next.random
      return next.value
    }
    let arrivals = 0
    const arrive = (spot: number): Guest => {
      arrivals += 1
      const id = `guest-${arrivals}`
      const wet = arrivals % 2 === 1
      const rained = wet && { wet, mudLeft: CONFIG.mudPatches }
      return { ...asking, id, place: spots[spot], ...rained }
    }
    const isAt = (spot: number) => (guest: Guest) =>
      guest.place.x === spots[spot].x && guest.place.y === spots[spot].y

    let state: GameState = {
      ...{ ...createGame(bigInn, { seed, players: ids }), ...NOBODY_COMES },
      ...PILE_UP_OVER,
      guests: spots.map((_, spot) => arrive(spot)),
    }
    state = {
      ...state,
      players: ids.map((id) => ({
        id,
        place: { ...atDesk, y: hallway.y + 28000 },
      })),
    }
    const ways = new Map<string, Pick<PlayerInput, "moveX" | "moveY">>()
    const choices = [
      ...[null, null, "offerRoom5", "offerRoom", "offerMaster"],
      ...["letThemChoose", "noRoomTonight", "toString"],
      ...["getItReady", "roomIsReady", "roomIsReady", "offerOther"],
    ]
    const seen = {
      asked: 0,
      given: 0,
      moved: 0,
      complained: 0,
      sentBack: 0,
      turnedAway: 0,
      contested: 0,
      ended: 0,
    }
    const mudIds = new Set<string>()

    for (let step = 0; step < 8000; step += 1) {
      // Guests arrive, and leave after a stay, but never while someone is
      // talking to them. The game has no rules for either yet.
      const guest = state.guests[draw(state.guests.length || 1)]
      const isFree =
        guest?.plan === "stay" &&
        !state.players.some(({ talk }) => talk?.guest === guest.id)
      if (isFree && guest.room !== null && draw(50) === 0) {
        state = {
          ...state,
          guests: state.guests.filter((each) => each !== guest),
          keys: { ...state.keys, [guest.room]: "rack" },
        }
      }
      // Now and then every room is made up, or none of those that weren't.
      if (draw(100) === 0) {
        const isReady = draw(4) === 0
        const { fixtures, litter } = createGame(bigInn, {
          seed,
          players: ids,
        })
        const made = Object.keys(fixtures).map((id) => [
          id,
          { done: isReady || fixtures[id].done, work: 0 },
        ])
        state = {
          ...state,
          fixtures: Object.fromEntries(made),
          litter: lyingOnly(litter, () => !isReady),
        }
      }
      const empty = spots.findIndex((_, spot) => !state.guests.some(isAt(spot)))
      if (empty >= 0) {
        state = { ...state, guests: [...state.guests, arrive(empty)] }
      }

      const inputs = Object.fromEntries(
        ids.map((id): [string, PlayerInput] => {
          if (step === 0 || draw(8) === 0) {
            // Wanders, but always back towards the guests or a room's door:
            // in the hallway, up to the rack without a key or down to the
            // guests with one.
            const { place } = state.players.find((each) => each.id === id)!
            // In a room, its door is where room 3's is from its corner, in
            // its front wall.
            const name = roomAt(bigInn, place)
            const { x } = bigInn.rooms[name]
            const goal =
              name === "hallway"
                ? atDesk
                : { x: x + one.interiorEntrance.x - ready.x }
            const back = Math.sign(goal.x - place.x) as Direction
            const way = () => ([-1, 0, 1] as const)[draw(3)]
            const toKeys = keyCarriedBy(state.keys, id) === undefined ? -1 : 1
            const forth = name === "hallway" ? toKeys : 1
            ways.set(id, {
              moveX: draw(2) ? back : way(),
              moveY: draw(2) ? forth : way(),
            })
          }
          const interactPressed = draw(4) === 0
          const interactHeld = draw(2) === 0
          const choice = choices[draw(choices.length)]
          const buttons = { interactPressed, interactHeld, choice }
          return [id, { ...ways.get(id)!, ...buttons }]
        }),
      )
      // Comparing the whole state as JSON is slow, so only some steps do it.
      const isCompared = step % 20 === 0
      const next = isCompared
        ? frozenTick(bigInn, state, inputs, config)
        : tick(bigInn, deepFreeze(state), inputs, config)

      // Every key is in one place: on the rack, with one player who carries no
      // other, or with the guest whose room it is.
      expect(Object.keys(next.keys)).toEqual(Object.keys(bigInn.guestRooms))
      const holders = Object.entries(next.keys).flatMap(([room, holder]) =>
        holder === "rack" ? [] : [{ room, ...holder }],
      )
      const people = holders.map(({ kind, id }) => `${kind} ${id}`)
      expect(new Set(people).size).toBe(people.length)
      expect(
        holders
          .filter(({ kind }) => kind === "guest")
          .map(({ id, room }) => `${id} ${room}`)
          .toSorted(),
      ).toEqual(
        next.guests
          .flatMap(({ id, room }) => (room === null ? [] : [`${id} ${room}`]))
          .toSorted(),
      )

      for (const before of state.guests) {
        const after = next.guests.find(({ id }) => id === before.id)
        if (!after) {
          expect(before.plan).toBe("wait")
          seen.turnedAway += 1
          continue
        }
        if (after === before) continue
        // Once asked, always asked.
        if (before.asked) expect(after.asked).toBe(true)
        else if (after.asked) seen.asked += 1
        expect(after.plan === "wait").toBe(after.room === null)
        // What was wrong is kept, until something is again.
        if (after.wrong !== before.wrong) {
          expect([before.plan, after.plan]).toEqual(["inspect", "return"])
          seen.complained += 1
        }
        const isOff = before.plan === "complain" && after.plan !== "complain"
        if (isOff && after.room === before.room) {
          expect(after.plan).toBe("walk")
          seen.sentBack += 1
        }
        if (after.room === before.room || after.room === null) continue
        if (before.room === null) {
          seen.given += 1
        } else {
          expect(before.plan).toBe("complain")
          expect(next.keys[before.room]).toBe("rack")
          seen.moved += 1
        }
      }
      // They pay as they check out, and nobody does so soon.
      expect(next.payments).toEqual([])

      // Nobody who is talked to walks, and no two guests share a spot at the
      // desk for good.
      const before = new Map(state.guests.map((each) => [each.id, each]))
      const walkedOff = next.guests.filter(
        ({ id, place }) =>
          place !== before.get(id)?.place &&
          next.players.some(({ talk }) => talk?.guest === id),
      )
      expect(walkedOff).toEqual([])
      const standing = next.guests.flatMap(({ plan, place: { x, y } }) =>
        plan === "wait" || plan === "complain" ? [`${x},${y}`] : [],
      )
      expect(new Set(standing).size).toBe(standing.length)

      // All mud and fixtures have their own ids, even when some is gone.
      const oldMud = state.mud.map(({ id }) => id)
      for (const { id } of next.mud.filter(({ id }) => !oldMud.includes(id))) {
        expect(mudIds).not.toContain(id)
        expect(next.fixtures).not.toHaveProperty(id)
        mudIds.add(id)
      }

      // Each guest talks to one player, who walks as anyone does, and stops
      // talking out of earshot.
      const talkedTo = next.players.flatMap(({ talk }) => talk?.guest ?? [])
      expect(new Set(talkedTo).size).toBe(talkedTo.length)
      const present = next.guests.map(({ id }) => id)
      expect(talkedTo.filter((id) => !present.includes(id))).toEqual([])
      const wanted = state.players.flatMap((before, index) => {
        const after = next.players[index]
        const walked = walk(
          bigInn,
          state.doors,
          before,
          inputs[before.id],
          CONFIG,
        )
        if (before.talk) {
          const { guest } = before.talk
          const mouth = state.guests.find(({ id }) => id === guest)!.place
          const heard = heardAt(bigInn, state.doors, after.place, mouth, config)
          expect(after.place).toEqual(walked.place)
          if (after.talk) expect(heard).toBeGreaterThan(0)
          else seen.ended += 1
          return []
        }
        const can = interactionsOf(bigInn, state, walked, CONFIG)
        return inputs[before.id].interactPressed && can.tap?.kind === "talk"
          ? [can.tap.guest]
          : []
      })
      if (new Set(wanted).size < wanted.length) seen.contested += 1
      // Going on from a copy sent as JSON gives the same.
      if (isCompared) {
        const copy = JSON.parse(JSON.stringify(state)) as GameState
        expect(frozenTick(bigInn, copy, inputs, config)).toStrictEqual(next)
      }
      state = next
    }
    for (const [what, count] of Object.entries(seen)) {
      expect(count, what).toBeGreaterThan(0)
    }
    expect(mudIds.size).toBeGreaterThan(0)

    // Whatever line they are on, a choice and the time to say the longest
    // line get everyone out, once all have let go of E, which may start a talk.
    // A guest who still has something to say may start again with someone
    // near, but only so often as there are guests.
    const longest = Math.max(
      ...Object.keys(DIALOGUE).map((line) => saidOut(line as Line, 0)),
    )
    let ended = frozenTick(bigInn, state, {})
    for (let round = 0; round <= state.guests.length; round += 1) {
      const answers = ids.flatMap((id) => {
        const choice = toldTo(bigInn, ended, id)?.choices[0]
        return choice ? [[id, pick(choice)] as const] : []
      })
      ended = frozenTick(bigInn, ended, Object.fromEntries(answers))
      for (let i = 0; i < longest; i += 1)
        ended = tick(bigInn, ended, {}, config)
      if (ended.players.every(({ talk }) => !talk)) break
    }
    expect(ended.players.filter(({ talk }) => talk)).toEqual([])

    // Left alone, every guest gets to where they were going.
    let settled = ended
    for (let i = 0; i < 600; i += 1) settled = tick(bigInn, settled, {})
    for (const { plan, room, place, doing } of settled.guests) {
      expect(["wait", "stay", "complain"]).toContain(plan)
      if (plan === "stay" && room !== null) {
        // They went to bed, and may be up again.
        expect(doing).toBeDefined()
        expect(roomAt(bigInn, place)).toBe(room)
      } else if (plan === "complain") {
        expect(roomAt(bigInn, place)).toBe("hallway")
        expect(place.y).toBe(atDesk.y)
      }
    }
  })
})
