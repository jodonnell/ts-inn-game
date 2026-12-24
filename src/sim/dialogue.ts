/*
 * What can be said, and what comes of it, without the words: src/ui/words.ts
 * has those for each language.
 */

import type { ItemId } from "./config"

/** Something a guest says. */
export type LineId =
  | "needsRoom"
  /** Said by the first guest, once told that their room is to be cleaned. */
  | "coldAndTired"
  /** Asked in short, by a guest who was left with no answer to the above. */
  | "needsRoomAgain"
  /** The same, by one whom nobody has answered for long: see personalities.ts. */
  | "needsRoomImpatient"
  | "needsRoomAngry"
  /** Called out to whoever passes by, by one like that. */
  | "callsOut"
  | "callsOutAngry"
  /** Said on their way out, by one who has waited for an answer too long. */
  | "givesUp"
  | "willWait"
  | "willWaitLonger"
  | "choosesMaster"
  | "turnedAway"
  | "assigned"
  | "reassigned"
  | "complaint"
  /** Said in short, by a guest who was left with no answer to the above. */
  | "complaintAgain"
  /** Said by one who was answered and waits for a key, when talked to again. */
  | "waitsForKey"
  /** By one who does, once others have got all the rooms. */
  | "asksForPromised"
  /** Asked by one who was answered while their room is made ready. */
  | "asksIfReady"
  | "willWaitUntilReady"
  | "willLookAgain"
  | "isBetter"
  | "settledIn"
  /** Said in place of those above by who comes in by day: see `asSaidBy` in talking.ts. */
  | "needsRoomToday"
  | "turnedAwayToday"
  | "assignedToday"
  | "reassignedToday"
  | "isBetterToday"
  | "settledInToday"
  /** The same for "turnedAway", if all rooms are taken. */
  | "turnedAwayFull"
  /** Shouted from bed by one whom a player has woken: see waking.ts. */
  | "getOut"
  /** The same by one who has been woken before. */
  | "getOutAgain"
  /** And by one who is still awake, as somebody is still there. */
  | "stillThere"
  /** Shouted from bed by one whom a singer has woken: see singing.ts. */
  | "triesToSleep"
  | "asksTheTime"
  /** Shouted by one who is up at a player who comes in: see intruding.ts. */
  | "whatAreYouDoing"
  | "comeBackLater"
  | "dontYouKnock"
  | "doYouMind"
  /** And by one like that, as somebody is still there. */
  | "getOutNow"
  | "whyStillHere"
  | "leaveMeAlone"
  /** Shouted by guests while the power is out: see outage.ts. */
  | "whoTurnedOffTheLights"
  | "cannotSeeMyHand"
  | "isTheDarkExtra"
  | "tryTheFuseBox"
  /** The same by one in their room, */
  | "stubbedMyToe"
  | "lickedMyFoot"
  | "wasOnLastPage"
  /** and by one who may have others around them. */
  | "whoseHandIsThis"
  | "wasNotMyCoffee"
  | "whoIsBreathingOnMe"
  /** Shouted by one who is surprised: see surprise.ts. */
  | "whatWasThat"
  | "leafInMyMouth"
  | "doorAgain"
  | "isThatAGoose"
  | "didItBite"
  | "lightAgain"
  /** Shouted by one whose toilet runs over: see pileUp.ts. */
  | "toiletRunsOver"
  | "waterEverywhere"
  | "bringAMop"
  /** Screamed by one with a mouse in their room, in the hallway: see panic.ts. */
  | "mouse"
  | "mouseIsHuge"
  | "mouseLookedAtMe"
  | "mouseOnMyFoot"
  /** The same to a player who presses at them, */
  | "getItOut"
  /** and as the mouse comes out to them. */
  | "mouseComes"
  | "sawMouse"
  /** Shouted by one whom the goose has bitten: see bitten.ts. */
  | "gooseBitMe"
  /** And said through their door once they are rid of it, and if that was at once. */
  | "mouseOut"
  | "mouseOutAtOnce"
  /** Said at the desk by one who checks out: see checkingOut.ts. */
  | "checksOut"
  /** The same in short, by one who was left with no answer. */
  | "checksOutAgain"
  /** Their goodbye, by how happy they are: see `replyOf` in talking.ts. */
  | "goodbyeHappy"
  | "goodbye"
  | "goodbyeUnhappy"
  /** Said as they go, by one whom nobody served as they checked out. */
  | "leavesKey"
  /** Said in passing, by how they feel: see passingBy.ts. */
  | "isMiserable"
  | "regretsComing"
  | "longsToLeave"
  | "asksToShutDoor"
  | "doorWasOpen"
  | "anybodyCouldWalkIn"
  | "saysHello"
  | "asksToPass"
  | "isNoBother"
  | "hums"
  | "humsAgain"
  /** The same, with a clue to what they are like: see clues.ts. */
  | "lovesMornings"
  | "upForHours"
  | "nightIsYoung"
  | "notTiredYet"
  | "yawns"
  | "nearlyAsleep"
  | "headHurts"
  | "isTooBright"
  | "dutyCalls"
  | "mustNotBeLate"
  | "doneForToday"
  | "putsFeetUp"
  | "muchToSee"
  | "forgetsHome"
  | "dressedToDance"
  | "dontWaitUp"
  | "couldDoWithCoffee"
  | "nobodyBeforeCoffee"
  | "hadToGetOut"
  | "stretchesLegs"
  /** Sung by one who comes home drunk, line after line: see singing.ts. */
  | "sings"
  | "singsOn"
  | "singsMore"
  | "singsGoodNight"
  /** And by one who begins again, once they were asked to keep it down. */
  | "singsSoftly"
  | "singsSoftlyOn"
  /** Said by them as a player asks that. */
  | "saysSorry"
  /** Grumbled by Sally, the maid, to a player who talks to her: see grumbling.ts. */
  | "ohMyBack"
  | "goesAsFastAsSheCan"
  | "youShouldSeeWhatTheyLeave"
  | "isOnHerBreak"
  | "fiveMoreMinutes"
  | "hasBusToCatch"
  | "willBeDirtyTomorrow"
  /** Said on the phone, from their room: see phone.ts. */
  | "asksForTowel"
  | "saysToiletBlocked"
  | "asksForCoffee"
  | "thanksOnPhone"
  /** Said in their room, as a player brings what they asked for: see towels.ts. */
  | "getsTowel"
  /** The same once it is late. */
  | "getsTowelLate"
  /** Said as a player has unblocked their toilet, in time or late: see toilets.ts. */
  | "toiletWorks"
  | "toiletWorksLate"
  /** Said as a player brings their coffee, in time or late: see cups.ts. */
  | "getsCoffee"
  | "getsCoffeeLate"
  /** Said as they come back to their room, made up or not: see makingUp.ts. */
  | "findsRoomMadeUp"
  | "findsRoomNotMadeUp"
  /** Said as they see something lie on the floor: see minding.ts. */
  | "isThatToLieThere"
  | "somebodyCouldTrip"
  | "doesNobodyTidy"
  /** Said in front of the empty coffee machine: see coffee.ts. */
  | "whatKindOfInn"
  | "machineIsEmpty"
  | "onlyWantedOne"
  /** And of a cup from it, now and then. */
  | "smellsGood"
  | "justWhatINeeded"
  /** Said by who has reserved a room, in the ending of the first day: see visit.ts and visitor.ts. */
  | "hasReservation"
  | "charmingPlace"
  | "noRush"
  | "helpsHimself"
  | "wontMind"
  | "getsTheKids"
  /** And as they leave with them in the morning: see morningAfter.ts. */
  | "sleptWell"
  /** Said by Sally at what those have left: see maid.ts. */
  | "whatDidIMiss"
  /** Cried as those run through the inn: see uproar.ts. */
  | "whatThe"
  | "whoseAreThese"
  | "askedForQuiet"
  | "thereAreMore"
  /** Said at their doors, by one after the other as those come past. */
  | "looksOut"
  | "looksOutToo"
  | "looksOutLast"
  /** Shouted at each other by those who want the same room: see quarrel.ts. */
  | "wantsMaster"
  | "wasHereFirst"
  | "noIWas"
  | "isWettest"
  | "toBackOfLine"
  | "stopShoving"
  | "heldDoorForYou"
  | "hasBadBack"
  | "overDeadBody"

