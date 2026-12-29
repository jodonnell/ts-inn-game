import { TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { DINER_AT } from "@/src/outside/town/sim/map/roadsideTown"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { MEETING, REACH } from "./numbers"
import type { Person, PersonId, Refuge, With } from "./state"

/* Where they are in the diner, on the plan of its town, and how they come to the door and go back. */

/** From the corner of the diner's part on, in tiles. */
const here = (x: number, y: number): Point => ({
  x: Math.round((DINER_AT.x + x) * TILE),
  y: Math.round((DINER_AT.y + y) * TILE),
})
const [EAST, SOUTH, NORTH] = [0, TURN / 4, (3 * TURN) / 4]

type Post = Readonly<{
  /** What they are at, and which way they look there. */
  at: Point
  faces: number
  /** The way from there to the door. It is missing for who can't get up. */
  meets?: readonly Point[]
}>

export const POSTS: Readonly<Record<PersonId, Post>> = {
  mother: {
    ...{ at: here(22.85, 24.4), faces: EAST },
    meets: [here(22.3, 23.3), here(17.4, 24.3)],
  },
  son: { at: here(24.1, 24.7), faces: SOUTH },
  mechanic: {
    ...{ at: here(23.2, 21.5), faces: NORTH },
    meets: [here(21.6, 22.9), here(17.9, 23.2)],
  },
  cook: { at: here(14.6, 23.45), faces: EAST, meets: [here(14.8, 24.7)] },
}

const farOf = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.y - other.y)

/** A step towards a place. */
const towards = (person: Person, to: Point): Person => {
  const far = farOf(person, to)
  if (far === 0) return person
  const share = Math.min(1, MEETING.speed / far)
  return {
    ...person,
    faces: wayTo(person, to),
    x: Math.round(person.x + (to.x - person.x) * share),
    y: Math.round(person.y + (to.y - person.y) * share),
  }
}

/** Where on a way somebody goes next who stands on it, or null at its end. */
const nextOn = (way: readonly Point[], person: Point): Point | null => {
  const at = way.findIndex(({ x, y }) => x === person.x && y === person.y)
  if (at >= 0) return way[at + 1] ?? null
  // Between two of them: the one whose line they are on.
  const leg = way.findIndex(
    (each, i) =>
      i > 0 &&
      farOf(way[i - 1], person) + farOf(person, each) <
        farOf(way[i - 1], each) + 0.02 * TILE,
  )
  return leg < 0 ? way[0] : way[leg]
}

/** Who is in there with them, on the plan too, and whom or what they stand at to talk. */
export type Visitor = Readonly<{ at: Point; with?: With }>

/** All of them a step on. Whoever is talked to, or waits at the door, looks at who is there. */
export const stepPeople = (
  people: Refuge["people"],
  visitors: readonly Visitor[],
  now: number,
): Refuge["people"] => {
  const next = Object.entries(people).map(([id, person]) => {
    const { at, faces, meets } = POSTS[id as PersonId]
    if (!meets || !person.alive) return [id, person]
    const talks = visitors.find((each) => each.with === id)
    if (talks) return [id, { ...person, faces: wayTo(person, talks.at) }]
    const { met, ...rest } = person
    const stays = met !== undefined && now - met < MEETING.stays
    const way = [at, ...meets]
    const to = nextOn(stays ? way : way.toReversed(), person)
    if (to) return [id, towards(person, to)]
    const [near] = visitors
      .map((each) => each.at)
      .toSorted((one, other) => farOf(person, one) - farOf(person, other))
    if (stays) return [id, { ...person, faces: wayTo(person, near) }]
    const isNear = farOf(person, near) < REACH
    return [id, { ...rest, faces: isNear ? wayTo(person, near) : faces }]
  })
  return Object.fromEntries(next) as Refuge["people"]
}
