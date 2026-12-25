/*
 * What can be said, and what comes of it, without the words: src/ui/words.ts
 * has those for each language.
 */

import type { QuestionId } from "./plumberTalk"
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
  /** Said in place of others by Percy Vale, the magician: see named.ts. */
  | "percyArrives"
  | "percyGetsKey"
  | "percySettlesIn"
  | "percyLeaves"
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
  /** And by one whom an alarm clock has: see alarms.ts. */
  | "stopThatClock"
  | "howManyClocks"
  /** Said by Kevin Strand, whose clocks those are, as one goes off, */
  | "wasOnlyTheDemo"
  | "isAFeature"
  /** as he asks for a room, once he has it, and as he goes. */
  | "needsRoomForClocks"
  | "settledInWithClocks"
  | "leavesOneClock"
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
  | "knowsMyWalk"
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
  /** The same of one that came for the rubbish: see rubbishMouse.ts. */
  | "mouseHasNapkin"
  | "mouseInMyBin"
  /** and said through their door the evening before. */
  | "binRustles"
  /** The same to a player who presses at them, */
  | "getItOut"
  /** and as the mouse comes out to them. */
  | "mouseComes"
  | "sawMouse"
  /** Of bees in their room, and of one that has stung them: see beeScare.ts. */
  | "beesInMyRoom"
  | "beesStungMe"
  | "sawRaccoon"
  /** Cried by Percy Vale after his mouse, who is out: see trevor.ts. */
  | "trevorIsOut"
  | "notTheLady"
  | "wearsABowTie"
  /** The same to a player who presses at him, */
  | "trevorFollows"
  /** and once he has him back, unharmed or chased in, or never will. */
  | "trevorIsHome"
  | "trevorWasChased"
  | "trevorIsGone"
  /** Said by one with the hiccups, and as somebody creeps up or helps: see hiccups.ts. */
  | "hiccups"
  | "hiccupsAskForScare"
  | "hiccupsWatchDoor"
  | "sawYouCreep"
  | "drinksWater"
  | "scaredOutOfThem"
  /** Shouted by who hears the bell of the desk that is stuck: see stuckBellHeard.ts. */
  | "whoIsRinging"
  | "inEveryTooth"
  | "answerThatBell"
  /** Shouted by one whom the goose has bitten: see bitten.ts. */
  | "gooseBitMe"
  /** By one who has slipped on an egg: see slipping.ts. */
  | "slippedOnEgg"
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
  /** Shouted by one who won't leave: see wontLeave.ts. */
  | "wontLeave"
  /** Said by them, by what they would leave for, */
  | "holdsOutForCoffee"
  | "holdsOutForTowel"
  /** to who pays them to go, or lets them stay, */
  | "takesThePay"
  | "inNoHurry"
  /** and as they go for what they love, without their sheets, or by themselves. */
  | "goesHappily"
  | "sheetsAreGone"
  | "givesIn"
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
  | "mindsNotebook"
  | "asksSpelling"
  /** Said by a secret reviewer whom something has bothered: see reviewer.ts. */
  | "notesIt"
  /** Sung by one who comes home drunk, line after line: see singing.ts. */
  | "sings"
  | "singsOn"
  | "singsMore"
  | "singsGoodNight"
  /** And by one who begins again, once they were asked to keep it down. */
  | "singsSoftly"
  | "singsSoftlyOn"
  /** Sung by the choir in the lobby, line after line: see choir.ts. */
  | "choirBegins"
  | "choirGoesOn"
  | "choirSwells"
  | "choirEnds"
  /** The same as they leave, out in the street, and what they say if it went badly. */
  | "choirThanks"
  | "choirSulks"
  /** Said by them as a player asks that. */
  | "saysSorry"
  /** By who has vanished, asleep, as they are found, and with their taxi gone: see vanished.ts. */
  | "snoresInWardrobe"
  | "snoresInBath"
  | "snoresInCart"
  | "snoresBehindSettee"
  | "snoresInCoats"
  | "snoresInYourBed"
  | "taxiNow"
  | "taxiGone"
  /** Grumbled by Sally, the maid, to a player who talks to her: see grumbling.ts. */
  | "ohMyBack"
  | "goesAsFastAsSheCan"
  | "youShouldSeeWhatTheyLeave"
  | "isOnHerBreak"
  | "fiveMoreMinutes"
  | "hasBusToCatch"
  | "willBeDirtyTomorrow"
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
  /** The same as Lyle is hired and as he is let go, and all that morning: see handyman.ts. */
  | "hiredLyle"
  | "gotRidOfLyle"
  | "toldYouSo"
  | "hearsNoLyle"
  | "wouldHaveSatAbout"
  /** Said by Sally to Lyle, */
  | "seesLyle"
  | "isThatWork"
  | "missedOne"
  | "stillFirstJob"
  | "walksAroundIt"
  /** and by Lyle to her: see feud.ts. */
  | "isAPleasure"
  | "isCalledFloor"
  | "leftItForHer"
  | "stillFirstRoom"
  | "justFixedThat"
  /** Said by the valuer whom the bank sends: see valuer.ts. */
  | "comesFromBank"
  | "listsThat"
  | "listsMore"
  | "findsNoMoneyFunny"
  | "likesATour"
  | "goesOnAlone"
  | "bankWillBeGlad"
  | "findsNothingHere"
  /** Said by the health inspector as they come, and as they write something down: see inspector.ts. */
  | "inspectorComes"
  | "notesMouse"
  | "notesBin"
  | "notesMud"
  | "notesLitter"
  | "notesWeb"
  | "notesBoard"
  /** As a player holds them up, and once that works no more: see stalling.ts. */
  | "inspectorChats"
  | "inspectorChatsOn"
  | "inspectorDrinks"
  | "inspectorSeesThrough"
  | "inspectorHadCoffee"
  /** And at the end, whether the inn has passed. */
  | "inspectorPasses"
  | "inspectorFines"
  /** Said on the phone, from their room: see phone.ts. */
  | "asksForTowel"
  /** Asked for at the desk, while its bell is stuck: see stuckBellAsks.ts. */
  | "asksForTowelAtDesk"
  | "toiletBlockedAtDesk"
  | "asksForCoffeeAtDesk"
  | "binIsFullAtDesk"
  | "cobwebAtDesk"
  | "asksForSheetsAtDesk"
  | "thanksAtDesk"
  | "neverMind"
  | "saysToiletBlocked"
  | "asksForCoffee"
  /** The same by who has smelled the one of another room: see envy.ts. */
  | "enviesCoffee"
  | "saysBinIsFull"
  | "saysCobweb"
  | "asksForSheets"
  | "thanksOnPhone"
  /** The same by who phones from outside for a room, and to a yes or no: see bookings.ts. */
  | "plannerAsks"
  | "hensAsk"
  | "fussyAsks"
  | "thermosAsks"
  | "comesTomorrow"
  | "asksElsewhere"
  /** Said at the desk by one of them the next day, and if there is no room after all. */
  | "hasBooked"
  | "hensArrive"
  | "fussyArrives"
  | "thermosArrives"
  | "turnedAwayBooked"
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
  /** Said as a player brings their breakfast, by how it is: see serving.ts. */
  | "lovesBreakfast"
  | "breakfastIsBurnt"
  | "breakfastIsLate"
  | "breakfastIsCold"
  /** Said once it hasn't come for too long: see breakfast.ts. */
  | "givesUpOnBreakfast"
  /** Said on the phone at the front desk by the night porter, by what is asked: see porter.ts. */
  | "portersTowel"
  | "portersToilet"
  | "portersCoffee"
  | "portersBin"
  | "portersCobweb"
  | "portersSheets"
  /** What he tells a player he has promised besides, or that it is nothing, */
  | "promisedTowel"
  | "promisedCoffee"
  | "promisedSheets"
  | "promisedNoMore"
  /** and what he says if somebody was there first, or nobody was in time. */
  | "wasQuicker"
  | "rangTooShort"
  /** Said as they come back to their room, made up or not: see makingUp.ts. */
  | "findsRoomMadeUp"
  | "findsRoomNotMadeUp"
  /** Said by a plumber whom nobody has called: see plumber.ts. */
  | "plumberOffers"
  /** What he answers to each question, if he knows, */
  | "plumberSaysWho"
  | "plumberSaysTools"
  | "plumberSaysFault"
  /** and if he doesn't. */
  | "plumberFumblesWho"
  | "plumberFumblesTools"
  | "plumberFumblesFault"
  | "plumberStarts"
  | "plumberSentOff"
  /** Said as nobody has let him, to who speaks to him at work, and as he is done. */
  | "plumberHelpsHimself"
  | "plumberAtWork"
  | "plumberDone"
  | "plumberDoneWell"
  /** Shouted by a guest whose toilet he has seen to. */
  | "madeItWorse"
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
  | "bringSheets"
  | "onMyWay"
  /** To who phones for a room for the next day: see bookings.ts. */
  | "keepRoom"
  | "noRoomTomorrow"
  /** The same as they come for it. */
  | "giveBooked"
  /** To who won't leave: see wontLeave.ts. */
  | "payToGo"
  | "thinkItOver"
  /** To a plumber: see plumberTalk.ts. */
  | QuestionId
  | "letHimWork"
  | "sendHimOff"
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

