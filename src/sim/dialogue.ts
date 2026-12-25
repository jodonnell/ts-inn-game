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
  /** In place of it by one who does so every year: see priscilla.ts. */
  | "comesToDie"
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
  /** Mumbled by one who walks in their sleep: see sleepwalking.ts. */
  | "twoToTheStation"
  | "isThisMyStop"
  | "neverMetThisSheep"
  /** Shouted by them once they wake, and by whoever finds them in their bed. */
  | "wokeInHallway"
  | "whoIsInMyBed"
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
  /** Said by one whom a storm keeps indoors, and who has nearly had enough: see fedUp.ts. */
  | "readFireNotice"
  | "coffeeWouldHelp"
  /** Shouted by those who have, at the desk, */
  | "countedTheBoards"
  | "wantsAnotherSky"
  | "heardOfHisBoat"
  | "socksAreLouder"
  | "saidJustAShower"
  /** said as a player talks them down, */
  | "beFirmWithIt"
  /** or as they give up on that. */
  | "wouldRatherBeWet"
  | "angryInRoom"
  | "leafInMyMouth"
  | "doorAgain"
  | "isThatAGoose"
  | "didItBite"
  | "lightAgain"
  /** Shouted by one whom smoke drives out of the inn, and in the street: see smokedOut.ts. */
  | "smokeEverybodyOut"
  | "isThatBreakfast"
  | "isItMe"
  | "isTheStreetExtra"
  | "paidForABed"
  | "nobodyLookAtMe"
  /** Shouted by one whose toilet runs over: see pileUp.ts. */
  | "toiletRunsOver"
  | "waterEverywhere"
  | "bringAMop"
  /** Shouted by one whose toilet erupts, or is about to: see geyser.ts, */
  | "toiletErupts"
  | "toiletGurgles"
  /** and by one with its water at their feet. */
  | "slippersSwim"
  /**
   * Shouted as the washer bangs at a door: by one it wakes, by one who is up behind that,
   * and by one who comes by. See washerNoise.ts.
   */
  | "washerWakes"
  | "washerKnocks"
  | "washerPasses"
  /** Shouted by one whose bed has broken: see brokenBed.ts. */
  | "bedBroke"
  | "spareInCloset"
  | "sleepsOnFloor"
  /** And as another comes, or none does. */
  | "bedIsHere"
  | "bedIsHereLate"
  | "takesYourBed"
  /** Shouted from bed by one whom somebody who drags a bed has woken. */
  | "whatIsThatNoise"
  /** Screamed by one with a mouse in their room, in the hallway: see panic.ts. */
  /** Cried by who lost their ring down a drain, and said once that is over: see ring.ts. */
  | "ringWentDown"
  | "needsPlunger"
  | "thirtyYears"
  | "thereItIs"
  | "getsRingBack"
  | "ringIsGone"
  | "mouse"
  | "mouseIsHuge"
  | "mouseLookedAtMe"
  | "mouseOnMyFoot"
  /** The same to a player who presses at them, */
  | "getItOut"
  /** and as the mouse comes out to them. */
  | "mouseComes"
  | "sawMouse"
  /** Said by one who has walked into foam: see foamMinded.ts. */
  | "cannotSeeMyShoes"
  | "trodOnSomething"
  | "whoseBathIsThis"
  /** Shouted by one as the roof leaks on their bed: see leaks.ts. */
  | "rainsOnMyBed"
  /** Said by one in a séance, in turns: see seance.ts. */
  | "isAnybodyThere"
  | "somethingChatters"
  | "thatWasMyKnee"
  | "askWhereTheSpoonsAre"
  | "holdsMyHand"
  /** The same as the lights flicker, */
  | "itHearsUs"
  /** shouted once they are out, and said a while after, */
  | "itIsInTheRoom"
  | "wontGoUpYet"
  /** as they see what haunted them, and if nothing did in the end. */
  | "areThoseMine"
  | "sheSaidGoodnight"
  /** Shouted by one whose toddler has run off, and as they are back: see toddler.ts. */
  | "toddlerRanOff"
  | "toddlerIsBack"
  | "toddlerWoreOut"
  /** Said as she lays out her belongings, with the first and the last: see priscilla.ts. */
  | "givesAllAway"
  | "helpYourselves"
  /** The same by who takes one of them, */
  | "ifSheInsists"
  | "saidToTakeOne"
  | "wouldHaveWantedIt"
  /** and by her in the morning, who wants it all back. */
  | "wantsItBack"
  | "missesHerThings"
  | "hasOneBack"
  | "hasAllBack"
  | "leavesTheRest"
  /** Shouted by one whom the goose has bitten: see bitten.ts. */
  | "gooseBitMe"
  /** Shouted by one whom a snowball has hit: see snowballs.ts. */
  | "snowballHitMe"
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
  /** The same by one with a train to catch, from first to last: see train.ts. */
  | "callsTrain"
  | "needsTrain"
  | "offToTrain"
  | "runsToTrain"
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
  /** Wondered by who is an hour early, as the clocks went back: see clocksBack.ts. */
  | "whereIsEverybody"
  | "wallClockIsSlow"
  | "watchIsNeverWrong"
  /** Said by them once a player has told them, */
  | "upSinceFiveTwice"
  | "couldHaveSlept"
  /** or as they find out by themselves. */
  | "foundOutTheTime"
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
  /** Said on the phone, from their room: see phone.ts. */
  | "asksForTowel"
  | "saysToiletBlocked"
  | "asksForCoffee"
  | "saysBinIsFull"
  | "saysCobweb"
  | "asksForSheets"
  | "thanksOnPhone"
  /** The same by somebody who has left, and as somebody will look for it: see shoe.ts. */
  | "leftShoe"
  | "comesForShoe"
  /** And as they come by for it, are asked to wait for it, get it, or don't. */
  | "cameForShoe"
  | "waitsForShoe"
  | "getsShoe"
  | "leavesWithoutShoe"
  /** Said by one whose room it is in, to who walked in on them for it. */
  | "forgivesForShoe"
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
  /** Asked at their door while the hot water is short: see hotWater.ts. */
  | "asksToShower"
  | "goesToShower"
  | "waitsForShower"
  /** The same with nobody talking to them, and as they go without having been told, */
  | "isItMyTurn"
  | "waitsNoLonger"
  /** and in the shower, before it turns cold and once it has. */
  | "humsInShower"
  | "isIceCold"
  | "soapInMyEars"
  | "whoUsedItAll"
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
  /** Asked by whom a player stops about what is missing, and what they say to it: see confronting.ts. */
  | "whatIsIt"
  | "likewise"
  | "isInsulted"
  | "isCaught"
  /** Said in place of a goodbye by one who still has it. */
  | "goodbyeWithLoot"
  /** Said in passing by one with some of it in hand: see passingBy.ts. */
  | "nothingToSee"
  | "isForAFriend"
  | "foundItLikeThis"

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
  /** To who asks whether they may shower: see hotWater.ts. */
  | "mayShower"
  | "notYet"
  /** To a guest who may have taken something: see confronting.ts. */
  | "wishThemWell"
  | "askIfOurs"
  | "bringTowel"
  | "seeToIt"
  | "bringCoffee"
  | "bringSheets"
  | "lookForShoe"
  | "onMyWay"
  /** To who phones for a room for the next day: see bookings.ts. */
  | "keepRoom"
  | "noRoomTomorrow"
  /** The same as they come for it. */
  | "giveBooked"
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

