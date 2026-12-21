import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { SAVE_VERSION, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { playTogether } from "./stories"

/** A scene that one of two has asked to skip. */
const askedToSkip = () => {
  const players = ["ann", "bob"]
  const scene = createGame(innWorld, { seed: 1, players, scene: true })
  return tick(innWorld, scene, { ann: { ...NO_INPUT, interactPressed: true } })
}

/** Every field in some data, and what it holds: `players[].id: string`. */
const fieldsIn = (data: unknown, path = ""): string[] => {
  if (Array.isArray(data))
    return data.flatMap((each) => fieldsIn(each, `${path}[]`))
  if (typeof data !== "object" || data === null)
    return [`${path}: ${data === null ? "null" : typeof data}`]
  return Object.entries(data).flatMap(([key, value]) =>
    fieldsIn(value, path ? `${path}.${key}` : key),
  )
}

/** Every field in the states as a save writes them. */
const shapeOf = (states: readonly GameState[]) =>
  [
    ...new Set(
      states.flatMap((state) => {
        const { state: saved } = JSON.parse(writeSave(state)) as {
          state: unknown
        }
        return fieldsIn(saved)
      }),
    ),
  ].sort()

const hashOf = (data: unknown) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 12)

/** The words for what guests do, as far as the story has them. */
const plansIn = (states: readonly GameState[]) => [
  ...new Set(states.flatMap(({ guests }) => guests.map(({ plan }) => plan))),
]

/** The numbers that a saved one is counted in or held against. */
const numbers = () => {
  const { unitsPerTile, stepsPerSecond, tapSteps, inspectSteps } = CONFIG
  const { playerHalfSize, mudEvery, mudWorkSteps, mudPatch } = CONFIG
  const { longWaitSteps, reportSteps, closeSteps, answerSteps } = CONFIG
  const { replySteps } = CONFIG
  return {
    ...{ unitsPerTile, stepsPerSecond, tapSteps, inspectSteps, longWaitSteps },
    ...{ playerHalfSize, mudEvery, mudWorkSteps, mudPatch },
    ...{ reportSteps, closeSteps, answerSteps, replySteps },
  }
}

/**
 * The place of each room in the inn and its size, and a hash of all that people
 * can't walk through.
 */
const rooms = () =>
  Object.fromEntries(
    Object.entries(innWorld.rooms).map(([name, room]) => {
      const { x, y, width, height, walls, furniture, fixtures } = room
      const solid = hashOf([walls, furniture, fixtures])
      return [name, `${width} x ${height} at ${x}, ${y}, ${solid}`]
    }),
  )

/** Of version 12, as a save writes it */
const SHAPE = [
  "bins.room-1: number",
  "bins.room-2: number",
  "doors.hallway/lobby: boolean",
  "doors.hallway/room-1: boolean",
  "doors.hallway/room-2: boolean",
  "doors.hallway/supply-closet: boolean",
  "doors.lobby/manager-room: boolean",
  "doors.lobby/street: boolean",
  "doors.room-1/room-1-bathroom: boolean",
  "doors.room-2/room-2-bathroom: boolean",
  "fixtures.bed-1.done: boolean",
  "fixtures.bed-1.work: number",
  "fixtures.bed-2.done: boolean",
  "fixtures.bed-2.work: number",
  "guests[].answer: string",
  "guests[].asked: boolean",
  "guests[].id: string",
  "guests[].looked: number",
  "guests[].moved: boolean",
  "guests[].place.room: string",
  "guests[].place.x: number",
  "guests[].place.y: number",
  "guests[].plan: string",
  "guests[].room: null",
  "guests[].room: string",
  "guests[].sinceMud: number",
  "guests[].through.from: string",
  "guests[].through.shut: boolean",
  "guests[].through.to: string",
  "guests[].waited: null",
  "guests[].waited: number",
  "guests[].wet: boolean",
  "guests[].wrong: null",
  "guests[].wrong: string",
  "keys.room-1.id: string",
  "keys.room-1.kind: string",
  "keys.room-1: string",
  "keys.room-2.id: string",
  "keys.room-2.kind: string",
  "keys.room-2: string",
  "litter.bottle-1.kind: string",
  "litter.bottle-1.room: string",
  "litter.bottle-1.x: number",
  "litter.bottle-1.y: number",
  "litter.pillow-1.by: string",
  "litter.pillow-1.kind: string",
  "litter.pillow-1.room: string",
  "litter.pillow-1.x: number",
  "litter.pillow-1.y: number",
  "litter.towels-1.kind: string",
  "litter.towels-1.room: string",
  "litter.towels-1.x: number",
  "litter.towels-1.y: number",
  "litter.tray-1.kind: string",
  "litter.tray-1.room: string",
  "litter.tray-1.x: number",
  "litter.tray-1.y: number",
  "mud[].height: number",
  "mud[].id: string",
  "mud[].room: string",
  "mud[].width: number",
  "mud[].work: number",
  "mud[].x: number",
  "mud[].y: number",
  "payments[].amount: number",
  "payments[].guest: string",
  "payments[].room: string",
  "playFrom: null",
  "playFrom: number",
  "players[].away: boolean",
  "players[].id: string",
  "players[].place.room: string",
  "players[].place.x: number",
  "players[].place.y: number",
  "players[].reads: number",
  "players[].said.choice: string",
  "players[].said.since: number",
  "players[].skips: boolean",
  "players[].talk.guest: string",
  "players[].talk.line: string",
  "players[].talk.since: number",
  "players[].workIn: number",
  "random: number",
  "report.earned: number",
  "report.stay.reasons[]: string",
  "report.stay.stars: number",
  "report.undone[]: string",
  "report: number",
  "step: number",
]

