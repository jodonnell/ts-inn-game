import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { NO_INPUT } from "@/src/shared/sim/input"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { isUnlit } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { middleOf } from "@/src/sim/world"
import { after, until } from "./days"

/* The games that begin next to the wing that is won back by hand. */

const WING = "east-wing"
const wing = innWorld.wings![WING]
const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const holds = { ...NO_INPUT, interactHeld: true }

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  const options = { seed: 5, players }
  const all = (input: typeof press) =>
    Object.fromEntries(players.map((id) => [id, input]))

  it("has the way in half cleared, with enough at hand to go on", () => {
    const begins = WING_TRIALS["town-wing"](innWorld, options)
    expect(stateOf(begins, innWorld)).not.toBeNull()
    expect(begins.projects![WING].work).toBeGreaterThan(0)
    const open = until(
      after(begins, 1, all(press)),
      ({ wings }) => wings?.[WING]?.isOpen === true,
      all(holds),
      config.projects[WING].stages[0].workSteps,
    )
    expect(isUnlit(innWorld, open, wing.hallway)).toBe(true)
    expect(after(open, 1).projects![WING].ready).toBe(true)
    expect(stateOf(open, innWorld)).toBe(open)
  })

  it("has who lives there walk on through a door in the step in which it opens", () => {
    const begins = WING_TRIALS["town-wing"](innWorld, options)
    const [from] = Object.keys(innWorld.guestRooms)
    const [door] = innWorld.rooms[from].doors
    // In that doorway all the time, on their way out to the lobby
    const inDoorway = (state: typeof begins) => ({
      ...state,
      town: {
        ...state.town!,
        residents: {
          armorer: {
            ...{ since: 0, thanked: players },
            ...state.town!.residents.armorer,
            place: middleOf(door),
            through: { from, to: door.to.room, shut: false },
          },
        },
      },
    })
    let now = after(inDoorway(begins), 1, all(press))
    for (let i = 0; i < config.projects[WING].stages[0].workSteps; i += 1)
      if (!now.wings?.[WING]?.isOpen) now = after(inDoorway(now), 1, all(holds))
    expect(now.wings?.[WING]?.isOpen).toBe(true)
    expect(now.town!.residents.armorer!.through).toBeDefined()
  })

  it("has the wing open, with a room ready for anybody, one as it was found, and others to build", () => {
    const begins = WING_TRIALS["town-wing-open"](innWorld, options)
    expect(stateOf(begins, innWorld)).not.toBeNull()
    const inn = worldOf(innWorld, begins)
    expect(isUnlit(inn, begins, wing.hallway)).toBe(false)
    const open = roomsToGiveIn(inn, begins).filter((room) =>
      wing.guestRooms.includes(room),
    )
    expect(open.length).toBeGreaterThan(1)
    expect(open.length).toBeLessThan(wing.guestRooms.length)
    const ready = open.filter((room) => isReadyToGive(inn, begins, room))
    expect(ready.length).toBeGreaterThan(0)
    expect(ready.length).toBeLessThan(open.length)
    expect(begins.town!.residents.armorer).toBeDefined()
    expect(begins.livedIn ?? {}).toEqual({})
    const [next] = wing.guestRooms.filter((room) => !open.includes(room))
    expect(after(begins, 1).projects![next].ready).toBe(true)
  })
})
