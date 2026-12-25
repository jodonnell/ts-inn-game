/* The health inspector, who comes on some later days: see inspector.ts. */

export const INSPECTOR = {
  inspector: {
    /** How far they walk in a step, in place of `guestSpeed`: slowly, looking about. */
    speed: 260,
    /** How many guest rooms they look into, of those with nobody in them. */
    guestRooms: 2,
    /** How far off they see what is wrong, in tiles, in the room that they are in: as they walk, */
    sees: 4,
    /** and as they look around where they have stopped. */
    // All of a guest room, and most of the lobby
    looksFar: 8,
    /** How many steps they look around where they stop, */
    // 3 seconds
    looksSteps: 60,
    /** and how many they stand still to write something down. */
    // 2 seconds
    writesSteps: 40,
    /**
     * How often players can hold them up by talking to them or with a coffee, and for how
     * many steps each time: see stalling.ts.
     */
    // 12 and 18 seconds: enough to clean something, for one alone too
    stalls: {
      chat: { times: 2, steps: 240 },
      coffee: { times: 1, steps: 360 },
    },
    /** What each thing costs that they have written down. */
    fines: { mouse: 25, bin: 15, mud: 10, litter: 10, web: 5, board: 5 },
    /** Up to this much they let go, and the inn passes. */
    letsGo: 15,
    /** And it is never more than this. */
    mostFine: 150,
  },
}
