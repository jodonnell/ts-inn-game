/** So long the town may be built in each picture, in ms, while a curtain hangs before it, */
const BUILDS = 12
/** and so long while something else is seen. */
const BUILDS_ASIDE = 3

/** For how long to go on with what is built of the town, before the next picture, in ms. */
export const buildTime = (isOut: boolean): number =>
  isOut ? BUILDS : BUILDS_ASIDE
