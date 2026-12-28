/*
 * The single notes of those who play outside as one goes, with instruments of their own:
 * see src/outside/town/ui/musicians.ts. All are in B minor, which the game moves to where it
 * needs it.
 */
import { SR } from "./band.mjs"
import { hallOf, perform, warm } from "./orchestra.mjs"
import { strike } from "./riffs/doppelganger.mjs"

/** The four that come in turn, two that are low, and two that are high */
export const NOTES = [
  ...["one", "two", "three", "four"],
  ...["low", "lower", "high", "higher"],
]
const PEAK = 0.8

const pianoKey = (m, seconds, hard) => {
  const dry = new Float64Array(Math.round((seconds + 3) * SR))
  dry.set(strike(m, seconds, hard))
  const hall = hallOf(
    dry.map((v) => v * 0.5),
    5,
  )
  const sides = hall.map((side) => side.map((v, i) => dry[i] + v))
  sides.forEach(warm)
  return sides
}
/**
 * Some of the band at once, in a hall that rings for longer: [who, which notes, from when on and
 * for how many seconds, how many decibels under the loudest]
 */
const played = (seconds, parts, { hall = 5, share = 0.8 } = {}) => {
  const layers = ({ play }) =>
    Object.fromEntries(
      parts.map(([inst, notes, at, long, level = 0, rough], i) => [
        `${inst} ${i}`,
        {
          ...{ level, hall: share, rough, cut: 28 },
          play: () => play[inst](4 * at, notes, 4 * long, 1, 0),
        },
      ]),
    )
  const steps = 4 * seconds
  const piece = { bpm: 60, steps, phrase: steps, hall, layers }
  return perform(piece, undefined, 3).mix
}
const each = (notes, f) => notes.map((m) => () => f(m))
const at = (seconds, parts, how) => () => played(seconds, parts, how)

const HALLS = {
  child: { hall: 3.5, share: 0.7 },
  hunter: { hall: 5, share: 0.6 },
  judge: { hall: 7, share: 0.9 },
  mother: { hall: 6.5, share: 1 },
}
const BAND = {
  patient: [
    ...each([59, 58, 62, 61], (m) => pianoKey(m, 9, 0.7)),
    ...each([35, 34], (m) => pianoKey(m, 9, 1)),
    ...each([73, 74], (m) => pianoKey(m, 2.5, 0.8)),
  ],
  child: [
    ...each([83, 86, 85, 78], (m) =>
      played(3, [["musicBox", m, 0, 3, 0, 0.5]], HALLS.child),
    ),
    // It falls over the accordion.
    at(4, [["accordion", [47, 48, 54], 0, 3, 0, 1.5]], HALLS.child),
    at(
      4,
      [
        ["accordion", [46, 52, 58], 0, 3, 0, 1.5],
        ["musicBox", [82, 88], 0.1, 3, -8],
      ],
      HALLS.child,
    ),
    ...each([95, 94], (m) =>
      played(
        1,
        [
          ["xylophone", m, 0, 0.5],
          ["musicBox", m, 0, 0.5, -4],
        ],
        HALLS.child,
      ),
    ),
  ],
  hunter: [
    ...each([47, 46, 50, 49], (m) =>
      played(
        5,
        [
          ["solo", m, 0, 5],
          ["horn", m, 1, 3.5, -10],
        ],
        HALLS.hunter,
      ),
    ),
    // The horns that one hunts with
    ...each([47, 46], (m) =>
      played(
        5,
        [
          ["horn", [m, m + 7], 0, 4],
          ["basses", [m - 12, m - 11], 0, 5, -3],
        ],
        HALLS.hunter,
      ),
    ),
    ...each([83, 86], (m) =>
      played(0.5, [["violinsShort", [m, m + 1, m + 2], 0, 0.5]], {
        ...{ hall: 3, share: 0.4 },
      }),
    ),
  ],
  judge: [
    ...each([47, 46, 50, 49], (m) =>
      played(8, [["churchBell", m, 0, 8]], HALLS.judge),
    ),
    ...each([35, 34], (m) =>
      played(
        8,
        [
          ["organ", [m, m + 12, m + 19], 0, 5],
          ["tuba", [m, m + 6], 0, 4, -3],
          ["churchBell", m + 12, 0, 8, -4],
        ],
        HALLS.judge,
      ),
    ),
    ...each([59, 58], (m) => played(4, [["churchBell", m, 0, 4]], HALLS.judge)),
  ],
  mother: [
    ...each([71, 70, 74, 73], (m) =>
      played(
        2,
        [
          ["choir", m, 0, 2],
          ["harp", m - 12, 0, 2, -9],
        ],
        HALLS.mother,
      ),
    ),
    ...[
      [47, 48],
      [46, 52, 53],
    ].map((notes) => at(4, [["choir", notes, 0, 3]], HALLS.mother)),
    ...each([83, 82], (m) => played(3, [["harp", m, 0, 3]], HALLS.mother)),
  ],
}
export const ALL = Object.keys(BAND)

/** One note of one of them, left and right, that dies away and is as loud as it may be */
export const noteOf = (who, note) => {
  const sides = BAND[who][NOTES.indexOf(note)]()
  const most = sides.reduce(
    (peak, side) => side.reduce((max, v) => Math.max(max, Math.abs(v)), peak),
    0,
  )
  return sides.map((side) =>
    Float64Array.from(
      side,
      (v, i) => ((v * PEAK) / most) * Math.min(1, (side.length - i) / SR),
    ),
  )
}