/** Something a player can answer. */
export type ChoiceId =
  /** All that there is to say to the first guest: see firstGuest.ts. */
  | "cleanFirst"
  | "offerRoom5"
  /** Another room, once somebody has that one: see `roomToOffer` in talking.ts. */
  | "offerRoom"
  | "offerMaster"
  | "letThemChoose"
  | "noRoomTonight"
  | "getItReady"
  | "roomIsReady"
  | "offerOther"
  | "thankThem"
  /** To who has reserved a room: see visit.ts. */
  | "rightAway"
  | "welcomeIn"
  | "bringTowel"
  | "seeToIt"
  | "bringCoffee"
  | "onMyWay"
  /**
   * "I'll be right with you": it ends a talk while answers wait, and the guest
   * waits to be talked to. See `stepTalk` in talking.ts.
   */
  | "rightWithYou"
  /** It closes the report, and is no answer to anybody: see report.ts. */
  | PageChoiceId

/** What is done on the pages that come at the end of the day: see report.ts. */
export type PageChoiceId = "goOn" | "payMortgage" | "goodNight" | ItemId

/** Something kind that a player says with nothing else to do: see kindWords.ts. */
export type KindWordId =
  | "goodMorning"
  | "goodAfternoon"
  | "goodEvening"
  | "haveANiceDay"
  | "haveANiceEvening"
  | "sleepWell"
  /** To a guest who stays, */
  | "enjoyYourStay"
  /** and to one who leaves for good. */
  | "safeTravels"

