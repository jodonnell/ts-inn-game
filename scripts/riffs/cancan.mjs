/*
 * Offenbach's can-can as checkout time: a village band that is short of staff and double
 * booked, with a drunken waltz's worth of regret in the middle.
 */
import { altered, chords, moved, stretched, tune } from "../orchestra.mjs"

/** Steps in a round of 16 short bars */
const P = 128
const RUNS =
  "D5:8 E5:2 G5:2 F#5:2 E5:2 A5:4 A5:4 A5:2 B5:2 F#5:2 G5:2 E5:4 E5:4 E5:2 G5:2 F#5:2 E5:2"
const CANCAN = tune(
  `${RUNS} D5:2 D6:2 C#6:2 B5:2 A5:2 G5:2 F#5:2 E5:2 | ${RUNS} D5:2 A5:2 E5:2 F#5:2 D5:4 r:4`,
  P,
)
const FORM = chords(
  `D:16 D:16 A7:16 D:8 A7:8 | D:8 Bm:8 D/F#:16 Em7:8 A7:8 D:4 A7:4 D:8`,
  P,
)
// The morning after it: minor, and half as fast
const SLOW = stretched(
  altered(
    CANCAN.filter(([s]) => s < 64),
    { 6: -1, 11: -1 },
  ),
  2,
)
const SAD = chords("Dm:16 Dm:16 Dm:16 Bb:16 | A7:16 A7:16 | Dm:8 Gm:8 A7:16", P)
const OOMPAH = [
  [0, 1, 2],
  [4, 5, 2, 0.8],
]
const GALLOP = [
  [0, 1, 1.5],
  [4, 8, 1, 0.7],
  [6, 5, 1, 0.8],
  [8, 5, 1.5],
  [12, 3, 1, 0.8],
  [14, 5, 1, 0.8],
]

