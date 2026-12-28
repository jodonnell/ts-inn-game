import type { StreetMusic } from "./streetMusic"

/**
 * Has another one of these play on each trip. Which is the first goes by the night, for two who
 * go out together to hear the same.
 */
export const inTurns = (all: readonly StreetMusic[]): StreetMusic => {
  let turn: number | null = null
  let isOut = false
  return {
    follow(moment) {
      if (!moment) {
        if (isOut) all[turn!].follow(null)
        isOut = false
        return
      }
      if (!isOut) turn = (turn === null ? moment.seed : turn + 1) % all.length
      isOut = true
      all[turn!].follow(moment)
    },
    pause() {
      if (isOut) all[turn!].pause()
    },
    setVolume: (share) => all.forEach((each) => each.setVolume(share)),
    dispose: () => all.forEach((each) => each.dispose()),
  }
}