/** What a player says to a guest who sings at night: see singing.ts. */
export type HushId = "keepItDown"

/**
 * What a player calls after a mouse that is out of the inn, at the wind, and once the
 * power has gone out: see mouseOut.ts, wind.ts and blackout.ts. The last is what they say
 * once the children have left: see morningAfter.ts.
 */
export type OwnWordId =
  "andStayOut" | "theDoor" | "andStayShut" | "theLights" | "neverAgain"

/**
 * What a player says of the goose: as it bites them, once they can go on, and as it is
 * out in the street with the front door open: see goose.ts.
 */
export type GooseWordId = "ouch" | "itFollowsMe" | "shutTheDoor"

/** All that a player can have over their head. */
export type SaidId = ChoiceId | KindWordId | HushId | OwnWordId | GooseWordId

/** What must be so for an answer to be there: see `isSo` in talking.ts. */
export type Condition =
  | "isReady"
  | "isNotReady"
  | "hasOther"
  | "room5IsFree"
  | "hasRoom"
  | "masterIsFree"
  | "mustStay"
  | "mayLeave"

export type Line = Readonly<{
  /**
   * The answers to pick from, in the order to show them, and the line each
   * leads to. A line without any ends the conversation when the player goes on.
   * Those with a condition are only there while it is so.
   */
  choices: readonly Readonly<{
    id: ChoiceId
    next: LineId
    when?: Condition
  }>[]
  /** What happens when the conversation ends on this line. */
  outcome?: "turnAway" | "letChoose" | "sendBack"
  /** The room they choose by saying it, by the name of its map. */
  chooses?: string
  /**
   * It is heard from further away, an alarm from further yet, and one or two lines
   * all over the inn: see `heardAt` in talking.ts.
   */
  isShouted?: true | "alarm" | "everywhere"
  /** It is screamed in a panic: its letters bounce up and down. */
  isPanicked?: true
  /** It is a tune, hummed and not spoken. */
  isHummed?: true
  /**
   * It is sung: which phrase of the tune it has, and whether it is sung softly. It
   * is heard far through the inn, also through shut doors.
   */
  sung?: Readonly<{ phrase: number; isSoft?: true }>
  /** It comes out of the phone at the front desk, and not from the guest. */
  isByPhone?: true
  /**
   * There is only one thing to say to it, so the player says that by themselves
   * once they have heard it, with nothing to pick.
   */
  answersItself?: true
}>