export default {
  title: "Checkout Can-Can",
  after: "Offenbach: Infernal Galop",
  about:
    "Tuba, klezmer clarinet and far too much xylophone. For when everybody leaves at once.",
  ...{ bpm: 148, steps: 9 * P, phrase: P, hall: 1.2 },
  layers({ play, line, pad, arp, low, chop, beat, inner, roll }) {
    const FAST = [0, 1, 2, 3, 6, 7, 8]
    const FULL = [2, 3, 7, 8]
    const SLOWS = [4, 5]
    const fast = (f, among = FAST) => among.forEach((i) => f(i * P, FORM, i))
    const slow = (f, among = SLOWS) => among.forEach((i) => f(i * P, SAD, i))
    /** Runs up in thirds, into the next round */
    const RUN = tune("A4:1 B4:1 C#5:1 D5:1 E5:1 F#5:1 G5:1 G#5:1", 8)
    return {
      clarinet: {
        level: 0,
        play: () => {
          fast(
            (o) => line("clarinet", o, CANCAN, 1, { pan: -0.2 }),
            [0, 1, 2, 6, 7],
          )
          slow((o) => line("clarinet", o, SLOW, 1, { pan: -0.2 }), [4])
        },
      },
      trumpets: {
        level: -1,
        play: () =>
          fast((o) => {
            line("trumpet", o, CANCAN, 1, { long: 0.7, pan: 0.25 })
            line("trumpet", o, CANCAN, 0.5, { up: -12, long: 0.7, pan: -0.25 })
          }, FULL),
      },
      xylophone: {
        level: -6,
        play: () => {
          fast((o) => line("xylophone", o, CANCAN, 1, { up: 12 }), [1, 3, 7, 8])
          fast(
            (o) =>
              arp("xylophone", o, FORM, {
                low: 74,
                order: [0, 2, 1, 2, 3, 2, 1, 2],
              }),
            [2, 8],
          )
        },
      },
      piccolo: {
        level: -8,
        // Twice as fast as anybody asked for
        play: () =>
          fast(
            (o) => {
              arp("flute", o, FORM, {
                low: 81,
                order: [0, 1, 2, 3, 2, 1, 2, 1],
                long: 0.8,
                pan: 0.5,
              })
            },
            [3, 7, 8],
          ),
      },
      violins: {
        level: -5,
        play: () => {
          fast(
            (o) =>
              arp("spiccato", o, FORM, {
                low: 62,
                order: [0, 1, 2, 1, 3, 1, 2, 1],
                pan: -0.55,
              }),
            [1, 2, 3, 6, 7, 8],
          )
          slow((o) => pad("strings", o, SAD, { low: 57, count: 4, g: 0.8 }))
        },
      },
      "cello's own tune": {
        ...{ level: -5, hall: 0.4 },
        play: () => {
          fast((o) => inner("cello", o, FORM, { from: 55 }), [2, 3, 7, 8])
          slow((o) => line("cello", o, moved(SLOW, -12), 1, { pan: 0.3 }), [5])
        },
      },
      accordion: {
        level: -8,
        play: () => {
          fast((o) =>
            chop("accordion", o, FORM, "..x...x.", {
              low: 60,
              count: 4,
              long: 1.2,
            }),
          )
          slow((o) =>
            chop("accordion", o, SAD, "....x..o....x.o.", {
              low: 57,
              count: 4,
              long: 2.5,
            }),
          )
        },
      },
      banjo: {
        level: -12,
        play: () =>
          fast(
            (o) =>
              arp("saz", o, FORM, {
                low: 57,
                order: [0, 2, 3, 1, 2, 3, 0, 3],
                pan: 0.6,
              }),
            [2, 3, 6, 7, 8],
          ),
      },
      piano: {
        level: -8,
        play: () => {
          fast(
            (o) => chop("piano", o, FORM, "..x...xo", { low: 67, count: 3 }),
            [1, 2, 3, 7, 8],
          )
          slow(
            (o) =>
              arp("piano", o, SAD, {
                low: 62,
                order: [0, 1, 2, 3],
                every: 2,
                long: 2,
              }),
            [5],
          )
        },
      },
      tuba: {
        ...{ level: -3, cut: 30, hall: 0.1 },
        play: () => {
          fast((o) => low("tuba", o, FORM, OOMPAH, { every: 8, low: 33 }))
          slow((o) =>
            low(
              "tuba",
              o,
              SAD,
              [
                [0, 1, 3],
                [8, 5, 3, 0.8],
                [14, "<", 1.5, 0.7],
              ],
              { low: 33 },
            ),
          )
        },
      },
      "walking bass": {
        ...{ level: -5, cut: 30, hall: 0 },
        play: () => fast((o) => low("bass", o, FORM, GALLOP), [2, 3, 7, 8]),
      },
      bassoon: {
        level: -8,
        play: () => {
          fast(
            (o) =>
              low(
                "bassoon",
                o,
                FORM,
                [
                  [0, 8, 1],
                  [2, 5, 1],
                  [4, 3, 1],
                  [6, 5, 1],
                ],
                { every: 8, low: 40 },
              ),
            [0, 1, 6],
          )
          slow(
            (o) =>
              arp("bassoon", o, SAD, {
                low: 45,
                order: [0, 2, 1, 2],
                every: 4,
                long: 0.8,
              }),
            [4, 5],
          )
        },
      },
      "horn stabs": {
        level: -6,
        play: () => {
          fast(
            (o) =>
              chop("brass", o, FORM, "x..x..x. ........ x..x..x. ....x.x.", {
                low: 57,
                count: 4,
              }),
            FULL,
          )
          fast(
            (o) => line("trumpet", o + P - 8, RUN, 1, { up: 0 }),
            [1, 2, 6, 7],
          )
        },
      },
      choir: {
        ...{ level: -10, hall: 0.7 },
        play: () => {
          fast((o) => pad("choir", o, FORM, { low: 62, count: 3 }), [3, 8])
          slow((o) => pad("choir", o, SAD, { low: 57, count: 3 }), [5])
        },
      },
      "big drum": {
        ...{ level: -5, cut: 30 },
        play: () => {
          fast((o) => beat("kick", o, P, "x..."), [1, 2, 3, 6, 7, 8])
          fast((o) => beat("bigDrum", o, P, "x......."), [0, 3, 8])
          slow((o) => beat("bigDrum", o, P, "x.........o....."))
        },
      },
      snare: {
        level: -8,
        play: () => {
          fast((o) => beat("snare", o, P, "-.x---x-"), [1, 2, 3, 6, 7, 8])
          fast((o) => roll("snare", o, 16, 0.9), [1, 3, 6, 8])
          slow((o) => beat("brush", o, P, "x...o.-.x...o.o.", 1.3))
        },
      },
      "blocks and shaker": {
        level: -13,
        play: () => {
          fast((o) => {
            beat("shaker", o, P, "xo-o")
            beat("woodblock", o, P, "x..x..x...x.x...")
            beat("lowBlock", o, P, "......x.......x.")
          })
          slow((o) => beat("tick", o, P, "x.......o.......", 1.4))
        },
      },
      "cymbals and desk bell": {
        ...{ level: -12, hall: 0.4 },
        play: () => {
          fast((o) => play.crash(o), [1, 2, 3, 6, 7, 8])
          fast((o) => beat("crash", o, P, "....x...", 0.25), FULL)
          for (const i of [0, 3, 5, 8])
            for (const k of [-4, -2]) play.glockenspiel((i + 1) * P + k, 98, 2)
        },
      },
    }
  },
}
