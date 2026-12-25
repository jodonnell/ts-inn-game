/*
 * What can be said, and what comes of it, without the words: src/ui/words.ts
 * has those for each language.
 */

import type { WareId } from "./shop"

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
  /** The same by who comes in on a day without rain. */
  | "needsRoomByDay"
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
  /** By who has come by bus and needs a toilet, in turn as it goes on: see bus.ts. */
  | "busComesIn"
  | "busAsks"
  | "busFindsOne"
  | "busThanks"
  | "busBlocked"
  | "busStrays"
  | "busMissed"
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
  /** Of the portrait of the manager. */
  | "isThatYou"
  | "eyesFollowMe"
  | "whatDidItCost"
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
  /** The same on a morning on which the garbage truck is still to come. */
  | "isGarbageDay"
  /** The first thing she says to a player once she works full days, and short ones again. */
  | "worksFullDays"
  | "worksShortDays"
  /** The same once she may drink coffee, and may no more, and as she finds none: see pickMeUp.ts. */
  | "chewsGum"
  | "losesGum"
  | "gumSticks"
  | "gumIsNoCigarette"
  | "mayHaveCoffee"
  | "losesCoffee"
  | "noCoffeeNoHurry"
  | "wontMakeAny"
  /** Said on the phone, from their room: see phone.ts. */
  | "asksForTowel"
  | "saysToiletBlocked"
  | "asksForCoffee"
  | "saysBinIsFull"
  | "saysCobweb"
  | "asksForSheets"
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
  /** Said once their bin has been emptied, in time or late: see roomWishes.ts. */
  | "getsBinEmptied"
  | "getsBinEmptiedLate"
  /** The same of the cobweb over their bed. */
  | "getsCobwebSwept"
  | "getsCobwebSweptLate"
  /** Said as a player brings clean sheets, in time or late: see linen.ts. */
  | "getsSheets"
  | "getsSheetsLate"
  /** Said as they come back to their room, made up or not: see makingUp.ts. */
  | "findsRoomMadeUp"
  | "findsRoomNotMadeUp"
  /** Said as they see something lie on the floor: see minding.ts. */
  /** In front of the vending machine: see snacks.ts. */
  | "buysSnack"
  | "isThatToLieThere"
  | "somebodyCouldTrip"
  | "doesNobodyTidy"
  /** Said as that is luggage of somebody else, in their room. */
  | "notMyLuggage"
  /** Said while they wait for theirs, more and more rudely: see awaiting.ts. */
  | "wantsLuggage"
  | "wantsLuggageStill"
  | "wantsLuggageNow"
  /** And once it is there, soon, in time or late. */
  | "getsLuggageSoon"
  | "getsLuggage"
  | "getsLuggageLate"
  /** Said on their last day, for it to be brought down, and once it is. */
  | "asksLuggageDown"
  | "asksLuggageDownAgain"
  | "getsLuggageDown"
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
  /** Said by the friends who come for a surprise party: see surpriseParty.ts. */
  | "itsABirthday"
  | "needsToHide"
  | "lightsMustGo"
  | "whereDoIHide"
  | "cantStayDown"
  | "lightsAreOn"
  | "stopBreathing"
  | "surprise"
  | "forYourTrouble"
  | "surpriseAnyway"
  | "wrongWeek"
  /** And by the guest whom it is for, as they set off, */
  | "goesDown"
  /** as a player stalls them, */
  | "likesCarpet"
  | "likesCabinets"
  | "seesAWall"
  /** and as they come in, if it works or not. */
  | "isSurprised"
  | "sawItAll"
  /** Said by Sally at what those have left: see maid.ts. */
  | "whatDidIMiss"
  /** Said by who asks for a wedding in the lobby: see weddingParty.ts. */
  | "weddingAsks"
  | "weddingSeat"
  | "weddingMud"
  | "weddingFire"
  | "weddingCoffee"
  | "weddingNotReady"
  | "weddingBegins"
  | "weddingRing"
  | "weddingWed"
  | "weddingRuined"
  /** Cried as those run through the inn: see uproar.ts. */
  /** Said by those who nap in the lobby: see naps.ts. */
  | "napArrives"
  | "napRun"
  | "napDoor"
  | "napPhone"
  | "napBell"
  | "napShout"
  | "napTread"
  | "napThanks"
  | "napNoPay"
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
  /** Between two who only speak to each other through players: see messages.ts. */
  | "tellsOfMap"
  | "tellsOfLake"
  | "tellsOfShouting"
  | "tellsOfSandwich"
  | "tellsOfGettingLost"
  | "tellsOfSeat"
  | "asksAboutMap"
  | "asksAboutLake"
  | "asksAboutShouting"
  | "asksAboutSandwich"
  | "asksAboutGettingLost"
  | "asksAboutSeat"
  | "wontSpeakFirst"
  | "warmsToIt"
  | "takesItBadly"
  | "wantsMessenger"
  | "wantsToHear"
  | "makesUp"
  | "makesUpToo"
  | "hadEnough"
  | "hadEnoughToo"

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
  | "bringSheets"
  | "onMyWay"
  /** What one of two who aren't speaking has said, or nearly: see messages.ts. */
  | "mapRightWayUp"
  | "mapUpsideDown"
  | "cannotReadMaps"
  | "lakeTwice"
  | "lakeAgain"
  | "intoTheLake"
  | "shoutedAtMap"
  | "wouldShoutAgain"
  | "shoutedAtYou"
  | "sandwichForBoth"
  | "ateBothHalves"
  | "owesSandwich"
  | "lostWithYou"
  | "getLost"
  | "lostTheCar"
  | "keptYouSeat"
  | "keepsTheSeat"
  | "sitElsewhere"
  /**
   * "I'll be right with you": it ends a talk while answers wait, and the guest
   * waits to be talked to. See `stepTalk` in talking.ts.
   */
  | "rightWithYou"
  /** It closes the report, and is no answer to anybody: see report.ts. */
  | PageChoiceId