/** The guest room that is called so, by the name of its map. */
export const MASTER_BEDROOM = "room-1"
export const ROOM_5 = "room-5"

const NEEDS_ROOM: Line = {
  choices: [
    { id: "cleanFirst", next: "coldAndTired", when: "mustStay" },
    { id: "offerRoom5", next: "willWait", when: "room5IsFree" },
    { id: "offerRoom", next: "willWait", when: "hasRoom" },
    { id: "offerMaster", next: "willWaitLonger", when: "masterIsFree" },
    { id: "letThemChoose", next: "choosesMaster", when: "masterIsFree" },
    { id: "noRoomTonight", next: "turnedAway", when: "mayLeave" },
  ],
}

const COMPLAINT: Line = {
  choices: [
    { id: "roomIsReady", next: "willLookAgain", when: "isReady" },
    { id: "getItReady", next: "willWaitUntilReady", when: "isNotReady" },
    { id: "offerOther", next: "willWait", when: "hasOther" },
  ],
}

const CHECKS_OUT: Line = {
  choices: [{ id: "thankThem", next: "goodbye" }],
  answersItself: true,
}

/** Of a mouse, heard far through the hallway. */
const SCREAM = { choices: [], isShouted: "alarm", isPanicked: true } as const

const FLOOD: Line = { choices: [], isShouted: "everywhere", isPanicked: true }

