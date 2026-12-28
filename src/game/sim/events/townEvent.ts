import type { Config } from "@/src/sim/config"
import type { LaterEvent } from "@/src/sim/pickEvents"
import type { Player } from "@/src/sim/state"
import type { Place, World } from "@/src/sim/world"
import type { WholeState } from "../state"
import type { EventLineId } from "./lines"
import type { EventTalk } from "./state"

/** Somebody of an event who has something to say, and where one hears it. */
export type Talker = Readonly<{
  who: string
  line: EventLineId
  place: Place
  /** It goes before all else that E does there, and not after it. */
  isNews: boolean
}>

/** Something that only a game with a town has, or that comes there too: what there is to say of it. */
export type TownEvent = Omit<LaterEvent, "start"> &
  Readonly<{
    /** Whether there is what it needs as this day begins. It is missing if it needs nothing. */
    may?: (state: WholeState, day: number) => boolean
    /** Whether that day has to have it, and nothing else. It is missing if none ever has. */
    must?: (state: WholeState, day: number) => boolean
    /** The state as it begins, at the end of a step. It sees to its own end. */
    start: (world: World, state: WholeState, config: Config) => WholeState
    /** What goes on of it in a step of the inn, or in `many` while all sleep. */
    step?: (
      world: World,
      state: WholeState,
      many: number,
      config: Config,
    ) => WholeState
    /** The state once this player has picked up what there is of it, or null if they can't. */
    pickedUp?: (
      world: World,
      state: WholeState,
      player: Pick<Player, "place">,
      config: Config,
    ) => WholeState | null
    talkers?: (
      world: World,
      state: WholeState,
      config: Config,
      /** To whom they would say it. */
      playerId: string,
    ) => readonly Talker[]
    /** What comes of it that a player has heard something to its end. */
    heardOut?: (
      world: World,
      state: WholeState,
      talk: EventTalk,
      playerId: string,
      config: Config,
    ) => WholeState
    /** The same of one who has walked off before that. */
    walkedOff?: (
      world: World,
      state: WholeState,
      talk: EventTalk,
      config: Config,
    ) => WholeState
  }>
