import {
  callOut,
  perch,
  propUp,
  readInBed,
  sitUp,
  startle,
  wake,
} from "./bedPoses"
import {
  aghast,
  breatheIn,
  cross,
  dismay,
  jolt,
  letGo,
  onPhone,
  panic,
  puff,
  relief,
  scold,
  shiver,
  hide,
  cheer,
  sleepwalk,
  slump,
  smoke,
  talk,
  yowch,
} from "./feelings"
import { fillCup } from "./holding"
import {
  chop,
  dusterAt,
  feedAt,
  feedFire,
  fry,
  hammerAt,
  knifeAt,
  makeBed,
  mopAt,
  plunge,
  plungeBasin,
  plungerAt,
  plungerInBasinAt,
  refill,
  repair,
  scrub,
  sledgeAt,
  smash,
  stoop,
  sweep,
  type Tool,
} from "./jobPoses"
import { stand, type Moment } from "./limbs"
import {
  chant,
  onStool,
  readInSeat,
  sitBack,
  sitIn,
  work,
  workInSeat,
} from "./seatPoses"
import { drum, pourDrink, pullTap, shake, sipAtBar, sitAtBar } from "./barPoses"
import type { Stance } from "@/src/shared/render/stance"

/*
 * What people's bodies do about what they are doing. Each pose is a function of
 * the picture's time alone, and of how far a job is, so it looks the same to
 * everyone who plays.
 *
 * A new pose is one more entry in `POSES`. `?poses` shows it along with the rest.
 */

const POSES = {
  ...{ stand, talk, onPhone },
  // Jobs
  ...{
    scrub,
    plunge,
    plungeBasin,
    feedFire,
    sweep,
    repair,
    smash,
    makeBed,
    refill,
  },
  // Of the chef
  ...{ chop, fry, onStool },
  // Of Sally, who is old and smokes
  ...{ stoop, smoke },
  // Of guests at the coffee machine
  ...{ fillCup },
  // Of guests who walk in their sleep
  ...{ sleepwalk },
  // After running for too long
  ...{ puff },
  // Feelings
  ...{
    shiver,
    relief,
    dismay,
    panic,
    yowch,
    cross,
    slump,
    jolt,
    aghast,
    breatheIn,
    letGo,
    scold,
  },
  // Of friends at a surprise party
  ...{ hide, cheer },
  // In bed, and out of it
  ...{ wake, startle, callOut, propUp, sitUp, readInBed, perch },
  // At the desk of their room
  ...{ work },
  // In a seat in the lobby
  ...{ sitBack, readInSeat, workInSeat },
  // On both sides of the counter in the bar
  ...{ pullTap, pourDrink, shake, sitAtBar, drum, sipAtBar },
  // On the floor in front of the desk, until they get a room
  ...{ sitIn, chant },
} as const satisfies Record<string, (moment: Moment) => Stance>
export type PoseName = keyof typeof POSES
export const POSE_NAMES = Object.keys(POSES) as PoseName[]

export const poseAt = (pose: PoseName, moment: Moment): Stance =>
  POSES[pose](moment)

/** The tool that goes with a pose at some time, just where the hands of it are. */
const TOOLS: Partial<Record<PoseName, (moment: Moment) => Tool>> = {
  scrub: (moment) => ({ kind: "mop", ...mopAt(moment) }),
  plunge: (moment) => ({ kind: "plunger", ...plungerAt(moment) }),
  plungeBasin: (moment) => ({
    kind: "plunger",
    ...plungerInBasinAt(moment),
  }),
  feedFire: feedAt,
  sweep: (moment) => ({ kind: "duster", ...dusterAt(moment) }),
  repair: (moment) => ({ kind: "hammer", ...hammerAt(moment) }),
  chop: (moment) => ({ kind: "knife", ...knifeAt(moment) }),
  smash: (moment) => ({ kind: "sledge", ...sledgeAt(moment) }),
}

export const toolAt = (pose: PoseName, moment: Moment): Tool | null => {
  const tool = TOOLS[pose]?.(moment)
  if (!tool) return null
  const { kind, foot, grip, gives = 0, drops = [] } = tool
  return { kind, foot, grip, gives, drops }
}
