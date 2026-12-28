// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { Picture } from "@/src/render/gameView"
import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { EVENT_LINES, NOTES } from "@/src/game/sim/events/lines"
import { FILTER, NOTE_LASTS } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { NoMask } from "@/src/game/sim/events/state"
import { withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { TownHud } from "@/src/game/ui/TownHud"
import { eventsHudOf } from "@/src/game/ui/eventsHud"
import { EVENT_WORDS } from "@/src/game/ui/eventWords"
import { createPictures } from "@/src/ui/pictures"
import { after, beside, pressing, until, withAt, withTown } from "../sim/days"

/* What is over the inn of what the day brought. */

const text = EVENT_WORDS.en
const press = { ann: pressing }
const view = {
  ...{ width: 1000, height: 800, pixelsPerTile: 50 },
  centre: { x: 0, y: 0 },
}
const pictureOf = (state: WholeState) => {
  const current = withHousemates(innWorld, state)
  const frame = { previous: current, current, alpha: 0 }
  return { frame, view } as unknown as Picture
}
const mount = (state: WholeState) => {
  const pictures = createPictures()
  pictures.show(pictureOf(state))
  render(
    <TownHud
      {...{ locale: "en", world: innWorld, playerId: "ann", pictures }}
    />,
  )
  return (next: WholeState) => act(() => pictures.show(pictureOf(next)))
}

const knocks = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "no-mask" }),
  ({ town }) => town?.events?.noMask !== undefined,
)
const atDoor = withAt(knocks, insideFrontDoor(innWorld)!)
const withThem = (more: Partial<NoMask>) =>
  withTown(knocks, {
    events: { noMask: { ...knocks.town!.events!.noMask!, ...more } },
  })

it("tells of the knocking, for a while", () => {
  const show = mount(knocks)
  expect(screen.getByText(text.notes.noMaskKnocks(null))).toBeDefined()
  show(after(knocks, NOTE_LASTS + 1))
  expect(screen.queryByText(text.notes.noMaskKnocks(null))).toBeNull()
})

it("shows what they say part by part, and at the end what E and going away do", () => {
  const show = mount(atDoor)
  expect(screen.getByText(text.does.talk)).toBeDefined()
  let state = after(atDoor, 1, press)
  text.lines.noMaskAsks.forEach((part, i) => {
    show(state)
    expect(screen.getByText(part)).toBeDefined()
    const offers = screen.queryByText(text.offers.noMaskAsks!.yes)
    expect(offers !== null).toBe(i === text.lines.noMaskAsks.length - 1)
    state = after(state, 1, press)
  })
  expect(state.town!.events!.noMask!.does).toBe("isOdd")
})

describe("what they say while they are odd", () => {
  const saysOf = (state: WholeState) =>
    eventsHudOf(innWorld, state, "ann")!.sayings

  it("is nothing before a wall", () => {
    expect(saysOf(withThem({ does: "isOdd", odd: "wall" }))).toEqual([])
  })

  it("is one number after the other", () => {
    const now = withThem({ does: "isOdd", odd: "counts", isThere: true })
    const [first] = saysOf(now)
    const [later] = saysOf({ ...now, step: now.step + 100 })
    if (first.says !== "counts" || later.says !== "counts") throw new Error()
    expect(later.number).toBeGreaterThan(first.number)
  })
})

it("has all words in both languages, with as many parts as each line has", () => {
  for (const words of Object.values(EVENT_WORDS)) {
    for (const [line, { pages, ...more }] of Object.entries(EVENT_LINES)) {
      const id = line as keyof typeof EVENT_LINES
      expect(words.lines[id]).toHaveLength(pages)
      expect(words.offers[id] !== undefined).toBe("offers" in more)
    }
    expect(Object.keys(words.notes)).toEqual(Object.keys(NOTES))
  }
})

it("says on the slip that somebody isn't back, once it is told, and about where they went", () => {
  const out = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "went-out" }),
    ({ town }) => town?.events?.wentOut?.does === "isOut",
  )
  const { who } = out.town!.events!.wentOut!
  const { room } = out.guests.find(({ id }) => id === who)!
  const number = innWorld.guestRooms[room!].keySlot.label
  const show = mount(out)
  const isTold = () =>
    screen.queryByText((each) =>
      each.startsWith(text.missing(number, null).slice(0, -1)),
    )
  expect(isTold()).toBeNull()
  const told = until(out, ({ town }) => town!.events!.wentOut!.isTold === true)
  show(told)
  expect(isTold()).not.toBeNull()
  expect(screen.getByText(text.notes.wentOutMissing(number))).toBeDefined()
})

it("says that one can pick it up, once what is in the pantry has curled up", () => {
  const came = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "pantry" }),
    ({ town }) => town?.events?.pantry !== undefined,
  )
  const pantry = came.town!.events!.pantry!
  const at = withAt(came, pantry.place)
  const show = mount(at)
  expect(screen.queryByText(text.does.pickUp)).toBeNull()
  show(withTown(at, { events: { pantry: { ...pantry, does: "curls" } } }))
  expect(screen.getByText(text.does.pickUp)).toBeDefined()
})

it("has who is sent away say something as they go, but not if both go by themselves", () => {
  const come = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "two-groups" }),
    ({ town }) => town?.events?.twoGroups?.does === "ask",
  )
  const both = come.town!.events!.twoGroups!
  const goes = (many: number) =>
    withTown(come, {
      events: {
        twoGroups: {
          ...{ does: "goes", since: come.step },
          ones: both.ones.slice(0, many),
        },
      },
    })
  const isSaid = () =>
    screen.queryByText((each) => text.sentAway.includes(each))
  const show = mount(goes(2))
  expect(isSaid()).toBeNull()
  show(goes(1))
  expect(isSaid()).not.toBeNull()
})

it("says of a full filter that the scrubber coughs, stands still, and how far one is", () => {
  const coughs = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "filter" }),
    ({ town }) => town?.events?.filter !== undefined,
  )
  const show = mount(coughs)
  expect(screen.getByText(text.filter.coughs)).toBeDefined()
  expect(screen.queryByText(text.does.clean(0))).toBeNull()
  const at = withAt(after(coughs, FILTER.grace), beside("scrubber"))
  show(at)
  expect(screen.getByText(text.filter.stands)).toBeDefined()
  expect(screen.getByText(text.does.clean(0))).toBeDefined()
  const { filter } = at.town!.events!
  const withWork = (work: number, doneAt?: number) =>
    withTown(at, {
      events: { filter: { ...filter!, work, ...(doneAt && { doneAt }) } },
    })
  show(withWork(FILTER.takes / 2))
  expect(screen.getByText(text.does.clean(50))).toBeDefined()
  show(withWork(FILTER.takes, at.step))
  expect(screen.queryByText(text.filter.stands)).toBeNull()
})
