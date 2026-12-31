import type { MenuWordId, MenuWords } from "@/src/shared/ui/menuWords"

const MENU: Readonly<Record<MenuWordId, string>> = {
  act: "Talk, take things, open doors",
  arrows: "arrow keys",
  back: "Back",
  cleanRoom: "Cleaning a room",
  cleaning:
    "Pick things up with E and carry them where they go: the pillow back on the bed, the towels on the rail in the bathroom, a lost shoe or sock in the wardrobe, a book or cards on the desk, rubbish in the room's bin. A room is only clean once its bin is empty too: its bag goes out of the front door, to the big bin on the street. The trash can in the supply closet holds 8 bags, and they come out of it as one big bag. When a guest has checked out, replace the sheets and the towels, which you can carry together: strip the bed, take the used towels off the rail in the bathroom, and put both in the washer in the supply closet, then in the dryer, then back on the shelves. Make the bed with clean sheets from there, and hang up clean towels. The place for what you have in your hands glows, or else the door towards it. Anything left on the floor where a guest sees it costs a star.",
  click: "click",
  endGame: "End the game",
  endsForBoth:
    "Then the game stops for both of you. It can't be saved in this browser, so only your friend may have it saved.",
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
  musicOff: "Music: off",
  musicOn: "Music: on",
  musicQuiet: "Music: quiet",
  openMenu: "Open the menu",
  or: "or",
  paused:
    "The game is paused. It's saved, so you can leave and go on another time.",
  pausedUnsaved:
    "The game is paused. It can't be saved in this browser, so leaving ends it.",
  run: "Run",
  stopsForBoth:
    "Your friend can't play on without you. It's saved, so you can host it again another time.",
  work: "Clean and fix",
  zoom: "Zoom (or mouse wheel)",
}

/** What the menu over the game says. */
export const MENU_WORDS: MenuWords = {
  menu: (id) => MENU[id],
  lost: () =>
    "The other player has gone quiet, so the game has stopped. It goes on by itself once they are back.",
  hold: () => "Hold",
}
