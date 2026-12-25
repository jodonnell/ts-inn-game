/* The snowball fight that comes in on some later days: see snowballs.ts. Distances are in tiles. */

export const SNOW = {
  snow: {
    /** How many of the neighbors are in it. */
    fighters: 4,
    /** For how many minutes of the clock they go on, if nobody stops them. */
    // 75 seconds
    lasts: 120,
    /** How far they run in a step, about the lobby and once they go home. */
    speed: 600,
    leaveSpeed: 700,
    /** How many steps one takes from one throw to the next. */
    throwEvery: { from: 40, to: 90 },
    /** How many balls each has left once no more snow comes in by the front door. */
    pockets: 2,
    /** How many balls that hit one have had enough of it. */
    enough: 2,
    /** How far a ball goes in a step, */
    // 9 tiles a second: from across the lobby one can still step aside.
    ballSpeed: 1440,
    /** how near to where it lands somebody is hit, */
    hitTiles: 0.45,
    /** and how far a player can throw. */
    throwTiles: 10,
    /** Of so many balls one leaves slush, */
    slushOneIn: 2,
    /** and no more than so many patches of it lie about at once. */
    mostSlush: 8,
  },
}
