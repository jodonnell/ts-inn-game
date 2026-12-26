/* What is said, sung and shouted, how far it is heard, and whom it wakes. */

export const TALK = {
  /**
   * How likely noise in the room of someone asleep is to wake them, in percent: a
   * player who opens or shuts a door of it, or runs there, for each step of that.
   */
  // Going in and shutting the door wakes them about every other time. Running is
  // as loud as a door for each second of it: 33% as well.
  noise: { door: 33, runStep: 2 },
  /** Newcomers who shout at each other over a room: see quarrel.ts. */
  // A fifth of a second
  quarrel: {
    /** How many steps each catches their breath for between two shouts. */
    breathSteps: 4,
  },
  /** Whoever comes home from a party, drunk: see singing.ts. */
  // 64 px a second, half a second, and 4 to 8 seconds
  singing: {
    /** How far they walk in a step, in place of `guestSpeed`. */
    speed: 320,
    /** How many steps there are between two lines of their song. */
    breathSteps: 10,
    /** How likely it is to wake each whose door they pass, in percent. */
    wakes: { loudly: 35, softly: 10 },
    /** Who has been asked to keep it down begins again later, */
    again: {
      /** one in so many, */
      oneIn: 3,
      /** so many steps after that. */
      after: { from: 80, to: 160 },
    },
    /** Two who come home from the same party: see duet.ts. */
    // One has 4 seconds to get from the first to the other
    duet: {
      /** How likely each of them is to wake one whose door they pass, in percent. */
      wakes: 60,
      /** So many steps after one was asked, they begin again if the other still sings, */
      beginsAgain: 80,
      /** unless a player is no further from them than this, in tiles. */
      besideTiles: 2,
    },
    /** How far a song is heard, and how much less one is that is sung softly. */
    // From the end of the hallway to the lobby, and through the manager's door
    heard: {
      allTiles: 10,
      noneTiles: 60,
      throughDoor: 0.6,
      softly: 0.4,
    },
  },
  /**
   * How many minutes of the inn's clock someone whom a player has upset, such as by
   * waking them, takes to calm down once nobody is in their room.
   */
  // About 6 seconds
  backToSleepMinutes: 10,
  /**
   * For how many minutes after they got what they asked for a guest minds nobody who comes
   * in or uses their door, such as on the way out, or to fetch what was left there.
   */
  // 38 seconds
  gratefulMinutes: 60,
  /**
   * How many steps it is from when they shout at whoever is in there to when they
   * do again. It must be longer than it takes to say.
   */
  // 8 seconds
  shoutEvery: 160,
  /**
   * How many steps a sentence that a guest says stays, and how many more for
   * each of its characters, which type out at that pace: see src/ui/saying.ts.
   */
  // A second, and 35 ms a character: about 2.5 seconds for a long one
  sentence: { steps: 20, stepsPerCharacter: 0.7 },
  /** How many steps a player's answer stays over their head. */
  // 2.5 seconds: the longest answer types out in under 2, and can still be read
  answerSteps: 50,
  /**
   * From what time of day on something kind that a player says fits the
   * morning, the afternoon and the evening. Past midnight it is night, until the
   * morning: see kindWords.ts.
   */
  // 5 AM, noon and 6 PM
  kindWords: {
    morningFrom: 5 * 60,
    afternoonFrom: 12 * 60,
    eveningFrom: 18 * 60,
  },
  /**
   * How many steps after a player answers a guest the guest begins to reply,
   * so as not to talk over them.
   */
  // 1.5 seconds: most answers have typed out by then
  replySteps: 30,
  /**
   * How far what someone says is heard, in tiles: all of it up to `allTiles`
   * away, less and less further, and nothing from `noneTiles`. See `heardAt`.
   */
  earshot: { allTiles: 3, noneTiles: 8 },
  /**
   * The same for what is shouted. That is heard through a shut door as well, in
   * the room right behind it: only `throughDoor` of it, from 0 to 1.
   */
  // From any bed to in front of the room's door in the hallway, 11 tiles at most
  // And softer through it, but clear to read
  shoutEarshot: { allTiles: 12, noneTiles: 17, throughDoor: 0.6 },
  /** The same for an alarm: that is shouted along the hallway, to be heard. */
  // From the door of Room 3 still clear at that of Room 5, 17 tiles away
  alarmEarshot: { allTiles: 15, noneTiles: 22 },
}