it("has a new version whenever older saves may not fit any more", () => {
  const states = [askedToSkip(), ...playTogether().history]
  const { guestRooms, desk, counter } = innWorld
  expect(
    {
      version: SAVE_VERSION,
      shape: shapeOf(states),
      plans: plansIn(states).sort(),
      lines: Object.keys(DIALOGUE).sort(),
      numbers: numbers(),
      rooms: rooms(),
      ...{ guestRooms: Object.keys(guestRooms), desk, counter },
    },
    "Would an older save be refused now, or does a save say something in " +
      "another way? Or would somebody in it be stuck in a wall or furniture, or " +
      "wait at the wrong place? If so, raise SAVE_VERSION in src/save/format.ts: " +
      "older saves are refused, not upgraded. A room that has only moved needs " +
      "nothing, as saves keep places by room. And does anything new say " +
      "which player it is about, or list one thing for each in their order? " +
      "Then swap it in src/save/swap.ts. Then put what is new here",
  ).toEqual({
    version: 13,
    shape: SHAPE,
    counter: {
      behind: { height: 6400, width: 22400, x: 112000, y: 44800 },
      front: { height: 3200, width: 41600, x: 112000, y: 54400 },
      room: "lobby",
    },
    desk: { x: 124800, y: 56320 },
    guestRooms: ["room-1", "room-2"],
    lines: [
      "asksIfReady",
      "assigned",
      "choosesMaster",
      "complaint",
      "complaintAgain",
      "isBetter",
      "needsRoom",
      "needsRoomAgain",
      "reassigned",
      "settledIn",
      "turnedAway",
      "waitsForKey",
      "willLookAgain",
      "willWait",
      "willWaitLonger",
      "willWaitUntilReady",
    ],
    numbers: {
      answerSteps: 50,
      closeSteps: 14,
      inspectSteps: 72,
      longWaitSteps: 1800,
      mudEvery: 4000,
      mudPatch: { height: 1200, width: 2400, x: -1200, y: -800 },
      mudWorkSteps: 40,
      playerHalfSize: 1600,
      replySteps: 30,
      reportSteps: 30,
      stepsPerSecond: 20,
      tapSteps: 5,
      unitsPerTile: 3200,
    },
    plans: ["complain", "inspect", "return", "stay", "wait", "walk"],
    rooms: {
      hallway: "112000 x 35200 at 0, 32000, 29be48009047",
      lobby: "51200 x 48000 at 108800, 28800, 7a0d822bd9aa",
      "manager-room": "32000 x 32000 at 108800, 9600, bd0dc6181037",
      "room-1": "57600 x 51200 at 0, 0, 0049855ecc46",
      "room-1-bathroom": "19200 x 41600 at 0, 0, 5c8b85687d58",
      "room-2": "57600 x 51200 at 54400, 0, d7563b502c34",
      "room-2-bathroom": "19200 x 41600 at 54400, 0, e5e6c99043fc",
      street: "41600 x 16000 at 137600, 25600, f9406db37ea6",
      "supply-closet": "38400 x 16000 at 70400, 64000, 4ab904a55b0b",
    },
  })
})
