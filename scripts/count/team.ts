import type { Rect } from "@/src/sim/world"

/*
 * Two who play together, and tell each other what they are at: so each does something else.
 * They say no more than that, and nobody shares out the inn beforehand.
 */

/** What one of them is at. */
export type Errand = Readonly<{
  does: string
  /** What it is for, if that takes more than one thing: a guest, or a room to make up. */
  of?: string
  /** Where they go for it. */
  at?: Rect
  isUrgent?: true
}>

const isSame = (one: Rect | undefined, other: Rect | undefined) =>
  one !== undefined && one.x === other?.x && one.y === other.y

export class Team {
  private readonly errands = new Map<string, Errand>()
  /** Who sees to an animal, for the other not to drive it back. */
  chaser: string | undefined

  tell(who: string, errand: Errand | null) {
    if (errand) this.errands.set(who, errand)
    else this.errands.delete(who)
  }

  othersOf(who: string): readonly Errand[] {
    return [...this.errands]
      .filter(([id]) => id !== who)
      .map(([, errand]) => errand)
  }

  /** Whether somebody else is at the same thing, or on the way there. */
  isTaken(who: string, of: string): boolean {
    return this.othersOf(who).some((each) => each.of === of)
  }

  isTakenAt(who: string, at: Rect): boolean {
    return this.othersOf(who).some((each) => isSame(each.at, at))
  }
}
