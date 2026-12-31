/* What the two who play are called: the one who begins a game, and the one who gets the link. */

const CALLED: Readonly<Record<string, string>> = { p1: "Jacob", p2: "Chief" }
export const nameOf = (id: string): string => CALLED[id] ?? id
export const otherName = (id: string): string =>
  nameOf(id === "p1" ? "p2" : "p1")