/** What a player says to a guest who is an hour early: see clocksBack.ts. */
export type TimeId = "clocksWentBack"
/** And to one who complains of a day indoors: see fedUp.ts. */
export type SootheId = "willTellTheWeather"

/**
 * What a player calls after a mouse that is out of the inn, at the wind, and once the
 * power has gone out: see mouseOut.ts, wind.ts, blackout.ts and, for smoke in the lobby,
 * smokedOut.ts. The last is what they say once the children have left: see
 * morningAfter.ts. And one is for as the hot water runs short: see hotWater.ts.
 */
export type OwnWordId =
  | ("andStayOut" | "theDoor" | "andStayShut" | "theLights" | "neverAgain")
  | ("theChimney" | "theFuses" | "hotWaterForTwo")

/**
 * What a player says of the goose: as it bites them, once they can go on, and as it is
 * out in the street with the front door open: see goose.ts.
 */
export type GooseWordId = "ouch" | "itFollowsMe" | "shutTheDoor"

/**
 * What a player says in a snowball fight: as a ball hits them, as they throw one, and to
 * have the others go home: see snowballs.ts.
 */
export type SnowWordId = "brr" | "takeThat" | "takeItOutside"

/** What a player says to who comes by for the shoe that they left, or whose room it is in: see shoe.ts. */
export type ShoeWordId = "hereIsShoe" | "shoeIsComing" | "sorryForShoe"

