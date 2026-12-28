import { isUnaware } from "../raid/moods"
import { cameOutOf } from "../raid/betters"
import { RAID } from "../raid/numbers"
import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "./arena"
import { along, meets, meetsCircle, TURN, turned } from "./geometry"
import type { Numbers } from "./numbers"
import type { Foe, Shot, Yard } from "./state"

/** Something that flies straight on. */
type Flying = Point & Readonly<{ way: number; since: number }>

/** Where it is so far from where it began. */
export const flownTo = ({ x, y, way }: Flying, far: number): Point => {
  const by = along(way, far)
  return { x: x + by.x, y: y + by.y }
}

/** How far a shot has come by a moment. In its first step it comes out of who fired it. */
const farAt = (since: number, now: number, { pistol }: Numbers) =>
  now < since ? -pistol.muzzle : (now - since) * pistol.speed

/** Whom a shot meets first on its way in a step, and at which share of that. */
const foeMet = (
  foes: Yard["foes"],
  from: Point,
  to: Point,
  { foes: kinds }: Numbers,
  /** Whom it has gone through already. */
  but?: string,
) => {
  let met: Readonly<{ id: string; share: number }> | null = null
  // Not through a list of them all, as there are many shots
  for (const id in foes) {
    if (id === but) continue
    const foe = foes[id]
    const share = meetsCircle(from, to, foe, kinds[foe.kind].radius)
    if (share !== null && (!met || share < met.share)) met = { id, share }
  }
  return met
}

/** Whether their luggage is between them and something that comes that way. */
export const isCovered = (
  { kind, way }: Pick<Foe, "kind" | "way">,
  comes: number,
  { foes }: Numbers,
) =>
  kind === "hider" &&
  Math.abs(turned(way, comes + TURN / 2)) <= foes.hider.covers

/** Somebody who was hit by something from there, or null if that was the last they could take. */
export const hitBy = (
  foe: Foe,
  way: number,
  now: number,
  { push, foes }: Numbers,
  /** How far that pushes them, in percent of what a pistol does. */
  pushes = 100,
): Foe | null => {
  const hurts = isUnaware(foe) ? RAID.foes.surprise : 1
  if (foe.left <= hurts) return null
  const by = along(
    way,
    Math.round((push.first * foes[foe.kind].gives * pushes) / 10_000),
  )
  return { ...foe, left: foe.left - hurts, hit: now, push: by }
}

/** All shots after a step, and whoever they have met. */
export const stepShots = (
  arena: Arena,
  yard: Pick<Yard, "shots" | "foes" | "burst">,
  now: number,
  numbers: Numbers,
): Pick<Yard, "shots" | "foes" | "burst"> => {
  const { lingers } = numbers.pistol
  const shots: Record<string, Shot> = {}
  const foes: Record<string, Foe> = { ...yard.foes }
  let { burst } = yard
  for (const [id, shot] of Object.entries(yard.shots)) {
    const { over, since } = shot
    if (over) {
      if (now - over.at < lingers) shots[id] = shot
      continue
    }
    const { range, pushes, pierces } =
      shot.arm || shot.steps
        ? cameOutOf(shot)
        : { ...numbers.pistol, pushes: 100, pierces: false }
    const far = farAt(since, now - 1, numbers)
    const further = Math.min(range, farAt(since, now, numbers))
    const [from, to] = [flownTo(shot, far), flownTo(shot, further)]
    const wall = meets(from, to, arena.stops ?? arena.things)
    const ends = (
      share: number,
      on: NonNullable<Shot["over"]>["on"],
    ): Shot => ({
      ...shot,
      over: { at: now, far: Math.round(far + (further - far) * share), on },
    })
    const metBut = (but?: string) => {
      const met = foeMet(foes, from, to, numbers, but)
      return met && (wall === null || met.share < wall) ? met : null
    }
    const hits = (who: string) => {
      const left = hitBy(foes[who], shot.way, now, numbers, pushes)
      if (left) foes[who] = left
      else {
        delete foes[who]
        burst += 1
      }
    }
    let { through } = shot
    let met = metBut(through)
    if (
      met &&
      pierces &&
      !through &&
      !isCovered(foes[met.id], shot.way, numbers)
    ) {
      through = met.id
      hits(met.id)
      met = metBut(through)
    }
    if (met && isCovered(foes[met.id], shot.way, numbers))
      shots[id] = ends(met.share, "thing")
    else if (met) {
      shots[id] = ends(met.share, "foe")
      hits(met.id)
    } else if (wall !== null) shots[id] = ends(wall, "thing")
    else if (further >= range) shots[id] = ends(1, "air")
    else shots[id] = through === shot.through ? shot : { ...shot, through }
  }
  return { shots, foes, burst }
}