export const DIALOGUE: Readonly<Record<LineId, Line>> = {
  needsRoom: NEEDS_ROOM,
  coldAndTired: { choices: [] },
  needsRoomAgain: NEEDS_ROOM,
  needsRoomImpatient: NEEDS_ROOM,
  needsRoomAngry: NEEDS_ROOM,
  callsOut: { choices: [] },
  callsOutAngry: { choices: [] },
  givesUp: { choices: [] },
  willWait: { choices: [] },
  willWaitLonger: { choices: [] },
  choosesMaster: { choices: [], outcome: "letChoose", chooses: MASTER_BEDROOM },
  turnedAway: { choices: [], outcome: "turnAway" },
  assigned: { choices: [] },
  reassigned: { choices: [] },
  complaint: COMPLAINT,
  complaintAgain: COMPLAINT,
  waitsForKey: { choices: [] },
  asksForPromised: NEEDS_ROOM,
  asksIfReady: COMPLAINT,
  willWaitUntilReady: { choices: [] },
  willLookAgain: { choices: [], outcome: "sendBack" },
  isBetter: { choices: [] },
  settledIn: { choices: [] },
  needsRoomToday: NEEDS_ROOM,
  turnedAwayToday: { choices: [], outcome: "turnAway" },
  assignedToday: { choices: [] },
  reassignedToday: { choices: [] },
  isBetterToday: { choices: [] },
  settledInToday: { choices: [] },
  turnedAwayFull: { choices: [], outcome: "turnAway" },
  getOut: { choices: [], isShouted: true },
  getOutAgain: { choices: [], isShouted: true },
  stillThere: { choices: [], isShouted: true },
  triesToSleep: { choices: [], isShouted: true },
  asksTheTime: { choices: [], isShouted: true },
  whatAreYouDoing: { choices: [], isShouted: true },
  comeBackLater: { choices: [], isShouted: true },
  dontYouKnock: { choices: [], isShouted: true },
  doYouMind: { choices: [], isShouted: true },
  getOutNow: { choices: [], isShouted: true },
  whyStillHere: { choices: [], isShouted: true },
  leaveMeAlone: { choices: [], isShouted: true },
  whoTurnedOffTheLights: { choices: [], isShouted: true },
  cannotSeeMyHand: { choices: [], isShouted: true },
  isTheDarkExtra: { choices: [], isShouted: true },
  tryTheFuseBox: { choices: [], isShouted: true },
  stubbedMyToe: { choices: [], isShouted: true },
  lickedMyFoot: { choices: [], isShouted: true },
  wasOnLastPage: { choices: [], isShouted: true },
  whoseHandIsThis: { choices: [], isShouted: true },
  wasNotMyCoffee: { choices: [], isShouted: true },
  whoIsBreathingOnMe: { choices: [], isShouted: true },
  whatWasThat: { choices: [], isShouted: true },
  leafInMyMouth: { choices: [], isShouted: true },
  doorAgain: { choices: [], isShouted: true },
  isThatAGoose: { choices: [], isShouted: true },
  didItBite: { choices: [], isShouted: true },
  lightAgain: { choices: [], isShouted: true },
  toiletRunsOver: FLOOD,
  waterEverywhere: FLOOD,
  bringAMop: FLOOD,
  mouse: SCREAM,
  mouseIsHuge: SCREAM,
  mouseLookedAtMe: SCREAM,
  mouseOnMyFoot: SCREAM,
  getItOut: SCREAM,
  mouseComes: SCREAM,
  sawMouse: { choices: [], isShouted: true, isPanicked: true },
  gooseBitMe: { choices: [], isShouted: true, isPanicked: true },
  mouseOut: { choices: [], isShouted: true },
  mouseOutAtOnce: { choices: [], isShouted: true },
  checksOut: CHECKS_OUT,
  checksOutAgain: CHECKS_OUT,
  goodbyeHappy: { choices: [] },
  goodbye: { choices: [] },
  goodbyeUnhappy: { choices: [] },
  leavesKey: { choices: [] },
  isMiserable: { choices: [] },
  regretsComing: { choices: [] },
  longsToLeave: { choices: [] },
  asksToShutDoor: { choices: [] },
  doorWasOpen: { choices: [] },
  anybodyCouldWalkIn: { choices: [] },
  saysHello: { choices: [] },
  asksToPass: { choices: [] },
  isNoBother: { choices: [] },
  hums: { choices: [], isHummed: true },
  humsAgain: { choices: [], isHummed: true },
  lovesMornings: { choices: [] },
  upForHours: { choices: [] },
  nightIsYoung: { choices: [] },
  notTiredYet: { choices: [] },
  yawns: { choices: [] },
  nearlyAsleep: { choices: [] },
  headHurts: { choices: [] },
  isTooBright: { choices: [] },
  dutyCalls: { choices: [] },
  mustNotBeLate: { choices: [] },
  doneForToday: { choices: [] },
  putsFeetUp: { choices: [] },
  muchToSee: { choices: [] },
  forgetsHome: { choices: [] },
  dressedToDance: { choices: [] },
  dontWaitUp: { choices: [] },
  couldDoWithCoffee: { choices: [] },
  nobodyBeforeCoffee: { choices: [] },
  hadToGetOut: { choices: [] },
  stretchesLegs: { choices: [] },
  sings: { choices: [], sung: { phrase: 0 } },
  singsOn: { choices: [], sung: { phrase: 1 } },
  singsMore: { choices: [], sung: { phrase: 2 } },
  singsGoodNight: { choices: [], sung: { phrase: 3 } },
  singsSoftly: { choices: [], sung: { phrase: 0, isSoft: true } },
  singsSoftlyOn: { choices: [], sung: { phrase: 3, isSoft: true } },
  saysSorry: { choices: [] },
  ohMyBack: { choices: [] },
  goesAsFastAsSheCan: { choices: [] },
  youShouldSeeWhatTheyLeave: { choices: [] },
  isOnHerBreak: { choices: [] },
  fiveMoreMinutes: { choices: [] },
  hasBusToCatch: { choices: [] },
  willBeDirtyTomorrow: { choices: [] },
  asksForTowel: {
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  asksForCoffee: {
    choices: [
      { id: "bringCoffee", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  saysToiletBlocked: {
    choices: [
      { id: "seeToIt", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  thanksOnPhone: { choices: [], isByPhone: true },
  getsTowel: { choices: [] },
  getsTowelLate: { choices: [] },
  toiletWorks: { choices: [] },
  toiletWorksLate: { choices: [] },
  getsCoffee: { choices: [] },
  getsCoffeeLate: { choices: [] },
  findsRoomMadeUp: { choices: [] },
  findsRoomNotMadeUp: { choices: [] },
  isThatToLieThere: { choices: [] },
  somebodyCouldTrip: { choices: [] },
  doesNobodyTidy: { choices: [] },
  whatKindOfInn: { choices: [] },
  machineIsEmpty: { choices: [] },
  onlyWantedOne: { choices: [] },
  smellsGood: { choices: [] },
  justWhatINeeded: { choices: [] },
  hasReservation: {
    choices: [
      { id: "rightAway", next: "noRush" },
      { id: "welcomeIn", next: "charmingPlace" },
    ],
  },
  charmingPlace: { choices: [] },
  noRush: { choices: [] },
  helpsHimself: { choices: [] },
  wontMind: { choices: [] },
  getsTheKids: { choices: [] },
  sleptWell: { choices: [] },
  // From the front door to behind the desk
  whatDidIMiss: { choices: [], isShouted: true },
  whatThe: { choices: [] },
  whoseAreThese: { choices: [] },
  askedForQuiet: { choices: [] },
  thereAreMore: { choices: [] },
  looksOut: { choices: [] },
  looksOutToo: { choices: [] },
  looksOutLast: { choices: [] },
  wantsMaster: { choices: [], isShouted: true },
  wasHereFirst: { choices: [], isShouted: true },
  noIWas: { choices: [], isShouted: true },
  isWettest: { choices: [], isShouted: true },
  toBackOfLine: { choices: [], isShouted: true },
  stopShoving: { choices: [], isShouted: true },
  heldDoorForYou: { choices: [], isShouted: true },
  hasBadBack: { choices: [], isShouted: true },
  overDeadBody: { choices: [], isShouted: true },
}

/**
 * How long each sentence of a line is, in characters, in the language whose
 * words for it take longest to say, so that every window has said it all by
 * the same step: see `sentenceSteps` in talking.ts. A complaint is as long as
 * the longest of what can be wrong, and a bill has three digits.
 * test/ui/words.test.ts checks them against words.ts.
 */
export const SENTENCE_LENGTHS: Readonly<Record<LineId, readonly number[]>> = {
  needsRoom: [29, 14, 33, 22],
  coldAndTired: [27, 25],
  needsRoomAgain: [27],
  needsRoomImpatient: [8, 30],
  needsRoomAngry: [8, 32, 31],
  callsOut: [9],
  callsOutAngry: [30],
  givesUp: [10, 25],
  willWait: [10, 27],
  willWaitLonger: [25, 19, 23],
  choosesMaster: [36, 22, 24, 23],
  turnedAway: [13, 17, 34],
  assigned: [22, 26, 28],
  reassigned: [31, 28, 16, 24],
  complaint: [35, 39, 33],
  complaintAgain: [28],
  waitsForKey: [26],
  asksForPromised: [35],
  asksIfReady: [29],
  willWaitUntilReady: [10, 14, 35],
  willLookAgain: [10, 35],
  isBetter: [19, 27, 23],
  settledIn: [43, 25],
  needsRoomToday: [28, 36, 32],
  turnedAwayToday: [14, 29],
  assignedToday: [22, 26, 24],
  reassignedToday: [31, 28, 16],
  isBetterToday: [19, 27],
  settledInToday: [24, 26],
  turnedAwayFull: [14, 12],
  getOut: [24],
  getOutAgain: [19],
  stillThere: [20],
  triesToSleep: [33],
  asksTheTime: [30],
  whatAreYouDoing: [29],
  comeBackLater: [32],
  dontYouKnock: [27],
  doYouMind: [16],
  getOutNow: [11],
  whyStillHere: [25],
  leaveMeAlone: [19],
  whoTurnedOffTheLights: [27],
  cannotSeeMyHand: [24],
  isTheDarkExtra: [31],
  tryTheFuseBox: [34],
  stubbedMyToe: [41],
  lickedMyFoot: [30],
  wasOnLastPage: [28],
  whoseHandIsThis: [25],
  wasNotMyCoffee: [23],
  whoIsBreathingOnMe: [31],
  whatWasThat: [28],
  leafInMyMouth: [27],
  doorAgain: [45],
  isThatAGoose: [20],
  didItBite: [39],
  lightAgain: [26],
  toiletRunsOver: [30],
  waterEverywhere: [34],
  bringAMop: [27],
  mouse: [14],
  mouseIsHuge: [14],
  mouseLookedAtMe: [16],
  mouseOnMyFoot: [21],
  getItOut: [23],
  mouseComes: [24],
  sawMouse: [17],
  gooseBitMe: [19, 35],
  mouseOut: [11, 19],
  mouseOutAtOnce: [23, 25],
  checksOut: [28, 42],
  checksOutAgain: [40],
  goodbyeHappy: [28, 8],
  goodbye: [10, 8],
  goodbyeUnhappy: [25, 6],
  leavesKey: [21, 42],
  isMiserable: [25],
  regretsComing: [37],
  longsToLeave: [32],
  asksToShutDoor: [38],
  doorWasOpen: [31],
  anybodyCouldWalkIn: [39],
  saysHello: [15],
  asksToPass: [12],
  isNoBother: [22],
  hums: [14, 25],
  humsAgain: [14, 25],
  lovesMornings: [25],
  upForHours: [23],
  nightIsYoung: [19],
  notTiredYet: [28],
  yawns: [26],
  nearlyAsleep: [31],
  headHurts: [14],
  isTooBright: [23],
  dutyCalls: [18],
  mustNotBeLate: [29],
  doneForToday: [20],
  putsFeetUp: [34],
  muchToSee: [32],
  forgetsHome: [31],
  dressedToDance: [29],
  dontWaitUp: [21],
  couldDoWithCoffee: [25],
  nobodyBeforeCoffee: [28],
  hadToGetOut: [34],
  stretchesLegs: [26],
  sings: [29, 29],
  singsOn: [28, 27],
  singsMore: [30, 32],
  singsGoodNight: [30, 28],
  singsSoftly: [30, 24],
  singsSoftlyOn: [32, 28],
  saysSorry: [14],
  ohMyBack: [15],
  goesAsFastAsSheCan: [36],
  youShouldSeeWhatTheyLeave: [38],
  isOnHerBreak: [28],
  fiveMoreMinutes: [20],
  hasBusToCatch: [24],
  willBeDirtyTomorrow: [35],
  asksForTowel: [31, 28],
  thanksOnPhone: [16, 12],
  getsTowel: [15, 19],
  getsTowelLate: [14, 26],
  saysToiletBlocked: [31, 35],
  toiletWorks: [19, 18],
  toiletWorksLate: [16, 24],
  asksForCoffee: [31, 25],
  getsCoffee: [13, 23],
  getsCoffeeLate: [15, 24],
  findsRoomMadeUp: [26],
  findsRoomNotMadeUp: [24],
  isThatToLieThere: [32],
  somebodyCouldTrip: [32],
  doesNobodyTidy: [25],
  whatKindOfInn: [13, 29],
  machineIsEmpty: [6, 16],
  onlyWantedOne: [33],
  smellsGood: [22],
  justWhatINeeded: [28],
  hasReservation: [44, 27],
  charmingPlace: [28],
  noRush: [22],
  helpsHimself: [26],
  wontMind: [21],
  getsTheKids: [34],
  sleptWell: [26, 20],
  whatDidIMiss: [19, 25],
  whatThe: [11],
  whoseAreThese: [17],
  askedForQuiet: [31],
  thereAreMore: [16],
  looksOut: [10],
  looksOutToo: [17],
  looksOutLast: [13],
  wantsMaster: [32],
  wasHereFirst: [19],
  noIWas: [12],
  isWettest: [31],
  toBackOfLine: [28],
  stopShoving: [19],
  heldDoorForYou: [25],
  hasBadBack: [26],
  overDeadBody: [26],
}