/** What is done on the pages that come at the end of the day: see report.ts. */
export type PageChoiceId = "goOn" | "payMortgage" | "goodNight" | WareId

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
 * power has gone out: see mouseOut.ts, wind.ts and blackout.ts. The first is for the garbage
 * truck, see garbage.ts, and the last is what they say
 * once the children have left: see morningAfter.ts.
 */
export type OwnWordId =
  | "waitOneMore"
  | "andStayOut"
  | "theDoor"
  | "andStayShut"
  | "theLights"
  | "neverAgain"

/**
 * What a player says of the goose: as it bites them, once they can go on, and as it is
 * out in the street with the front door open: see goose.ts.
 */
export type GooseWordId = "ouch" | "itFollowsMe" | "shutTheDoor"

/** What a player says to a guest who is to be surprised: see surpriseParty.ts. */
export type StallId = "seenTheCarpet" | "seenTheCabinets" | "seenTheWall"

/** All that a player can have over their head. */
export type SaidId =
  ChoiceId | KindWordId | HushId | OwnWordId | GooseWordId | StallId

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
   * How long each sentence of it is, in characters, in the language whose words for it
   * take longest to say, so that every window has said it all by the same step: see
   * `sentenceSteps` in talking.ts. A complaint is as long as the longest of what can be
   * wrong, and a bill has three digits. test/ui/words.test.ts checks them against words.ts.
   */
  sentences: readonly number[]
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
  outcome?:
    | "turnAway"
    | "letChoose"
    | "sendBack"
    | "tookMessage"
    | "comesCloser"
    | "takesOffence"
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
  /**
   * It asks for what another guest has said: see messages.ts. It can't be put off, and
   * nothing comes of it to be left with no answer.
   */
  isMessage?: true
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

/** A line but for its sentences. */
type Answered = Omit<Line, "sentences">

