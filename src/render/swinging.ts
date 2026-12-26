import { smooth } from "@/src/shared/render/easing"

/*
 * Doors that swing open and shut. The game only knows whether each is open,
 * and not since when: that is seen here, in the first picture in which it is.
 */

/** How long a door takes to swing open or shut. */
export const SWING_SECONDS = 0.5

type Doors = Readonly<Record<string, boolean>>
type Swing = Readonly<{ from: number; begun: number }>

/**
 * How far each door is open in each picture, from 0 shut to 1 open. Whatever else
 * goes to and fro between two states can go by it too, in a time of its own.
 */
export const createSwings = (length = SWING_SECONDS) => {
  let seen: Doors | undefined
  let last = -Infinity
  const swings = new Map<string, Swing>()
  const drawn = new Map<string, number>()
  return {
    /** It has to be asked for every picture. */
    at(doors: Doors, seconds: number, reducedMotion = false) {
      // Too long since the last picture for anything to go on from it
      const isApart = seconds < last || seconds - last > length
      const before = isApart || reducedMotion ? undefined : seen
      for (const id in doors) {
        const to = doors[id] ? 1 : 0
        if (!before) swings.delete(id)
        else if (id in before && before[id] !== doors[id]) {
          swings.set(id, { from: drawn.get(id) ?? 1 - to, begun: seconds })
        }
        const swing = swings.get(id)
        const share = swing ? smooth((seconds - swing.begun) / length) : 1
        if (share === 1) swings.delete(id)
        drawn.set(id, swing ? swing.from + (to - swing.from) * share : to)
      }
      seen = doors
      last = seconds
      return (id: string) => drawn.get(id) ?? 0
    },
  }
}
