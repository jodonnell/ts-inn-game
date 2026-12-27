/**
 * How many seconds the unit tests may take at GitHub before a run warns of it, so that they
 * don't grow unseen: one file, and all of them one after another. Some of its machines
 * are half as slow again as others, so this leaves room for that.
 */
export const MOST_SECONDS = { file: 150, all: 1600 } as const