const NEEDS_ROOM: Answered = {
  choices: [
    { id: "cleanFirst", next: "coldAndTired", when: "mustStay" },
    { id: "offerRoom5", next: "willWait", when: "room5IsFree" },
    { id: "offerRoom", next: "willWait", when: "hasRoom" },
    { id: "offerMaster", next: "willWaitLonger", when: "masterIsFree" },
    { id: "letThemChoose", next: "choosesMaster", when: "masterIsFree" },
    { id: "noRoomTonight", next: "turnedAway", when: "mayLeave" },
  ],
}

const COMPLAINT: Answered = {
  choices: [
    { id: "roomIsReady", next: "willLookAgain", when: "isReady" },
    { id: "getItReady", next: "willWaitUntilReady", when: "isNotReady" },
    { id: "offerOther", next: "willWait", when: "hasOther" },
  ],
}

const CHECKS_OUT: Answered = {
  choices: [{ id: "thankThem", next: "goodbye" }],
  answersItself: true,
}

/*
 * Lines with nothing to answer, by how long their sentences are.
 */

const plain = (...sentences: readonly number[]): Line => ({
  sentences,
  choices: [],
})

const shouted = (...sentences: readonly number[]): Line => ({
  ...plain(...sentences),
  isShouted: true,
})

/** Of a mouse, heard far through the hallway. */
const screamed = (...sentences: readonly number[]): Line => ({
  ...plain(...sentences),
  ...{ isShouted: "alarm", isPanicked: true },
})

/** Of a flood, heard all over the inn. */
const criedOut = (...sentences: readonly number[]): Line => ({
  ...plain(...sentences),
  ...{ isShouted: "everywhere", isPanicked: true },
})

