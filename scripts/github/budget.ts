/**
 * How many seconds the unit tests may take at GitHub before a run warns of it, so that they
 * don't grow unseen: one file, and all of them one after another. The same file can take twice
 * as long in the next run, so this leaves room for that.
 */
export const MOST_SECONDS = { file: 120, all: 2600 } as const
