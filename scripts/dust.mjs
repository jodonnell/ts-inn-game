/*
 * What the pieces over a slow, dusty break have in common: each is a row of rounds of eight
 * bars, and each of its layers is heard in some of them. See scripts/riffs.
 */
import { playBreak } from "./orchestra.mjs"

/** Steps in a round of eight bars */
export const P = 128

/** The kick and the snare of four bars, for drummers other than the usual one */
export const BREAKS = {
  // Behind the beat, with a lot of air
  lazy: [
    ["x......x..x.....", "....x.......x..-"],
    ["x......x..x.....", "....x..-....x..."],
    ["x......x..x.....", "....x.......x..-"],
    ["x..x......x...x.", "....x..-.-..x.-."],
  ],
  heavy: [
    ["x.......x.x.....", "....x.......x..."],
    ["x.....x...x.....", "....x..-....x..."],
    ["x.......x.x.....", "....x.......x..."],
    ["x.....x.x.x.....", "....x..-....x-.o"],
  ],
  stumbling: [
    ["x..x......x.....", "....x..-.-..x..."],
    ["x..x.....xx.....", "....x..-....x.-."],
    ["x..x......x..x..", "....x..-.-..x..."],
    ["..x..x....x.....", ".-..x..-....x-.o"],
  ],
  marching: [
    ["x.......x.....x.", "....x.--....x..-"],
    ["x.......x.....x.", "....x.--....x.--"],
    ["x.......x.....x.", "....x.--....x..-"],
    ["x..x..x.x.......", "....x.--..--x.oo"],
  ],
}

/** What the bass plays in a bar, and the sub under it: see `low` in orchestra.mjs */
export const BASSES = {
  deep: {
    bass: [
      [0, 1, 4],
      [6, 1, 1, 0.7],
      [7, 8, 1, 0.6],
      [10, 1, 3, 0.9],
      [14, 5, 2, 0.6],
    ],
    sub: [
      [0, 1, 6, 0.5],
      [10, 1, 5, 0.5],
    ],
  },
  pushing: {
    bass: [
      [0, 1, 3],
      [3, 1, 2, 0.7],
      [7, 8, 1, 0.6],
      [10, 1, 3, 0.9],
      [14, 5, 1, 0.6],
      [15, "<", 1, 0.5],
    ],
    sub: [
      [0, 1, 6, 0.5],
      [10, 1, 5, 0.5],
    ],
  },
  lazy: {
    bass: [
      [0, 1, 6],
      [7, 1, 2, 0.7],
      [10, 5, 4, 0.8],
      [15, "<", 1, 0.5],
    ],
    sub: [[0, 1, 9, 0.5]],
  },
  // For chords that change in the middle of a bar
  halves: {
    bass: [
      [0, 1, 5],
      [6, 8, 1, 0.5],
      [8, 1, 5, 0.9],
      [14, 5, 2, 0.5],
    ],
    sub: [
      [0, 1, 7, 0.5],
      [8, 1, 7, 0.5],
    ],
  },
}

/**
 * Makes layers for `form`: what each round is made of, with its chords as `list`, its tune
 * as `tune` and whatever else a piece gives it. Each takes the rounds it is heard in, and
 * how: what isn't its own there goes to the layer, such as its `level`.
 */
export const createDust = (kit, form) => {
  const { play, line, pad, arp, low, chop, beat, inner } = kit
  const on = (rounds, f) => rounds.forEach((i) => f(i * P, form[i], i))
  return {
    on,
    /** A break. Only a little of it is left in the second half of `thin` rounds. */
    drums(rounds, how = {}) {
      const { pattern, thin = [], fades = [], calm = [], ...layer } = how
      const cymbals = ["ride", "oldHat"]
      return {
        ...{ level: 2, leads: 0.5, cut: 35, rough: 1.6, hall: 0.12, ...layer },
        play() {
          on(rounds, (o, _, i) =>
            playBreak(kit, o, 8, {
              ...{ pattern, cymbal: cymbals[i % 2], rushes: !calm.includes(i) },
            }),
          )
          on(thin, (o) => {
            beat("oldKick", o + P / 2, P / 2, "x.........x.....")
            beat("oldSnare", o + P / 2, P / 2, "............x...")
          })
          // For a last round, which is over halfway
          on(fades, (o) => playBreak(kit, o, 4, { pattern }))
        },
      }
    },
    /** A bass with a sub under it */
    bass(rounds, { plays = BASSES.deep, from = 28, ...layer } = {}) {
      return {
        ...{ level: -2, cut: 28, hall: 0, ...layer },
        play: () =>
          on(rounds, (o, { list }) => {
            low("bass", o, list, plays.bass, { low: from })
            low("sub", o, list, plays.sub, { low: from })
          }),
      }
    },
    /** The roots, held. The basses have nobody under them. */
    roots(inst, rounds, { from = 28, every = 16, ...layer } = {}) {
      return {
        ...{ level: -6, cut: 28, hall: 0.3, ...layer },
        play: () =>
          on(rounds, (o, { list }) =>
            low(inst, o, list, [[0, 1, every]], { low: from, every }),
          ),
      }
    },
    /** A tune: that of each round, or another one of its own */
    sings(inst, rounds, how = {}) {
      const { of = "tune", up = 0, pan, long, g = 1, ...layer } = how
      return {
        ...{ level: -1, hall: 0.7, ...layer },
        play: () =>
          on(rounds, (o, part) => {
            for (const by of [up].flat())
              line(inst, o, part[of], g, { up: by, pan, long })
          }),
      }
    },
    held(inst, rounds, { from = 57, count = 3, ...layer } = {}) {
      return {
        ...{ level: -8, hall: 0.6, ...layer },
        play: () =>
          on(rounds, (o, { list }) => pad(inst, o, list, { low: from, count })),
      }
    },
    /** A voice in the middle that moves by small steps */
    moves(inst, rounds, { from = 53, ...layer } = {}) {
      return {
        ...{ level: -6, hall: 0.5, ...layer },
        play: () => on(rounds, (o, { list }) => inner(inst, o, list, { from })),
      }
    },
    /** Chords one note at a time */
    rolls(inst, rounds, how) {
      const { from, order, every, long, pan, ...layer } = how
      return {
        ...{ level: -8, hall: 0.6, ...layer },
        play: () =>
          on(rounds, (o, { list }) =>
            arp(inst, o, list, { low: from, order, every, long, pan }),
          ),
      }
    },
    chops(inst, rounds, how) {
      const { from = 53, count = 3, rhythm, long = 1.9, ...layer } = how
      return {
        ...{ level: -4, hall: 0.3, ...layer },
        play: () =>
          on(rounds, (o, { list }) =>
            chop(inst, o, list, rhythm, { low: from, count, long }),
          ),
      }
    },
    /** Drums and the like by a rhythm each */
    taps(rounds, rhythms, layer = {}) {
      return {
        ...{ level: -11, rough: 2, hall: 0.3, ...layer },
        play: () =>
          on(rounds, (o) => {
            for (const [inst, rhythm] of Object.entries(rhythms))
              beat(inst, o, P, rhythm)
          }),
      }
    },
    /** A hand on the record, up to the start of each of these rounds */
    scratches(rounds, layer = {}) {
      return {
        ...{ level: -13, hall: 0.4, ...layer },
        play: () =>
          on(rounds, (o, _, i) =>
            i % 2 ? play.scratch(o - 4, 4, 2) : play.scratch(o - 6, 6, 3),
          ),
      }
    },
  }
}