export const DIALOGUE: Readonly<Record<LineId, Line>> = {
  needsRoom: { ...NEEDS_ROOM, sentences: [29, 14, 33, 22] },
  coldAndTired: plain(27, 25),
  needsRoomAgain: { ...NEEDS_ROOM, sentences: [27] },
  needsRoomImpatient: { ...NEEDS_ROOM, sentences: [8, 30] },
  needsRoomAngry: { ...NEEDS_ROOM, sentences: [8, 32, 31] },
  callsOut: plain(9),
  callsOutAngry: plain(30),
  givesUp: plain(10, 25),
  willWait: plain(10, 27),
  willWaitLonger: plain(25, 19, 23),
  choosesMaster: {
    ...plain(36, 22, 24, 23),
    outcome: "letChoose",
    chooses: MASTER_BEDROOM,
  },
  turnedAway: { ...plain(13, 17, 34), outcome: "turnAway" },
  assigned: plain(22, 26, 28),
  reassigned: plain(31, 28, 16, 24),
  complaint: { ...COMPLAINT, sentences: [35, 39, 33] },
  complaintAgain: { ...COMPLAINT, sentences: [28] },
  waitsForKey: plain(26),
  asksForPromised: { ...NEEDS_ROOM, sentences: [35] },
  asksIfReady: { ...COMPLAINT, sentences: [29] },
  willWaitUntilReady: plain(10, 14, 35),
  willLookAgain: { ...plain(10, 35), outcome: "sendBack" },
  isBetter: plain(19, 27, 23),
  settledIn: plain(43, 25),
  needsRoomToday: { ...NEEDS_ROOM, sentences: [28, 36, 32] },
  needsRoomByDay: { ...NEEDS_ROOM, sentences: [9, 31] },
  turnedAwayToday: { ...plain(14, 29), outcome: "turnAway" },
  assignedToday: plain(22, 26, 24),
  reassignedToday: plain(31, 28, 16),
  isBetterToday: plain(19, 27),
  settledInToday: plain(24, 26),
  turnedAwayFull: { ...plain(14, 12), outcome: "turnAway" },
  getOut: shouted(24),
  getOutAgain: shouted(19),
  stillThere: shouted(20),
  triesToSleep: shouted(33),
  asksTheTime: shouted(30),
  whatAreYouDoing: shouted(29),
  comeBackLater: shouted(32),
  dontYouKnock: shouted(27),
  doYouMind: shouted(16),
  getOutNow: shouted(11),
  whyStillHere: shouted(25),
  leaveMeAlone: shouted(19),
  whoTurnedOffTheLights: shouted(27),
  cannotSeeMyHand: shouted(24),
  isTheDarkExtra: shouted(31),
  tryTheFuseBox: shouted(34),
  stubbedMyToe: shouted(41),
  lickedMyFoot: shouted(30),
  wasOnLastPage: shouted(28),
  whoseHandIsThis: shouted(25),
  wasNotMyCoffee: shouted(23),
  whoIsBreathingOnMe: shouted(31),
  whatWasThat: shouted(28),
  leafInMyMouth: shouted(27),
  doorAgain: shouted(45),
  isThatAGoose: shouted(20),
  didItBite: shouted(39),
  lightAgain: shouted(26),
  toiletRunsOver: criedOut(30),
  waterEverywhere: criedOut(34),
  bringAMop: criedOut(27),
  mouse: screamed(14),
  mouseIsHuge: screamed(14),
  mouseLookedAtMe: screamed(16),
  mouseOnMyFoot: screamed(21),
  getItOut: screamed(23),
  busComesIn: criedOut(29, 24),
  busAsks: shouted(33),
  busFindsOne: shouted(32),
  busThanks: plain(26),
  busBlocked: plain(34),
  busStrays: shouted(21),
  busMissed: shouted(24),
  mouseComes: screamed(24),
  sawMouse: { ...plain(17), isShouted: true, isPanicked: true },
  gooseBitMe: { ...plain(19, 35), isShouted: true, isPanicked: true },
  mouseOut: shouted(11, 19),
  mouseOutAtOnce: shouted(23, 25),
  checksOut: { ...CHECKS_OUT, sentences: [28, 42] },
  checksOutAgain: { ...CHECKS_OUT, sentences: [40] },
  goodbyeHappy: plain(28, 8),
  goodbye: plain(10, 8),
  goodbyeUnhappy: plain(25, 6),
  leavesKey: plain(21, 42),
  isMiserable: plain(25),
  regretsComing: plain(37),
  longsToLeave: plain(32),
  asksToShutDoor: plain(38),
  doorWasOpen: plain(31),
  anybodyCouldWalkIn: plain(39),
  saysHello: plain(15),
  asksToPass: plain(12),
  isNoBother: plain(22),
  isThatYou: plain(27),
  eyesFollowMe: plain(23),
  whatDidItCost: plain(25),
  hums: { ...plain(14, 25), isHummed: true },
  humsAgain: { ...plain(14, 25), isHummed: true },
  lovesMornings: plain(25),
  upForHours: plain(23),
  nightIsYoung: plain(19),
  notTiredYet: plain(28),
  yawns: plain(26),
  nearlyAsleep: plain(31),
  headHurts: plain(14),
  isTooBright: plain(23),
  dutyCalls: plain(18),
  mustNotBeLate: plain(29),
  doneForToday: plain(20),
  putsFeetUp: plain(34),
  muchToSee: plain(32),
  forgetsHome: plain(31),
  dressedToDance: plain(29),
  dontWaitUp: plain(21),
  couldDoWithCoffee: plain(25),
  nobodyBeforeCoffee: plain(28),
  hadToGetOut: plain(34),
  stretchesLegs: plain(26),
  sings: { ...plain(29, 29), sung: { phrase: 0 } },
  singsOn: { ...plain(28, 27), sung: { phrase: 1 } },
  singsMore: { ...plain(30, 32), sung: { phrase: 2 } },
  singsGoodNight: { ...plain(30, 28), sung: { phrase: 3 } },
  singsSoftly: { ...plain(30, 24), sung: { phrase: 0, isSoft: true } },
  singsSoftlyOn: { ...plain(32, 28), sung: { phrase: 3, isSoft: true } },
  saysSorry: plain(14),
  ohMyBack: plain(15),
  goesAsFastAsSheCan: plain(36),
  youShouldSeeWhatTheyLeave: plain(38),
  isOnHerBreak: plain(28),
  fiveMoreMinutes: plain(20),
  hasBusToCatch: plain(24),
  willBeDirtyTomorrow: plain(35),
  isGarbageDay: plain(22, 23),
  // From the front door to behind the desk too
  worksFullDays: shouted(31, 30, 26),
  worksShortDays: shouted(31, 40, 29),
  chewsGum: shouted(27, 32),
  losesGum: shouted(26, 30),
  gumSticks: plain(35),
  gumIsNoCigarette: plain(27),
  mayHaveCoffee: shouted(33, 32, 21),
  losesCoffee: shouted(28, 32, 32),
  noCoffeeNoHurry: shouted(29),
  wontMakeAny: shouted(20, 32),
  asksForTowel: {
    sentences: [31, 28],
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  asksForCoffee: {
    sentences: [31, 25],
    choices: [
      { id: "bringCoffee", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  saysToiletBlocked: {
    sentences: [31, 35],
    choices: [
      { id: "seeToIt", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  saysBinIsFull: {
    sentences: [31, 30],
    choices: [
      { id: "seeToIt", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  saysCobweb: {
    sentences: [31, 31, 20],
    choices: [
      { id: "seeToIt", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  asksForSheets: {
    sentences: [31, 24, 12],
    choices: [
      { id: "bringSheets", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  thanksOnPhone: { ...plain(16, 12), isByPhone: true },
  getsTowel: plain(15, 19),
  getsTowelLate: plain(14, 26),
  toiletWorks: plain(19, 18),
  toiletWorksLate: plain(16, 24),
  getsCoffee: plain(13, 23),
  getsCoffeeLate: plain(15, 24),
  getsBinEmptied: plain(17, 19),
  getsBinEmptiedLate: plain(16, 26),
  getsCobwebSwept: plain(16, 18),
  getsCobwebSweptLate: plain(14, 35),
  getsSheets: plain(21, 24),
  getsSheetsLate: plain(16, 30),
  findsRoomMadeUp: plain(26),
  findsRoomNotMadeUp: plain(24),
  buysSnack: plain(15),
  isThatToLieThere: plain(32),
  somebodyCouldTrip: plain(32),
  doesNobodyTidy: plain(25),
  notMyLuggage: plain(23),
  wantsLuggage: plain(24),
  wantsLuggageStill: plain(17, 24),
  wantsLuggageNow: shouted(13, 16),
  getsLuggageSoon: plain(25, 19),
  getsLuggage: plain(15, 10),
  getsLuggageLate: plain(15, 30),
  asksLuggageDown: plain(36),
  asksLuggageDownAgain: plain(37),
  getsLuggageDown: plain(20, 16),
  whatKindOfInn: plain(13, 29),
  machineIsEmpty: plain(6, 16),
  onlyWantedOne: plain(33),
  smellsGood: plain(22),
  justWhatINeeded: plain(28),
  hasReservation: {
    sentences: [44, 27],
    choices: [
      { id: "rightAway", next: "noRush" },
      { id: "welcomeIn", next: "charmingPlace" },
    ],
  },
  charmingPlace: plain(28),
  noRush: plain(22),
  helpsHimself: plain(26),
  wontMind: plain(21),
  getsTheKids: plain(34),
  sleptWell: plain(26, 20),
  itsABirthday: plain(42),
  needsToHide: plain(27, 24),
  lightsMustGo: plain(10, 32),
  whereDoIHide: plain(25),
  cantStayDown: plain(39),
  lightsAreOn: plain(30, 29),
  stopBreathing: plain(25),
  surprise: shouted(14),
  forYourTrouble: shouted(16, 29),
  surpriseAnyway: plain(11),
  wrongWeek: plain(30),
  goesDown: { ...plain(29), isShouted: "everywhere" },
  likesCarpet: plain(35),
  likesCabinets: plain(14, 20),
  seesAWall: plain(15, 26),
  isSurprised: shouted(21, 24),
  sawItAll: plain(3, 30),
  // From the front door to behind the desk
  whatDidIMiss: shouted(19, 25),
  napArrives: plain(30, 21),
  napRun: plain(16),
  napDoor: plain(12),
  napPhone: plain(24),
  napBell: plain(25),
  napShout: plain(24),
  napTread: plain(17),
  napThanks: plain(25, 18),
  napNoPay: plain(27, 22),
  weddingAsks: plain(22, 22, 33),
  weddingSeat: plain(20),
  weddingMud: plain(30),
  weddingFire: plain(34),
  weddingCoffee: plain(24),
  weddingNotReady: plain(19, 22),
  weddingBegins: plain(18, 22),
  weddingRing: plain(9, 24),
  weddingWed: plain(12, 18),
  weddingRuined: plain(12, 26),
  whatThe: plain(11),
  whoseAreThese: plain(17),
  askedForQuiet: plain(31),
  thereAreMore: plain(16),
  looksOut: plain(10),
  looksOutToo: plain(17),
  looksOutLast: plain(13),
  wantsMaster: shouted(32),
  wasHereFirst: shouted(19),
  noIWas: shouted(12),
  isWettest: shouted(31),
  toBackOfLine: shouted(28),
  stopShoving: shouted(19),
  heldDoorForYou: shouted(25),
  hasBadBack: shouted(26),
  overDeadBody: shouted(26),
  tellsOfMap: { ...plain(28, 32), outcome: "tookMessage" },
  tellsOfLake: { ...plain(31, 31), outcome: "tookMessage" },
  tellsOfShouting: { ...plain(27, 31), outcome: "tookMessage" },
  tellsOfSandwich: { ...plain(32, 30), outcome: "tookMessage" },
  tellsOfGettingLost: { ...plain(30, 29), outcome: "tookMessage" },
  tellsOfSeat: { ...plain(21, 32), outcome: "tookMessage" },
  asksAboutMap: {
    sentences: [24],
    choices: [
      { id: "mapRightWayUp", next: "warmsToIt" },
      { id: "mapUpsideDown", next: "takesItBadly" },
      { id: "cannotReadMaps", next: "takesItBadly" },
    ],
    isMessage: true,
  },
  asksAboutLake: {
    sentences: [20],
    choices: [
      { id: "lakeAgain", next: "takesItBadly" },
      { id: "lakeTwice", next: "warmsToIt" },
      { id: "intoTheLake", next: "takesItBadly" },
    ],
    isMessage: true,
  },
  asksAboutShouting: {
    sentences: [35],
    choices: [
      { id: "wouldShoutAgain", next: "takesItBadly" },
      { id: "shoutedAtYou", next: "takesItBadly" },
      { id: "shoutedAtMap", next: "warmsToIt" },
    ],
    isMessage: true,
  },
  asksAboutSandwich: {
    sentences: [37],
    choices: [
      { id: "ateBothHalves", next: "takesItBadly" },
      { id: "sandwichForBoth", next: "warmsToIt" },
      { id: "owesSandwich", next: "takesItBadly" },
    ],
    isMessage: true,
  },
  asksAboutGettingLost: {
    sentences: [21],
    choices: [
      { id: "getLost", next: "takesItBadly" },
      { id: "lostTheCar", next: "takesItBadly" },
      { id: "lostWithYou", next: "warmsToIt" },
    ],
    isMessage: true,
  },
  asksAboutSeat: {
    sentences: [21],
    choices: [
      { id: "keptYouSeat", next: "warmsToIt" },
      { id: "keepsTheSeat", next: "takesItBadly" },
      { id: "sitElsewhere", next: "takesItBadly" },
    ],
    isMessage: true,
  },
  wontSpeakFirst: plain(16, 26),
  warmsToIt: { ...plain(24, 4), outcome: "comesCloser" },
  takesItBadly: { ...plain(20, 8), outcome: "takesOffence" },
  wantsMessenger: plain(30),
  wantsToHear: plain(35),
  makesUp: plain(19, 17),
  makesUpToo: plain(32, 20),
  hadEnough: plain(25),
  hadEnoughToo: plain(29),
}
