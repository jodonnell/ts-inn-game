/**
 * The wrappers of snacks out of the vending machine, by their ids: things of the hallway that
 * are put away at first. There are only so many, so that the floor is never full of them.
 */
export const WRAPPERS: readonly string[] = [1, 2, 3, 4, 5, 6].map(
  (number) => `wrapper-${number}`,
)
