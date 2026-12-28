import { grown, WING } from "../sim/grown"
import { worldOf } from "@/src/sim/wings"
import { Box3, Vector3 } from "three"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createEventsView } from "@/src/game/render/events"
import { createFeverView } from "@/src/game/render/fever"
import { besideGenerator, lobbySeats, pieceIn } from "@/src/game/sim/places"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { Fever, Halloway, Hose, Pantry } from "@/src/game/sim/events/state"
import { FILTER } from "@/src/game/sim/events/numbers"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { toSpace } from "@/src/shared/render/space"
import { begun, beside, until, withAt, withTown } from "../sim/days"

/* What is seen of what the day brought, besides people. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createEventsView, createFeverView]] as const),
  )
})
afterAll(() => inn.dispose())

/** The boxes round all that is seen with this in its name. */
const seen = (state: WholeState, name: string) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Box3[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(name)) all.push(new Box3().setFromObject(each))
  })
  return all
}

const at = besideGenerator(innWorld, CONFIG)!
const lobby = innWorld.desk
const withHose = (does: Hose["does"], drops: Hose["drops"]) =>
  withTown(begun(), {
    events: {
      hose: {
        ...{ who: begun().guests[0].id, does, drops },
        ...{ since: 1, took: 0, most: 100 },
      },
    },
  })

it("has a drop wherever somebody lost one, in the rooms that are seen", () => {
  const state = withHose("hides", [at, lobby])
  const [box, ...others] = seen(withAt(state, lobby), "drop")
  expect(others).toEqual([])
  expect(box.min.x * CONFIG.unitsPerTile).toBeLessThan(lobby.x)
  expect(box.max.x * CONFIG.unitsPerTile).toBeGreaterThan(lobby.x)
  expect(seen(withAt(state, at), "drop")).toHaveLength(1)
  expect(seen(withAt(begun(), lobby), "drop")).toEqual([])
})

it("has a hose between the generator and a can, while that runs", () => {
  expect(seen(withAt(withHose("siphons", []), at), "hose")).toHaveLength(1)
  expect(seen(withAt(withHose("back", []), at), "hose")).toEqual([])
})

it("has what is in the pantry where it is, on its legs or curled up, but not by day", () => {
  const place = innWorld.rooms["supply-closet"].markers.entrance
  const withIt = (does: Pantry["does"]) =>
    withAt(
      withTown(begun(), {
        events: {
          pantry: { ...{ does, place, to: place }, since: 1, dashes: 0 },
        },
      }),
      place,
    )
  const [box, ...others] = seen(withIt("about"), "pantry")
  expect(others).toEqual([])
  const middle = box.getCenter(new Vector3())
  const { unitsPerTile } = CONFIG
  expect(Math.abs(middle.x - place.x / unitsPerTile)).toBeLessThan(0.2)
  // It stands on the floor, and is no larger than a loaf of bread is to them.
  expect(Math.abs(box.min.y)).toBeLessThan(0.02)
  const { x, y, z } = box.getSize(new Vector3())
  expect(Math.max(x, y, z)).toBeLessThan(0.9)
  const [ball] = seen(withIt("curls"), "pantry")
  const size = ball.getSize(new Vector3())
  expect(size.y / Math.max(size.x, size.z)).toBeGreaterThan(0.8)
  expect(seen(withIt("hides"), "pantry")).toEqual([])
})

it("has more and more of what comes out of the filter before the scrubber", () => {
  const { area } = pieceIn(innWorld, "scrubber")!
  const withWork = (work: number) =>
    withAt(
      withTown(begun(), { events: { filter: { since: 1, work } } }),
      beside("scrubber"),
    )
  expect(seen(withWork(0), "out of the filter")).toEqual([])
  const [some, all] = [FILTER.takes / 4, FILTER.takes].map(
    (work) => seen(withWork(work), "out of the filter")[0],
  )
  const wide = (box: Box3) => box.max.x - box.min.x
  expect(wide(all)).toBeGreaterThan(wide(some))
  // On the floor before it
  const front = (area.y + area.height) / CONFIG.unitsPerTile
  expect(all.min.y).toBeGreaterThanOrEqual(0)
  expect(all.max.y).toBeLessThan(0.3)
  expect(all.max.z).toBeGreaterThan(front)
  expect(seen(withAt(begun(), beside("scrubber")), "out of")).toEqual([])
})

