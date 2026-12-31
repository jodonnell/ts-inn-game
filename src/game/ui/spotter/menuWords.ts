import type { MenuWordId, MenuWords } from "@/src/shared/ui/menuWords"

const MENU: Readonly<Record<MenuWordId, string>> = {
  act: "Talk, search, use things",
  arrows: "arrow keys",
  back: "Back",
  cleanRoom: "What to do",
  cleaning:
    "Each evening, everyone in the diner asks for one thing. One of you goes outside to find it, and the other flies the drone and says what is coming. The door locks behind whoever is outside: find both clues, read them out, and the pilot works out the code. Be back before the air runs out. Then give everyone what they asked for, eat something, upgrade your gear at the workbench, and sleep. Anyone who is let down too often leaves. You have five nights.",
  click: "click",
  endGame: "End the game",
  endsForBoth:
    "Then the game stops for both of you. It can't be saved in this browser, so only the other player may have it saved.",
  fullScreen: "Full screen",
  gamepad:
    "Gamepad: walk with the left stick and run with RT, or by pressing that stick. A is for E, B goes back, LB and RB zoom, and Start opens the menu.",
  goesOn: "The game goes on meanwhile.",
  howTo: "How to play",
  keepPlaying: "Keep playing",
  leaveFullScreen: "Leave full screen",
  leaveGame: "Leave the game",
  menu: "Menu",
  move: "Walk",
  openMenu: "Open the menu",
  or: "or",
  run: "Run",
  work: "Reload",
  zoom: "Zoom (or mouse wheel)",
}

/** What the menu over the game says. */
export const MENU_WORDS: MenuWords = {
  menu: (id) => MENU[id],
  hold: () => "Hold",
}