/** All that a player can have over their head. */
export type SaidId =
  | (ChoiceId | KindWordId | HushId | SootheId | TimeId | OwnWordId)
  | (GooseWordId | SnowWordId | ShoeWordId)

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
  outcome?:
    | ("turnAway" | "letChoose" | "sendBack" | "accuse")
    | ("mayShower" | "mustWait")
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
  /** A player has stopped them for it, so that nobody owes them any answer. */
  isStopped?: true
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
  comesToDie: { ...NEEDS_ROOM, sentences: [22, 16] },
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
  twoToTheStation: plain(29, 14),
  isThisMyStop: plain(19),
  neverMetThisSheep: plain(27),
  wokeInHallway: shouted(12, 23),
  whoIsInMyBed: shouted(18, 21),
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
  readFireNotice: plain(31, 21),
  coffeeWouldHelp: plain(20, 10),
  countedTheBoards: shouted(36, 11),
  wantsAnotherSky: shouted(27),
  heardOfHisBoat: shouted(35),
  socksAreLouder: shouted(41),
  saidJustAShower: shouted(31),
  beFirmWithIt: plain(10, 12),
  wouldRatherBeWet: plain(17, 17),
  angryInRoom: plain(32),
  leafInMyMouth: shouted(27),
  doorAgain: shouted(45),
  isThatAGoose: shouted(20),
  didItBite: shouted(39),
  lightAgain: shouted(26),
  smokeEverybodyOut: shouted(21),
  isThatBreakfast: shouted(22),
  isItMe: shouted(32),
  isTheStreetExtra: shouted(27),
  paidForABed: shouted(36),
  nobodyLookAtMe: shouted(34),
  toiletRunsOver: criedOut(30),
  waterEverywhere: criedOut(34),
  bringAMop: criedOut(27),
  toiletErupts: criedOut(31),
  toiletGurgles: criedOut(28),
  slippersSwim: shouted(35),
  ringWentDown: criedOut(35),
  needsPlunger: criedOut(35),
  thirtyYears: criedOut(35),
  thereItIs: criedOut(19),
  getsRingBack: plain(25, 32),
  ringIsGone: plain(39, 25),
  washerWakes: shouted(25, 43),
  washerKnocks: shouted(10, 10),
  washerPasses: shouted(25, 16),
  bedBroke: criedOut(9, 20),
  spareInCloset: criedOut(27, 11),
  sleepsOnFloor: criedOut(33),
  bedIsHere: plain(20, 23),
  bedIsHereLate: plain(8, 31),
  takesYourBed: criedOut(10, 22),
  whatIsThatNoise: shouted(20, 20),
  mouse: screamed(14),
  mouseIsHuge: screamed(14),
  mouseLookedAtMe: screamed(16),
  mouseOnMyFoot: screamed(21),
  getItOut: screamed(23),
  mouseComes: screamed(24),
  givesAllAway: plain(35),
  helpYourselves: plain(25, 18),
  wantsItBack: plain(40, 38),
  missesHerThings: plain(41),
  hasOneBack: plain(34),
  hasAllBack: plain(17, 29),
  leavesTheRest: plain(32, 22),
  ifSheInsists: plain(21),
  saidToTakeOne: plain(25),
  wouldHaveWantedIt: plain(29),
  sawMouse: { ...plain(17), isShouted: true, isPanicked: true },
  cannotSeeMyShoes: shouted(26),
  trodOnSomething: shouted(20, 9),
  whoseBathIsThis: shouted(23),
  rainsOnMyBed: { ...plain(16, 12), isShouted: true },
  isAnybodyThere: plain(17, 21),
  somethingChatters: plain(38),
  thatWasMyKnee: plain(19, 24),
  askWhereTheSpoonsAre: plain(43),
  holdsMyHand: plain(36),
  itHearsUs: shouted(29),
  itIsInTheRoom: shouted(34),
  wontGoUpYet: plain(22, 25),
  areThoseMine: plain(3, 28),
  sheSaidGoodnight: plain(31, 27),
  toddlerRanOff: criedOut(29, 25),
  toddlerIsBack: shouted(33),
  toddlerWoreOut: shouted(40),
  gooseBitMe: { ...plain(19, 35), isShouted: true, isPanicked: true },
  snowballHitMe: shouted(17, 33),
  mouseOut: shouted(11, 19),
  mouseOutAtOnce: shouted(23, 25),
  checksOut: { ...CHECKS_OUT, sentences: [28, 42] },
  checksOutAgain: { ...CHECKS_OUT, sentences: [40] },
  goodbyeHappy: plain(28, 8),
  goodbye: plain(10, 8),
  goodbyeUnhappy: plain(25, 6),
  leavesKey: plain(21, 42),
  callsTrain: plain(25),
  needsTrain: { ...CHECKS_OUT, sentences: [25] },
  offToTrain: plain(7),
  runsToTrain: plain(13, 20),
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
  whereIsEverybody: plain(26, 29),
  wallClockIsSlow: plain(31, 11),
  watchIsNeverWrong: plain(31, 17),
  upSinceFiveTwice: plain(29, 10),
  couldHaveSlept: plain(16, 22),
  foundOutTheTime: shouted(26, 25),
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
  leftShoe: {
    sentences: [32, 32, 22, 28],
    choices: [
      { id: "lookForShoe", next: "comesForShoe" },
      { id: "seeToIt", next: "comesForShoe" },
    ],
    isByPhone: true,
  },
  cameForShoe: plain(15, 25),
  waitsForShoe: plain(10, 35),
  getsShoe: plain(16, 35),
  leavesWithoutShoe: plain(21, 45),
  forgivesForShoe: plain(25, 33),
  comesForShoe: { ...plain(14, 40), isByPhone: true },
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
  asksToShower: {
    sentences: [28, 17],
    choices: [
      { id: "mayShower", next: "goesToShower" },
      { id: "notYet", next: "waitsForShower" },
    ],
  },
  goesToShower: { ...plain(8, 30), outcome: "mayShower" },
  waitsForShower: { ...plain(10, 26), outcome: "mustWait" },
  isItMyTurn: shouted(18),
  waitsNoLonger: shouted(27),
  humsInShower: shouted(25),
  isIceCold: { ...plain(20), isShouted: "alarm", isPanicked: true },
  soapInMyEars: { ...plain(29), isShouted: "alarm", isPanicked: true },
  whoUsedItAll: { ...plain(37), isShouted: "alarm", isPanicked: true },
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
  whatIsIt: {
    sentences: [4, 15],
    choices: [
      { id: "wishThemWell", next: "likewise" },
      { id: "askIfOurs", next: "isInsulted" },
    ],
    isStopped: true,
  },
  likewise: plain(22),
  goodbyeWithLoot: plain(8, 24),
  nothingToSee: plain(26),
  isForAFriend: plain(18),
  foundItLikeThis: plain(21),
  isInsulted: { ...shouted(6, 28), outcome: "accuse" },
  isCaught: { ...plain(10, 30, 23), outcome: "accuse" },
}
