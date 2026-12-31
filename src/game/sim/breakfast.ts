/*
 * One breakfast for everybody. Somebody fetches a box of food from the larder in the morning and
 * sets it out on the table in the lobby: half a portion for each, which is a thin one, or a whole one. Whoever is up
 * comes down for it, and the dishes are cleared away after that. If nobody does it, guests help
 * themselves to a whole portion each, and that is all that comes of it.
 */

export type Breakfast = Readonly<{
  day: number
  /** Who has it in hand, or what makes it a proper one once a thin one is set out. */
  carries?: string
  /** Since which step it stands there. `alone` is how guests take it by themselves. */
  set?: Readonly<{ since: number; how: "thin" | "proper" | "alone" }>
  /** Who has had some. */
  had: readonly string[]
  isOver?: true
}>
