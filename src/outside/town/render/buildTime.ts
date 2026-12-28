/** So long a town may be built in each picture, in ms, while a curtain hangs before it, */
const BUILDS = 12
/** and so long while something else is seen: people are still at the inn, or see it as it was. */
const BUILDS_ASIDE = 3

/** For how long to go on with what is built of a town, before the next picture, in ms. */
export const buildTime = ({
  isOut,
  isReady,
  isNew,
}: Readonly<{
  isOut: boolean
  /** Whether it was all there before, and only its light is worked out again. */
  isReady: boolean
  /** Whether that is since they went out. Else the first picture waits for it. */
  isNew: boolean
}>): number => {
  if (!isOut || isNew) return BUILDS_ASIDE
  return isReady ? Infinity : BUILDS
}