/** What a player says as they look for who has vanished: see vanished.ts. */
export type SearchWordId = "thereYouAre" | "nobodyHere"

/**
 * What a player calls after a mouse that is out of the inn, at the wind, and once the
 * power has gone out: see mouseOut.ts, wind.ts and blackout.ts. The last is what they say
 * once the children have left: see morningAfter.ts.
 */
export type OwnWordId =
  | "andStayOut"
  | "theDoor"
  | "andStayShut"
  | "theLights"
  | "neverAgain"
  // As they slip on one: see slipping.ts
  | "anEgg"

/**
 * What a player says of the goose: as it bites them, once they can go on, and as it is
 * out in the street with the front door open: see goose.ts. On a later day, as it honks
 * out there, and as it comes back for them: see gooseReturns.ts.
 */
export type GooseWordId =
  "ouch" | "itFollowsMe" | "shutTheDoor" | "wasThatAHonk" | "itsHerAgain"

/** What a player says of bees, as they come in and as one stings them: see bees.ts. */
export type BeeWordId = "beesLikeSugar" | "beeOuch"

/** What a player says as a raccoon runs from them with the front door shut: see raccoon.ts. */
export type RaccoonWordId = "openForRaccoon"

/** What a player says to a guest with the hiccups: see hiccups.ts. */
export type HiccupWordId = "boo" | "haveSomeWater"

