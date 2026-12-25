import { expect, it } from "vitest"
import { doorCardOf } from "@/src/render/doorCards"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { askTapOf } from "@/src/sim/confronting"
import { doorOf } from "@/src/sim/doors"
import { innWorld as world } from "@/src/sim/rooms"
import { OWNER, ownerAt } from "@/src/sim/shoe"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import { frontDoorOf } from "@/src/sim/visitor"
import { whereItGoes } from "@/src/sim/whereTo"
import {
  beforeShoe,
  beside,
  BY_WARDROBE,
  placed,
  playUntil,
  ROOM,
  SHOE,
  step,
  toldOf,
} from "./shoeDay"
import { playerOf, PRESS } from "./states"

const wanted = toldOf(beforeShoe({ ann: BY_WARDROBE }))
const waiting = playUntil(wanted, ({ shoe }) => shoe?.says !== undefined)
const at = ownerAt(world, waiting, CONFIG)!
const withShoe = (state: GameState): GameState => ({
  ...state,
  litter: { ...state.litter, [SHOE]: { kind: "carried", by: "ann" } },
})
const goesTo = (state: GameState) =>
  whereItGoes(world, asSeen(world, state, CONFIG), playerOf(state), CONFIG)

it("has whose shoe it is seen as one of the guests while they are there", () => {
  expect(asSeen(world, wanted, CONFIG)).toBe(wanted)
  const seen = asSeen(world, waiting, CONFIG)
  expect(asSeen(world, waiting, CONFIG)).toBe(seen)
  const { guests } = seen
  expect(guests.slice(0, -1)).toEqual(waiting.guests)
  expect(guests.at(-1)).toMatchObject({
    ...{ id: OWNER, place: at, look: waiting.shoe!.look },
    says: { line: "cameForShoe" },
  })
})

it("has them answer once a player has said something to them, and not over it", () => {
  const by = placed(waiting, beside(at))
  const sayIn = (state: GameState) =>
    asSeen(world, state, CONFIG).guests.at(-1)!.says?.line
  for (const [state, line] of [
    [by, "waitsForShoe"],
    [withShoe(by), "getsShoe"],
  ] as const) {
    const said = step(state, { ann: PRESS })
    expect(stateOf(said, world)).toBe(said)
    expect(sayIn(said)).toBeUndefined()
    const { step: from } = said
    const answered = playUntil(said, (now) => sayIn(now) !== undefined)
    expect(sayIn(answered)).toBe(line)
    expect(answered.step - from).toBe(CONFIG.replySteps)
  }
})

it("has nobody ask whose shoe it is about what is missing, as they are no guest", () => {
  const thief = { took: { towel: 1, sheets: 0, mug: 0 }, nextAt: 0 }
  const by = placed(waiting, beside(at))
  const seen = asSeen(
    ...([world, { ...by, shoe: { ...by.shoe!, asked: true } }] as const),
    CONFIG,
  )
  const guests = seen.guests.map((guest) =>
    guest.id === OWNER ? guest : { ...guest, thief },
  )
  const tap = askTapOf(world, { ...seen, guests }, playerOf(seen), CONFIG)
  expect(tap).toBeNull()
})

it("has a card with a shoe on the door of the room that it is in", () => {
  expect(doorCardOf(world, beforeShoe(), ROOM)).toBe("do not disturb")
  expect(doorCardOf(world, wanted, ROOM)).toBe("shoe is wanted")
  expect(doorCardOf(world, withShoe(wanted), ROOM)).toBe("do not disturb")
  const over = { ...wanted, shoe: { ...wanted.shoe!, left: wanted.step } }
  expect(doorCardOf(world, over, ROOM)).toBe("do not disturb")
})

it("shows who has it in hand the way to whose it is", () => {
  expect(goesTo(withShoe(wanted))).toEqual({
    ...{ goals: [], door: doorOf(world, ROOM)!.id },
  })
  const inLobby = placed(waiting, world.rooms.lobby.markers["front-door"])
  expect(goesTo(withShoe(inLobby)).door).toBe(frontDoorOf(world)!.id)
  expect(goesTo(withShoe(placed(waiting, beside(at))))).toEqual({
    ...{ goals: [{ kind: "guest", id: OWNER }], door: null },
  })
})
