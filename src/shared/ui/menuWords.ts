/** What there is to say in the menu over a game, and on how to play. */
export type MenuWordId =
  | "act"
  | "arrows"
  | "back"
  | "cleanRoom"
  | "cleaning"
  | "click"
  | "endGame"
  | "endsForBoth"
  | "fullScreen"
  | "gamepad"
  | "goesOn"
  | "howTo"
  | "keepPlaying"
  | "leaveFullScreen"
  | "leaveGame"
  | "menu"
  | "move"
  | "openMenu"
  | "or"
  | "run"
  | "work"
  | "zoom"

/** The words for the menu over a game: whoever shows it has them. */
export type MenuWords = Readonly<{
  menu: (id: MenuWordId) => string
  /** Hold a key down. */
  hold: () => string
}>