it("has a hat on the seat of who isn't there, and a glass of water once he has one", () => {
  const chair = lobbySeats(innWorld).find(({ kind }) => kind === "armchair")!
  const friend = begun().guests[0].id
  const withHim = (does: Halloway["does"]) =>
    withAt(
      withTown(begun(), {
        events: { halloway: { friend, seat: chair.id, does, since: 1 } },
      }),
      lobby,
    )
  const [hat] = seen(withHim("asks"), "hat of nobody")
  const middle = hat.getCenter(new Vector3())
  const { x, z } = toSpace(chair.down, 0, CONFIG)
  expect(Math.hypot(middle.x - x, middle.z - z)).toBeLessThan(0.4)
  // On the cushion, and not in it
  expect(hat.min.y).toBeGreaterThan(0.3)
  expect(seen(withHim("asks"), "glass of nobody")).toEqual([])
  const [glass] = seen(withHim("sits"), "glass of nobody")
  expect(glass.intersectsBox(hat)).toBe(false)
  for (const does of ["comes", "goes"] as const)
    expect(seen(withHim(does), "hat of nobody")).toEqual([])
})

it("has a guest's machine on the floor of their room, for as long as it runs", () => {
  const { id: who, room } = begun().guests.find((each) => each.room !== null)!
  const at = innWorld.guestRooms[room!].interiorEntrance
  const runs = withAt(
    withTown(begun(), { events: { ownAir: { who, at, since: 1 } } }),
    at,
  )
  const [machine, ...others] = seen(runs, "air of their own")
  expect(others).toEqual([])
  expect(Math.abs(machine.min.y)).toBeLessThan(0.02)
  const middle = machine.getCenter(new Vector3())
  const { x, z } = toSpace(at, 0, CONFIG)
  expect(Math.hypot(middle.x - x, middle.z - z)).toBeLessThan(0.3)
  expect(seen(withAt(begun(), at), "air of their own")).toEqual([])
  expect(seen(withAt(runs, lobby), "air of their own")).toEqual([])
})

describe("who is ill", () => {
  const lies = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "fever" }),
    ({ town }) => town?.events?.fever?.does === "lies",
  )
  const { fever } = lies.town!.events!
  const guest = lies.guests.find(({ id }) => id === fever!.who)!
  const inRoom = withAt(lies, guest.place)
  const withFever = (more: Partial<Fever>) =>
    withTown(inRoom, { events: { fever: { ...fever!, ...more } } })

  it("has a cloth on their head as they lie, and a lamp beside them, until they are better", () => {
    const [cloth, ...others] = seen(inRoom, "wet cloth")
    expect(others).toEqual([])
    const { x, z } = toSpace(guest.place, 0, CONFIG)
    const middle = cloth.getCenter(new Vector3())
    expect(Math.abs(middle.x - x)).toBeLessThan(0.1)
    // Up from the middle of the bed, over the pillow
    expect(middle.z).toBeLessThan(z)
    expect(seen(inRoom, "lamp of who is ill")).toHaveLength(1)
    const better = {
      ...inRoom,
      guests: inRoom.guests.map(({ ill: _, ...each }) => (void _, each)),
    }
    expect(seen(better, "wet cloth")).toEqual([])
    expect(seen(better, "lamp of who is ill")).toEqual([])
  })

  it("is fetched by a car whose headlights fall into the lobby, and on nobody before", () => {
    const [light] = seen(
      withAt(withFever({ does: "leaves" }), lobby),
      "headlights",
    )
    const { frontDoor } = innWorld.rooms.lobby
    const middle = (frontDoor!.x + frontDoor!.width / 2) / CONFIG.unitsPerTile
    expect(light.min.x).toBeLessThan(middle)
    expect(light.max.x).toBeGreaterThan(middle)
    expect(seen(withAt(inRoom, lobby), "headlights")).toEqual([])
  })
})

it("shows who is ill in a wing", () => {
  const evening = grown(20 * 60)
  const world = worldOf(innWorld, evening)
  const room = WING.guestRooms.find((each) => !evening.livedIn![each])!
  const { guestDestination: place } = world.guestRooms[room]
  const [first] = evening.guests
  const ill = { ...first, room, place, ill: true as const }
  inn.growTo(world)
  const fever = { who: ill.id, does: "lies", since: evening.step } as Fever
  const lies = withTown(withAt({ ...evening, guests: [ill] }, place), {
    events: { fever },
  })
  expect(seen(lies, "lamp of who is ill")).toHaveLength(1)
  inn.growTo(innWorld)
})