/** All that a player can have over their head. */
export type SaidId =
  | (ChoiceId | KindWordId | HushId | SearchWordId | OwnWordId)
  | (GooseWordId | BeeWordId | RaccoonWordId | HiccupWordId)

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
  | "canKeep"
  | "hasBooked"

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
  outcome?: "turnAway" | "letChoose" | "sendBack" | "payOff" | "letWork"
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

const ASK_WHO = { id: "askWhoCalled", next: "plumberSaysWho" } as const
const ASK_TOOLS = { id: "askForTools", next: "plumberSaysTools" } as const
const ASK_FAULT = { id: "askWhatsWrong", next: "plumberSaysFault" } as const
const DECIDE = [
  { id: "letHimWork", next: "plumberStarts" },
  { id: "sendHimOff", next: "plumberSentOff" },
] as const

/** A line but for its sentences. */
type Answered = Omit<Line, "sentences">

const NEEDS_ROOM: Answered = {
  choices: [
    { id: "cleanFirst", next: "coldAndTired", when: "mustStay" },
    { id: "giveBooked", next: "willWait", when: "hasBooked" },
    { id: "offerRoom5", next: "willWait", when: "room5IsFree" },
    { id: "offerRoom", next: "willWait", when: "hasRoom" },
    { id: "offerMaster", next: "willWaitLonger", when: "masterIsFree" },
    { id: "letThemChoose", next: "choosesMaster", when: "masterIsFree" },
    { id: "noRoomTonight", next: "turnedAway", when: "mayLeave" },
  ],
}

