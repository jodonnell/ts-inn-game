import type { ARROWS, SIGNS } from "@/src/game/sim/spotter/clues"

/* What is painted out there, in strokes as an SVG has them, each in a box of 24 by 24. The pilot's desk shows the same. */

export const SIGN_MARKS: Readonly<Record<(typeof SIGNS)[number], string>> = {
  eye: "M2 12 Q12 2 22 12 Q12 22 2 12Z M9.5 12 A2.5 2.5 0 1 0 14.5 12 A2.5 2.5 0 1 0 9.5 12Z",
  moon: "M16 3 A10 10 0 1 0 20 18 A9 9 0 0 1 16 3Z",
  hook: "M14 2 V14 A5 5 0 1 1 4 14 L7 11",
  waves:
    "M3 6 Q8 0 12 6 T21 6 M3 12 Q8 6 12 12 T21 12 M3 18 Q8 12 12 18 T21 18",
  fork: "M12 22 V11 M5 3 V8 Q5 12 12 12 Q19 12 19 8 V3 M12 3 V12",
  star: "M12 2 V22 M3 7 L21 17 M21 7 L3 17",
}
export const ARROW_MARKS: Readonly<Record<(typeof ARROWS)[number], string>> = {
  up: "M12 21 V4 M5 11 L12 3 L19 11",
  right: "M3 12 H20 M13 5 L21 12 L13 19",
  down: "M12 3 V20 M5 13 L12 21 L19 13",
  left: "M21 12 H4 M11 5 L3 12 L11 19",
}