const ASKS_FOR_TOMORROW: Answered = {
  choices: [
    { id: "keepRoom", next: "comesTomorrow", when: "canKeep" },
    { id: "noRoomTomorrow", next: "asksElsewhere" },
  ],
  isByPhone: true,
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

const HOLDS_OUT: Answered = {
  choices: [
    { id: "payToGo", next: "takesThePay" },
    { id: "thinkItOver", next: "inNoHurry" },
  ],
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
  percyArrives: { ...NEEDS_ROOM, sentences: [21, 18, 24] },
  percyGetsKey: plain(21, 11, 21),
  percySettlesIn: plain(25, 24),
  percyLeaves: plain(18, 6, 11),
  turnedAwayFull: { ...plain(14, 12), outcome: "turnAway" },
  getOut: shouted(24),
  getOutAgain: shouted(19),
  stillThere: shouted(20),
  triesToSleep: shouted(33),
  asksTheTime: shouted(30),
  stopThatClock: shouted(38),
  howManyClocks: shouted(36),
  wasOnlyTheDemo: shouted(30, 19),
  isAFeature: shouted(19, 17),
  needsRoomForClocks: { ...NEEDS_ROOM, sentences: [35, 21] },
  settledInWithClocks: plain(30, 23),
  leavesOneClock: plain(32, 21),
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
  whoIsRinging: shouted(34),
  inEveryTooth: shouted(29),
  answerThatBell: shouted(36),
  wasOnLastPage: shouted(28),
  whoseHandIsThis: shouted(25),
  wasNotMyCoffee: shouted(23),
  whoIsBreathingOnMe: shouted(31),
  whatWasThat: shouted(28),
  leafInMyMouth: shouted(27),
  doorAgain: shouted(45),
  isThatAGoose: shouted(20),
  knowsMyWalk: shouted(28, 18),
  didItBite: shouted(39),
  lightAgain: shouted(26),
  toiletRunsOver: criedOut(30),
  waterEverywhere: criedOut(34),
  bringAMop: criedOut(27),
  mouse: screamed(14),
  mouseIsHuge: screamed(14),
  mouseLookedAtMe: screamed(16),
  mouseOnMyFoot: screamed(21),
  mouseHasNapkin: screamed(22, 26),
  mouseInMyBin: screamed(22),
  binRustles: shouted(35, 27),
  getItOut: screamed(23),
  mouseComes: screamed(24),
  sawMouse: { ...plain(17), isShouted: true, isPanicked: true },
  beesInMyRoom: screamed(29),
  beesStungMe: { ...plain(16, 39), isShouted: true, isPanicked: true },
  sawRaccoon: { ...plain(19, 36), isShouted: true, isPanicked: true },
  trevorIsOut: screamed(17),
  notTheLady: screamed(25),
  wearsABowTie: screamed(28),
  trevorFollows: screamed(30),
  trevorIsHome: shouted(22, 30),
  trevorWasChased: shouted(37),
  trevorIsGone: shouted(36, 27, 19),
  hiccups: shouted(5),
  hiccupsAskForScare: shouted(4, 36),
  hiccupsWatchDoor: shouted(4, 39),
  sawYouCreep: plain(33, 23),
  drinksWater: plain(33),
  scaredOutOfThem: { ...shouted(8, 29), isPanicked: true },
  gooseBitMe: { ...plain(19, 35), isShouted: true, isPanicked: true },
  slippedOnEgg: shouted(15, 35),
  mouseOut: shouted(11, 19),
  mouseOutAtOnce: shouted(23, 25),
  checksOut: { ...CHECKS_OUT, sentences: [28, 42] },
  checksOutAgain: { ...CHECKS_OUT, sentences: [40] },
  goodbyeHappy: plain(28, 8),
  goodbye: plain(10, 8),
  goodbyeUnhappy: plain(25, 6),
  leavesKey: plain(21, 42),
  wontLeave: shouted(16, 16),
  holdsOutForCoffee: { ...HOLDS_OUT, sentences: [35, 33] },
  holdsOutForTowel: { ...HOLDS_OUT, sentences: [33, 34] },
  takesThePay: { ...plain(25, 37), outcome: "payOff" },
  inNoHurry: plain(17, 18),
  goesHappily: plain(31),
  sheetsAreGone: plain(34),
  givesIn: plain(33),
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
  mindsNotebook: plain(27),
  asksSpelling: plain(29),
  notesIt: plain(12, 21),
  sings: { ...plain(29, 29), sung: { phrase: 0 } },
  singsOn: { ...plain(28, 27), sung: { phrase: 1 } },
  singsMore: { ...plain(30, 32), sung: { phrase: 2 } },
  singsGoodNight: { ...plain(30, 28), sung: { phrase: 3 } },
  singsSoftly: { ...plain(30, 24), sung: { phrase: 0, isSoft: true } },
  singsSoftlyOn: { ...plain(32, 28), sung: { phrase: 3, isSoft: true } },
  choirBegins: { ...plain(30, 28), sung: { phrase: 0 } },
  choirGoesOn: { ...plain(28, 28), sung: { phrase: 1 } },
  choirSwells: { ...plain(34, 25), sung: { phrase: 2 } },
  choirEnds: { ...plain(21, 33), sung: { phrase: 3 } },
  choirThanks: { ...plain(31, 27), sung: { phrase: 3 } },
  choirSulks: plain(30, 27),
  saysSorry: plain(14),
  snoresInWardrobe: shouted(21),
  snoresInBath: shouted(28),
  snoresInCart: shouted(27),
  snoresBehindSettee: shouted(25),
  snoresInCoats: shouted(27),
  snoresInYourBed: shouted(22),
  taxiNow: plain(13, 9),
  taxiGone: criedOut(9, 22),
  ohMyBack: plain(15),
  goesAsFastAsSheCan: plain(36),
  youShouldSeeWhatTheyLeave: plain(38),
  isOnHerBreak: plain(28),
  fiveMoreMinutes: plain(20),
  hasBusToCatch: plain(24),
  willBeDirtyTomorrow: plain(35),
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
  hiredLyle: shouted(30, 8, 40),
  gotRidOfLyle: shouted(30, 41),
  toldYouSo: shouted(39, 14),
  hearsNoLyle: shouted(17, 13),
  wouldHaveSatAbout: shouted(27, 34),
  seesLyle: shouted(13),
  isThatWork: shouted(36),
  missedOne: shouted(33),
  stillFirstJob: shouted(30),
  walksAroundIt: shouted(25),
  isAPleasure: shouted(28),
  isCalledFloor: shouted(37),
  leftItForHer: shouted(25),
  stillFirstRoom: shouted(35),
  justFixedThat: shouted(44),
  comesFromBank: { ...plain(18, 32), isShouted: "everywhere" },
  listsThat: plain(24, 20),
  listsMore: plain(13, 22),
  findsNoMoneyFunny: plain(30),
  likesATour: plain(19, 14),
  goesOnAlone: plain(11, 21),
  bankWillBeGlad: plain(16, 26),
  findsNothingHere: plain(21, 15),
  inspectorComes: shouted(23, 40),
  notesMouse: plain(27),
  notesBin: plain(30),
  notesMud: plain(22),
  notesLitter: plain(21),
  notesWeb: plain(21),
  notesBoard: plain(23),
  inspectorChats: plain(36, 42, 33),
  inspectorChatsOn: plain(27, 23, 30),
  inspectorDrinks: plain(27, 32, 7),
  inspectorSeesThrough: plain(34),
  inspectorHadCoffee: plain(32),
  inspectorPasses: shouted(24, 38, 20),
  inspectorFines: shouted(35, 25),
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
  enviesCoffee: {
    sentences: [31, 29, 16, 11],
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
  plannerAsks: { ...ASKS_FOR_TOMORROW, sentences: [40, 35, 29] },
  hensAsk: { ...ASKS_FOR_TOMORROW, sentences: [44, 38, 44] },
  fussyAsks: { ...ASKS_FOR_TOMORROW, sentences: [41, 39, 37] },
  thermosAsks: { ...ASKS_FOR_TOMORROW, sentences: [41, 43, 29] },
  comesTomorrow: { ...plain(10, 23), isByPhone: true },
  asksElsewhere: { ...plain(12, 25), isByPhone: true },
  hasBooked: { ...NEEDS_ROOM, sentences: [19, 31] },
  hensArrive: { ...NEEDS_ROOM, sentences: [41, 41] },
  fussyArrives: { ...NEEDS_ROOM, sentences: [34, 41] },
  thermosArrives: { ...NEEDS_ROOM, sentences: [40, 43] },
  turnedAwayBooked: { ...plain(15, 36), outcome: "turnAway" },
  asksForTowelAtDesk: {
    sentences: [19, 27],
    choices: [
      { id: "bringTowel", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  toiletBlockedAtDesk: {
    sentences: [23, 27],
    choices: [
      { id: "seeToIt", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  asksForCoffeeAtDesk: {
    sentences: [19, 29],
    choices: [
      { id: "bringCoffee", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  binIsFullAtDesk: {
    sentences: [32, 23],
    choices: [
      { id: "seeToIt", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  cobwebAtDesk: {
    sentences: [34, 18],
    choices: [
      { id: "seeToIt", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  asksForSheetsAtDesk: {
    sentences: [25, 35],
    choices: [
      { id: "bringSheets", next: "thanksAtDesk" },
      { id: "onMyWay", next: "thanksAtDesk" },
    ],
  },
  thanksAtDesk: plain(10, 33),
  neverMind: plain(43),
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
  lovesBreakfast: plain(22, 29),
  breakfastIsBurnt: plain(17, 11),
  breakfastIsLate: plain(14, 24),
  breakfastIsCold: plain(16, 30),
  givesUpOnBreakfast: plain(17, 24),
  portersTowel: shouted(26, 24),
  portersToilet: shouted(26, 24),
  portersCoffee: shouted(25, 24),
  portersBin: shouted(26, 29),
  portersCobweb: shouted(26, 26),
  portersSheets: shouted(26, 30),
  promisedTowel: shouted(22, 37),
  promisedCoffee: shouted(22, 34),
  promisedSheets: shouted(22, 34),
  promisedNoMore: shouted(22, 32),
  wasQuicker: plain(22, 35),
  rangTooShort: plain(28),
  findsRoomMadeUp: plain(26),
  findsRoomNotMadeUp: plain(24),
  buysSnack: plain(15),
  plumberOffers: {
    sentences: [16, 30],
    choices: [ASK_WHO, ASK_TOOLS, ASK_FAULT, ...DECIDE],
  },
  plumberSaysWho: {
    sentences: [14, 22],
    choices: [ASK_TOOLS, ASK_FAULT, ...DECIDE],
  },
  plumberSaysTools: {
    sentences: [14, 28],
    choices: [ASK_WHO, ASK_FAULT, ...DECIDE],
  },
  plumberSaysFault: {
    sentences: [31, 15],
    choices: [ASK_WHO, ASK_TOOLS, ...DECIDE],
  },
  plumberFumblesWho: {
    sentences: [16, 18],
    choices: [ASK_TOOLS, ASK_FAULT, ...DECIDE],
  },
  plumberFumblesTools: {
    sentences: [24, 20],
    choices: [ASK_WHO, ASK_FAULT, ...DECIDE],
  },
  plumberFumblesFault: {
    sentences: [29, 21],
    choices: [ASK_WHO, ASK_TOOLS, ...DECIDE],
  },
  plumberStarts: { ...plain(6, 23), outcome: "letWork" },
  plumberSentOff: { ...plain(14, 28), outcome: "turnAway" },
  plumberHelpsHimself: plain(17, 20),
  plumberAtWork: { sentences: [4, 27], choices: DECIDE },
  plumberDone: plain(11, 24),
  plumberDoneWell: plain(22, 28),
  madeItWorse: shouted(27),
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
  // From the front door to behind the desk
  whatDidIMiss: shouted(19, 25),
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
}
