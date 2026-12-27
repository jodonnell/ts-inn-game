/*
 * What can be said, and what comes of it, without the words: src/ui/words.ts
 * has those for each language.
 */

import { NEEDS_ROOM, plain } from "./answered"
import type { QuestionId } from "./plumberTalk"
import type { WareId } from "./shop"
import {
  STORY_LINES,
  type StoryChoiceId,
  type StoryLineId,
} from "./stories/lines"

/** Something a guest says. */
export type LineId =
  | StoryLineId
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
  /** Asked by who offers more for a room that is reserved: see reservation.ts. */
  | "bidsForRoom"
  /** The same in short, */
  | "bidsAgain"
  /** and as it isn't for sale. */
  | "wantedItMore"
  /** Asked by who has reserved a room on a later day, */
  | "asksForReserved"
  | "asksForReservedAgain"
  /** and said as it is sold, with another to be had or none. */
  | "takesOther"
  | "hasToldEverybody"
  | "willWaitUntilReady"
  | "willLookAgain"
  | "isBetter"
  | "settledIn"
  /** Said in place of those above by who comes in by day: see `asSaidBy` in talking.ts. */
  | "needsRoomToday"
  /** The same by who comes in on a day without rain. */
  | "needsRoomByDay"
  /** The same by who comes in though the sign out front is off: see vacancy.ts. */
  | "begsForRoom"
  /** In place of it by one who does so every year: see priscilla.ts. */
  | "comesToDie"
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
  /** Said in place of "needsRoom" by who comes in far too early: see earlyGuest.ts. */
  | "needsRoomEarly"
  /** By them as they go and sit down, and to who talks to them there. */
  | "dontMindMe"
  | "waitsSeated"
  /** By them there of what is wrong, as they mind it, and if nothing is. */
  | "isThatDecor"
  | "smellsNoCoffee"
  | "countsCobwebs"
  | "boardIsLoose"
  | "writesItDown"
  | "notOneCobweb"
  /** The same for "turnedAway", if all rooms are taken. */
  | "turnedAwayFull"
  /** Shouted from bed by one whom a player has woken: see waking.ts. */
  | "getOut"
  /** The same by one who has been woken before. */
  | "getOutAgain"
  /** And by one who is still awake, as somebody is still there. */
  | "stillThere"
  /**
   * Said in place of those from bed, by who is brought the towel they asked for, or whom
   * somebody sees to otherwise, or just has: see awaited.ts.
   */
  | "wakesForTowel"
  | "wakesForHelp"
  | "wakesOnceDone"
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
  /** Shouted on a freezing evening while the fire is low: see cold.ts. */
  | "whoLetTheFireOut"
  | "mustacheIsFrozen"
  | "putWoodOnTheFire"
  | "myTeaIsSolid"
  /** Said by who sits in the lobby then with a good one. */
  | "canFeelMyToes"
  | "dontLetItGoOut"
  | "notMovingTillSpring"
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
  | "knowsMyWalk"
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
  /** Shouted by one who is locked in, of the mark on the lock: see lockedIn.ts. */
  | "moonOnLock"
  | "starOnLock"
  | "heartOnLock"
  | "cloverOnLock"
  /** And of an old key that doesn't fit. */
  | "wrongKey"
  /** What else they shout in there: at first, */
  | "stuckHello"
  | "stuckWashing"
  /** then, */
  | "stuckHearsYou"
  | "stuckSoap"
  /** and in the end. */
  | "stuckLivesHere"
  | "stuckMeeting"
  | "stuckTowels"
  /** And as they are out: soon, late, or by themselves. */
  | "outSoon"
  | "outAtLast"
  | "doorGaveWay"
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
  /** The same of one that came for the rubbish: see rubbishMouse.ts. */
  | "mouseHasNapkin"
  | "mouseInMyBin"
  /** and said through their door the evening before. */
  | "binRustles"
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
  /** The same for a bat in their room, and by who sees one: see bat.ts. */
  | "bat"
  | "batInMyHair"
  | "batLovesMyLamp"
  | "notSleepingInThere"
  | "putOutTheLight"
  | "batComes"
  | "sawBat"
  | "batOut"
  | "batOutAtOnce"
  /** Said by one who has walked into another room for theirs, */
  | "isNotMyRoom"
  /** and shouted by who has that room: see astray.ts. */
  | "isMyRoom"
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
  /** By one who has slipped on an egg: see slipping.ts. */
  | "slippedOnEgg"
  /**
   * Said of a dog: by who has brought him, as he is taken for a walk, and shouted by who
   * has to hear him bark. See dog.ts.
   */
  | "introducesDog"
  | "thanksForWalk"
  | "hearsDog"
  /** Said by one who smells the skunk, on a player or in the lobby: see stench.ts. */
  | "whatIsThatSmell"
  | "iCanTasteIt"
  | "burnMyCoat"
  /** By one at the desk, to a player who reeks, */
  | "notSoClose"
  /** and by one who comes past it. */
  | "isThatASkunk"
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
  /** And by one in a hurry, who hangs their key on a wrong hook: see wrongHook.ts. */
  | "leavesInAHurry"
  /** Said by who was sent to the room of somebody else, with them in it, or not, */
  | "bedIsTaken"
  | "roomIsTaken"
  /** and by those to a player on their way back, and at the desk. */
  | "talksAtDesk"
  | "wasInWrongRoom"
  | "wantsAnother"
  /** Shouted at them by who has it, and said to a player who is sorry. */
  | "whoAreYou"
  | "acceptsSorry"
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
  /**
   * Said in the bar with a glass in hand: with the first, with half a one, and with more, and
   * by who gets no more, or finds nobody there. See barWork.ts and barVisits.ts.
   */
  | ("barCheers" | "barHalf" | "barLoud" | "barDrunk")
  | ("barCutOff" | "barNobody")
  /** Said by people from the town who come for a drink: see townspeople.ts. */
  | ("townJustBar" | "townDontGetUp" | "townNoBags")
  | ("townWithThem" | "townFull" | "townGoodNight")
  | ("townHomeToBed" | "townWaited" | "townNotTonight")
  /** By one of them who has fallen asleep in the bar, and who is woken there. */
  | ("townSnores" | "townWoken")
  /** By those of the town who come again and again: see townRegulars.ts. */
  | ("waltComes" | "waltComesBack" | "waltOrders")
  | ("waltSecond" | "waltThird" | "waltLeaves")
  | ("doloresComes" | "doloresComesBack" | "doloresOrders")
  | ("doloresSecond" | "doloresThird" | "doloresLeaves")
  | ("merleComes" | "merleComesBack" | "merleOrders")
  | ("merleSecond" | "merleThird" | "merleLeaves")
  /** By who of them would rather stay, and gets their bag. */
  | "townWantsRoom"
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
  /** The same by one of two, while the other sings on: see duet.ts. */
  | "isTheOther"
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
  /** Said by Ramona, who cleans the first wing: see cleaners.ts. */
  | "ramonaComes"
  | "ramonaNext"
  | "ramonaEatsOff"
  | "ramonaIdle"
  | "ramonaLeaves"
  /** and by Mortimer, who cleans the first floor above */
  | "mortimerComes"
  | "mortimerNext"
  | "mortimerLaidOut"
  | "mortimerIdle"
  | "mortimerLeaves"
  /** Said by Auguste, the chef: see chef.ts. */
  | "chefComes"
  | "chefPraisesEggs"
  | "chefCalls"
  | "chefWantsWay"
  | "chefInsulted"
  | "chefFindsBurnt"
  | "chefEatsIt"
  | "chefInDark"
  | "chefIdle"
  | "chefLeaves"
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
  /** In place of that on a freezing evening with a low fire: see cold.ts. */
  | "wearsFourTowels"
  | "wearsTheCurtains"
  | "seesTheirBreath"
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
  /** The same by somebody who has left, and as somebody will look for it: see shoe.ts. */
  | "leftShoe"
  | "comesForShoe"
  /** By whose mother is in the box on the desk, on the phone and as they come for her: see mothersBox.ts. */
  | "leftBox"
  | "motherIsInIt"
  | "comesForMother"
  | "cameForBox"
  | "waitsForBox"
  | "getsBox"
  | "getsBoxCold"
  | "fetchesMother"
  /** By who looks for his wife at night, as he knocks, is taken along and lies down: see bob.ts. */
  | "looksForJane"
  | "youAreNotJane"
  | "areYouJane"
  | "softWall"
  | "wallWasSoft"
  | "thereSheIs"
  | "noJaneAtAll"
  /** By those at whose doors he knocks, asleep until then or awake, and by who claims him. */
  | "wasAsleep"
  | "notYourDoor"
  | "noJaneHere"
  | "tryNextDoor"
  | "isHerBob"
  /** And by her on the phone. */
  | "lostBob"
  | "waitsUpForBob"
  /** By who eats in the kitchen at night, as they do, are caught at it and are told: see cheese.ts. */
  | "nobodyCounts"
  | "oneMoreSlice"
  | "asleepInAMinute"
  | "goesNowhere"
  | "ateHalf"
  | "goesHungry"
  | "getsMore"
  | "ownsUp"
  | "wentWithout"
  | "paysForCheese"
  | "isLetOff"
  /** By who is in the lobby of another inn and rings, for each inn: see otherLobby.ts. */
  | "inMillLobby"
  | "backInMillLobby"
  | "seesMill"
  | "hearsMill"
  | "inLighthouseLobby"
  | "backInLighthouseLobby"
  | "seesLighthouse"
  | "hearsLighthouse"
  | "inStagLobby"
  | "backInStagLobby"
  | "seesStag"
  | "hearsStag"
  | "readsTheSign"
  | "signSaysNo"
  /** And by who waits for them in the lobby, until they meet there. */
  | "meetsInLobby"
  | "worriesInLobby"
  | "staysInLobby"
  | "leavesLobby"
  | "isInAnother"
  | "findsThem"
  | "wasHereAllAlong"
  /** And as they come by for it, are asked to wait for it, get it, or don't. */
  | "cameForShoe"
  | "waitsForShoe"
  | "getsShoe"
  | "leavesWithoutShoe"
  /** Said by one whose room it is in, to who walked in on them for it. */
  | "forgivesForShoe"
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
  | "phonesLuggageDown"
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
  /** Said by who has booked the same room as another: see doubleBooked.ts. */
  | "bookedRoom"
  /** What they show for it, */
  | "proofNapkin"
  | "proofLetter"
  | "proofPostcard"
  | "proofOtherInn"
  | "proofLastYear"
  | "proofWetInk"
  /** what they say as they get it, and if they don't: who is wrong, and who is right. */
  | "getsClaim"
  | "concedes"
  | "sitsDown"
  /** By who sits in at the desk for it, to a player, */
  | "sitsIn"
  /** shouted at everybody there, */
  | "chantsRoom"
  | "chantsWhen"
  | "chantsFloor"
  | "chantsKnees"
  /** and as they give that up in the evening. */
  | "endsSitIn"
  /** Said by Neil and Carla Ostrander, see named.ts and ostranders.ts: at the desk, through
   * the wall, in passing, as they leave, and by her on the phone. */
  | "neilArrives"
  | "carlaArrives"
  | "neilTurnedAway"
  | "carlaTurnedAway"
  | "hearsHerNotSleeping"
  | "snoreIsOpinion"
  | "toStopCoughing"
  | "toStopWhistling"
  | "neilComplains"
  | "carlaComplains"
  | "neilIsPleased"
  | "carlaIsPleased"
  | "neilLeaves"
  | "carlaLeaves"
  | "neilLeavesCross"
  | "carlaLeavesCross"
  | "asksForHisTowel"
  | "asksForHisCoffee"
  | "asksForHisSheets"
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
  | StoryChoiceId
  /** All that there is to say to the first guest: see firstGuest.ts. */
  | "cleanFirst"
  /** To anybody else who asks for one, */
  | "weHaveRoom"
  | "haveASeat"
  | "noRoomTonight"
  | "getItReady"
  | "roomIsReady"
  | "offerOther"
  | "thankThem"
  /** To who was sent to a wrong room, or had them walk in: see wrongHook.ts. */
  | "sorryForThat"
  /** To who has reserved a room: see visit.ts. */
  | "rightAway"
  | "welcomeIn"
  /** To who offers more for a room that is reserved, */
  | "sellRoom"
  | "keepReserved"
  /** and to who has reserved it, once it is sold: see reservation.ts. */
  | "offerInstead"
  | "admitSold"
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
  | "sheIsRightHere"
  | "whoIsInTheBox"
  | "willBringBob"
  | "sayGoodNight"
  | "goAhead"
  | "youHadYours"
  | "ontoYourBill"
  | "neverMindIt"
  | "whatDoYouSee"
  | "whatDoYouHear"
  | "itsTheMill"
  | "itsTheLighthouse"
  | "itsTheStag"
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
  /** To who has booked the same room as another. */
  | "showProof"
  | "roomIsYours"
  | "notYourRoom"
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

/** And to one in the bar who has had enough: see barWork.ts. */
export type BarWordId = "lastOne" | "timeToGoHome"

/** What a player says as they look for who has vanished: see vanished.ts. */
export type SearchWordId = "thereYouAre" | "nobodyHere"

/** And as they call a dog: see dog.ts. */
export type DogWordId = "comeHereDog"

/** What a player says to a guest who is an hour early: see clocksBack.ts. */
export type TimeId = "clocksWentBack"
/** And to one who complains of a day indoors: see fedUp.ts. */
export type SootheId = "willTellTheWeather"

/**
 * What a player calls after a mouse that is out of the inn, at the wind, and once the
 * power has gone out: see mouseOut.ts, wind.ts, blackout.ts and, for smoke in the lobby,
 * smokedOut.ts. The first is for the garbage
 * truck, see garbage.ts, and the last is what they say once the children have left: see
 * morningAfter.ts. And one is for as the hot water runs short: see hotWater.ts. And one is
 * for a door in the cellar: see stuckDoor.ts.
 */
export type OwnWordId =
  | "waitOneMore"
  | ("andStayOut" | "theDoor" | "andStayShut" | "theLights" | "neverAgain")
  // As they slip on one: see slipping.ts
  | "anEgg"
  | (
      | "theGenerator"
      | "theChimney"
      | "theFuses"
      | "hotWaterForTwo"
      | "doorIsStuck"
    )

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

/**
 * What a player says of the skunk: as it sits there, as it warns them, as it sprays them, and as it is led
 * off. See skunk.ts.
 */
export type SkunkWordId = "itIsHungry" | "easyNow" | "needABath" | "goodSkunk"

/** What a player says to a guest who is to be surprised: see surpriseParty.ts. */
export type StallId = "seenTheCarpet" | "seenTheCabinets" | "seenTheWall"

/**
 * What a player says in a snowball fight: as a ball hits them, as they throw one, and to
 * have the others go home: see snowballs.ts.
 */
export type SnowWordId = "brr" | "takeThat" | "takeItOutside"

/** What a player says to who comes by for the shoe that they left, or whose room it is in: see shoe.ts. */
export type ShoeWordId = "hereIsShoe" | "shoeIsComing" | "sorryForShoe"

/** What a player says to who comes by for their mother: see mothersBox.ts. */
export type MotherWordId = "hereIsMother" | "motherIsComing"

/** What a player says to who waits in the lobby for somebody: see otherLobby.ts. */
export type LobbyWordId = "weWillFindThem"

/** What a player says as they take Bob along: see bob.ts. */
export type BobWordId = "weWillFindJane"

/** All that a player can have over their head. */
export type SaidId =
  | (ChoiceId | KindWordId | HushId | SearchWordId | OwnWordId)
  | (GooseWordId | BeeWordId | RaccoonWordId | HiccupWordId)
  | (DogWordId | SkunkWordId | StallId)
  | BarWordId
  | (SootheId | TimeId | SnowWordId | ShoeWordId | MotherWordId | LobbyWordId)
  | BobWordId

/** What comes of a talk with who has eaten at night: see cheese.ts. */
export type CheeseOutcome =
  "leavesFood" | "mayEat" | "goesWithout" | "paysForFood" | "isLetOff"

/** What must be so for an answer to be there: see `isSo` in talking.ts. */
export type Condition =
  | "isReady"
  | "isNotReady"
  | "hasOther"
  /** Not all rooms are taken, ready or not. */
  | "hasRoom"
  | "mustStay"
  | "mayLeave"
  | "canKeep"
  | "hasBooked"
  /** Of a room that is reserved, for who offers more for it, */
  | "isForSale"
  /** and for who has reserved it. */
  | "isKept"
  | "isSold"
  | "hasInstead"
  /** Nobody has the key of the room that they say they booked. */
  | "claimedIsFree"
  /** The earring that Helen Pell looks for is at the desk: see affair.ts. */
  | "hasEarring"
  /** There is enough money for what Gordon Pell wants back. */
  | "canPayBack"
  /** They have ordered breakfast. */
  | "hasOrdered"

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
    | ("turnAway" | "sendBack" | "payOff" | "letWork")
    | ("tookMessage" | "comesCloser" | "takesOffence" | "accuse")
    | ("mayShower" | "mustWait")
    | CheeseOutcome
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

const ASK_WHO = { id: "askWhoCalled", next: "plumberSaysWho" } as const
const ASK_TOOLS = { id: "askForTools", next: "plumberSaysTools" } as const
const ASK_FAULT = { id: "askWhatsWrong", next: "plumberSaysFault" } as const
const DECIDE = [
  { id: "letHimWork", next: "plumberStarts" },
  { id: "sendHimOff", next: "plumberSentOff" },
] as const

/** A line but for its sentences. */
export type Answered = Omit<Line, "sentences">

const ASKS_FOR_TOMORROW: Answered = {
  choices: [
    { id: "keepRoom", next: "comesTomorrow", when: "canKeep" },
    { id: "noRoomTomorrow", next: "asksElsewhere" },
  ],
  isByPhone: true,
}

/** Who comes far too early can sit down first, so that isn't the last answer. */
const COMES_EARLY: Answered = {
  choices: [
    ...NEEDS_ROOM.choices.slice(0, -1),
    { id: "haveASeat", next: "dontMindMe" },
    ...NEEDS_ROOM.choices.slice(-1),
  ],
}

/** Which proof they show, and how they take it, is up to `replyOf` in talking.ts. */
const SHOW_PROOF = { id: "showProof", next: "proofNapkin" } as const
const BOOKED_ROOM: Answered = { choices: [SHOW_PROOF] }
const SHOWS_PROOF: Answered = {
  choices: [
    { id: "roomIsYours", next: "getsClaim", when: "claimedIsFree" },
    { id: "notYourRoom", next: "concedes" },
  ],
}
const SITS_IN: Answered = {
  choices: [
    SHOW_PROOF,
    { id: "weHaveRoom", next: "willWait", when: "hasRoom" },
  ],
}

const COMPLAINT: Answered = {
  choices: [
    { id: "roomIsReady", next: "willLookAgain", when: "isReady" },
    { id: "getItReady", next: "willWaitUntilReady", when: "isNotReady" },
    { id: "offerOther", next: "willWait", when: "hasOther" },
  ],
}

const BIDS: Answered = {
  choices: [
    { id: "sellRoom", next: "willWait", when: "isForSale" },
    { id: "keepReserved", next: "wantedItMore" },
  ],
}

const ASKS_FOR_RESERVED: Answered = {
  choices: [
    { id: "rightAway", next: "willWait", when: "isKept" },
    { id: "offerInstead", next: "takesOther", when: "hasInstead" },
    { id: "admitSold", next: "hasToldEverybody", when: "isSold" },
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

const shouted = (...sentences: readonly number[]): Line => ({
  ...plain(...sentences),
  isShouted: true,
})

/** Of a mouse or a bat, heard far through the hallway. */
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
    chooses: MASTER_BEDROOM,
  },
  turnedAway: { ...plain(13, 17, 34), outcome: "turnAway" },
  assigned: plain(21, 27, 24),
  reassigned: plain(31, 28, 16, 24),
  complaint: { ...COMPLAINT, sentences: [35, 39, 33] },
  complaintAgain: { ...COMPLAINT, sentences: [28] },
  waitsForKey: plain(26),
  asksForPromised: { ...NEEDS_ROOM, sentences: [30] },
  asksIfReady: { ...COMPLAINT, sentences: [29] },
  bidsForRoom: { ...BIDS, sentences: [23, 19, 28] },
  bidsAgain: { ...BIDS, sentences: [15] },
  wantedItMore: { ...plain(9, 20), outcome: "turnAway" },
  asksForReserved: { ...ASKS_FOR_RESERVED, sentences: [17, 33, 27] },
  asksForReservedAgain: { ...ASKS_FOR_RESERVED, sentences: [24] },
  takesOther: plain(29, 17),
  hasToldEverybody: { ...plain(30, 15), outcome: "turnAway" },
  willWaitUntilReady: plain(10, 14, 35),
  willLookAgain: { ...plain(10, 35), outcome: "sendBack" },
  isBetter: plain(19, 27, 23),
  settledIn: plain(43, 25),
  comesToDie: { ...NEEDS_ROOM, sentences: [22, 16] },
  needsRoomToday: { ...NEEDS_ROOM, sentences: [28, 36, 32] },
  needsRoomByDay: { ...NEEDS_ROOM, sentences: [9, 31] },
  begsForRoom: { ...NEEDS_ROOM, sentences: [34, 20, 11] },
  needsRoomEarly: { ...COMES_EARLY, sentences: [20, 21, 23] },
  dontMindMe: plain(22, 13),
  waitsSeated: plain(25, 25),
  isThatDecor: plain(31, 18),
  smellsNoCoffee: plain(21, 15),
  countsCobwebs: plain(25, 10),
  boardIsLoose: plain(26, 16),
  writesItDown: plain(24, 20),
  notOneCobweb: plain(16, 10),
  turnedAwayToday: { ...plain(14, 29), outcome: "turnAway" },
  assignedToday: plain(21, 27, 24),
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
  wakesForTowel: plain(20, 8),
  wakesForHelp: plain(20, 25),
  wakesOnceDone: plain(15, 27),
  triesToSleep: shouted(33),
  asksTheTime: shouted(30),
  stopThatClock: shouted(38),
  howManyClocks: shouted(36),
  wasOnlyTheDemo: shouted(30, 19),
  isAFeature: shouted(19, 17),
  needsRoomForClocks: { ...NEEDS_ROOM, sentences: [35, 21] },
  settledInWithClocks: plain(30, 23),
  leavesOneClock: plain(32, 21),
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
  whoIsRinging: shouted(34),
  inEveryTooth: shouted(29),
  answerThatBell: shouted(36),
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
  knowsMyWalk: shouted(28, 18),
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
  moonOnLock: criedOut(29),
  starOnLock: criedOut(33),
  heartOnLock: criedOut(31, 9),
  cloverOnLock: criedOut(30, 12),
  wrongKey: criedOut(11, 22),
  stuckHello: criedOut(6, 31),
  stuckWashing: criedOut(32),
  stuckHearsYou: criedOut(29),
  stuckSoap: criedOut(31),
  stuckLivesHere: criedOut(17, 22),
  stuckMeeting: criedOut(32),
  stuckTowels: criedOut(34),
  outSoon: shouted(19, 21),
  outAtLast: shouted(16, 18),
  doorGaveWay: shouted(21, 24),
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
  mouseHasNapkin: screamed(22, 26),
  mouseInMyBin: screamed(22),
  binRustles: shouted(35, 27),
  getItOut: screamed(23),
  busComesIn: criedOut(29, 24),
  busAsks: shouted(33),
  busFindsOne: shouted(32),
  busThanks: plain(26),
  busBlocked: plain(34),
  busStrays: shouted(21),
  busMissed: shouted(24),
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
  bat: screamed(17),
  batInMyHair: screamed(17),
  batLovesMyLamp: screamed(30),
  notSleepingInThere: screamed(26),
  putOutTheLight: screamed(39),
  batComes: screamed(23),
  sawBat: { ...plain(22), isShouted: true, isPanicked: true },
  batOut: shouted(10, 22),
  batOutAtOnce: shouted(15, 30),
  isNotMyRoom: plain(3, 34),
  isMyRoom: shouted(23, 7),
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
  slippedOnEgg: shouted(15, 35),
  introducesDog: plain(18, 32),
  thanksForWalk: plain(25, 9),
  hearsDog: shouted(25, 21),
  whatIsThatSmell: shouted(20),
  iCanTasteIt: shouted(20),
  burnMyCoat: shouted(29),
  notSoClose: plain(14, 23),
  isThatASkunk: shouted(17, 25),
  snowballHitMe: shouted(17, 33),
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
  leavesInAHurry: plain(21, 20),
  bedIsTaken: shouted(29),
  roomIsTaken: plain(27),
  talksAtDesk: plain(9, 12),
  wasInWrongRoom: {
    sentences: [27, 24],
    choices: [{ id: "sorryForThat", next: "wantsAnother" }],
  },
  wantsAnother: { ...NEEDS_ROOM, sentences: [19, 13] },
  whoAreYou: shouted(29),
  acceptsSorry: plain(20, 23),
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
  mindsNotebook: plain(27),
  asksSpelling: plain(29),
  notesIt: plain(12, 21),
  sings: { ...plain(29, 29), sung: { phrase: 0 } },
  singsOn: { ...plain(28, 27), sung: { phrase: 1 } },
  singsMore: { ...plain(30, 32), sung: { phrase: 2 } },
  singsGoodNight: { ...plain(30, 28), sung: { phrase: 3 } },
  singsSoftly: { ...plain(30, 24), sung: { phrase: 0, isSoft: true } },
  singsSoftlyOn: { ...plain(32, 28), sung: { phrase: 3, isSoft: true } },
  ...{ barCheers: plain(7), barHalf: plain(25), barLoud: shouted(25) },
  ...{ barDrunk: plain(24), barCutOff: plain(32), barNobody: plain(32) },
  townJustBar: plain(21),
  townDontGetUp: plain(37),
  townNoBags: plain(30),
  townWithThem: plain(35),
  townFull: plain(32),
  townGoodNight: plain(36),
  townHomeToBed: plain(31),
  townWaited: plain(37),
  townNotTonight: plain(30),
  townSnores: plain(21),
  townWoken: plain(28),
  waltComes: plain(30),
  waltComesBack: plain(36),
  waltOrders: plain(35),
  waltSecond: plain(21),
  waltThird: plain(41),
  waltLeaves: plain(34),
  doloresComes: plain(35),
  doloresComesBack: plain(33),
  doloresOrders: plain(40),
  doloresSecond: plain(38),
  doloresThird: plain(28),
  doloresLeaves: plain(32),
  merleComes: plain(30),
  merleComesBack: plain(40),
  merleOrders: plain(34),
  merleSecond: plain(32),
  merleThird: plain(41),
  merleLeaves: plain(42),
  townWantsRoom: plain(43),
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
  isTheOther: plain(18),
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
  ramonaComes: shouted(12, 21),
  ramonaNext: plain(6, 5),
  ramonaEatsOff: plain(31, 23),
  ramonaIdle: plain(26, 20),
  ramonaLeaves: plain(19, 11),
  mortimerComes: shouted(12, 20),
  mortimerNext: plain(9, 13),
  mortimerLaidOut: plain(23, 18),
  mortimerIdle: plain(19, 27),
  mortimerLeaves: plain(26, 10),
  chefComes: shouted(26),
  chefPraisesEggs: plain(15, 23),
  chefCalls: shouted(10, 27),
  chefWantsWay: shouted(18, 26),
  chefInsulted: plain(25, 25),
  chefFindsBurnt: shouted(35),
  chefEatsIt: plain(22, 15),
  chefInDark: plain(25),
  chefIdle: plain(21, 20),
  chefLeaves: plain(25, 21),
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
  wearsFourTowels: {
    sentences: [23, 33, 30],
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  wearsTheCurtains: {
    sentences: [38, 28],
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  seesTheirBreath: {
    sentences: [35, 34],
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  whoLetTheFireOut: shouted(35),
  mustacheIsFrozen: shouted(29),
  putWoodOnTheFire: shouted(27),
  myTeaIsSolid: shouted(26),
  canFeelMyToes: plain(36, 10),
  dontLetItGoOut: plain(15, 36),
  notMovingTillSpring: plain(36),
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
  leftBox: {
    sentences: [39, 35, 21],
    choices: [
      { id: "sheIsRightHere", next: "comesForMother" },
      { id: "whoIsInTheBox", next: "motherIsInIt" },
    ],
    isByPhone: true,
  },
  motherIsInIt: { ...plain(36, 35, 37), isByPhone: true },
  comesForMother: { ...plain(37, 20, 37), isByPhone: true },
  cameForBox: plain(15, 26),
  waitsForBox: plain(10, 38),
  getsBox: plain(22, 31),
  getsBoxCold: plain(16, 32),
  looksForJane: shouted(6),
  youAreNotJane: plain(17),
  areYouJane: plain(15, 29),
  softWall: plain(23, 31),
  wallWasSoft: plain(14, 12),
  thereSheIs: plain(32),
  noJaneAtAll: plain(35, 25),
  wasAsleep: shouted(18, 20),
  notYourDoor: shouted(14, 34),
  noJaneHere: shouted(25, 28),
  tryNextDoor: shouted(23, 30),
  isHerBob: shouted(19, 34),
  lostBob: {
    sentences: [29, 45, 19],
    choices: [{ id: "willBringBob", next: "waitsUpForBob" }],
    isByPhone: true,
  },
  nobodyCounts: plain(28),
  oneMoreSlice: plain(15, 25),
  asleepInAMinute: plain(27),
  goesNowhere: {
    sentences: [23, 29],
    choices: [
      { id: "sayGoodNight", next: "goesHungry" },
      { id: "goAhead", next: "getsMore" },
    ],
    isStopped: true,
  },
  ateHalf: {
    sentences: [24, 24],
    choices: [
      { id: "sayGoodNight", next: "goesHungry" },
      { id: "goAhead", next: "getsMore" },
    ],
    isStopped: true,
  },
  goesHungry: { ...plain(14, 24), outcome: "leavesFood" },
  getsMore: { ...plain(17, 21), outcome: "mayEat" },
  ownsUp: {
    sentences: [11, 31],
    choices: [
      { id: "youHadYours", next: "wentWithout", when: "hasOrdered" },
      { id: "ontoYourBill", next: "paysForCheese" },
      { id: "neverMindIt", next: "isLetOff" },
    ],
    isStopped: true,
  },
  wentWithout: { ...plain(12, 21), outcome: "goesWithout" },
  paysForCheese: { ...plain(10, 23), outcome: "paysForFood" },
  isLetOff: { ...plain(22, 22), outcome: "isLetOff" },
  waitsUpForBob: { ...plain(8, 26), isByPhone: true },
  // What can be seen and heard there tells which of the inns it is.
  inMillLobby: {
    sentences: [28, 28, 14],
    choices: [
      { id: "whatDoYouSee", next: "seesMill" },
      { id: "whatDoYouHear", next: "hearsMill" },
    ],
    isByPhone: true,
  },
  backInMillLobby: {
    sentences: [30, 22],
    choices: [
      { id: "whatDoYouSee", next: "seesMill" },
      { id: "whatDoYouHear", next: "hearsMill" },
    ],
    isByPhone: true,
  },
  seesMill: {
    sentences: [43, 34],
    choices: [
      { id: "whatDoYouHear", next: "hearsMill" },
      { id: "itsTheMill", next: "readsTheSign" },
      { id: "itsTheLighthouse", next: "signSaysNo" },
      { id: "itsTheStag", next: "signSaysNo" },
    ],
    isByPhone: true,
  },
  hearsMill: {
    sentences: [38, 31],
    choices: [
      { id: "whatDoYouSee", next: "seesMill" },
      { id: "itsTheMill", next: "readsTheSign" },
      { id: "itsTheLighthouse", next: "signSaysNo" },
      { id: "itsTheStag", next: "signSaysNo" },
    ],
    isByPhone: true,
  },
  inLighthouseLobby: {
    sentences: [22, 31, 24],
    choices: [
      { id: "whatDoYouSee", next: "seesLighthouse" },
      { id: "whatDoYouHear", next: "hearsLighthouse" },
    ],
    isByPhone: true,
  },
  backInLighthouseLobby: {
    sentences: [36, 21],
    choices: [
      { id: "whatDoYouSee", next: "seesLighthouse" },
      { id: "whatDoYouHear", next: "hearsLighthouse" },
    ],
    isByPhone: true,
  },
  seesLighthouse: {
    sentences: [37, 26],
    choices: [
      { id: "whatDoYouHear", next: "hearsLighthouse" },
      { id: "itsTheMill", next: "signSaysNo" },
      { id: "itsTheLighthouse", next: "readsTheSign" },
      { id: "itsTheStag", next: "signSaysNo" },
    ],
    isByPhone: true,
  },
  hearsLighthouse: {
    sentences: [23, 33],
    choices: [
      { id: "whatDoYouSee", next: "seesLighthouse" },
      { id: "itsTheMill", next: "signSaysNo" },
      { id: "itsTheLighthouse", next: "readsTheSign" },
      { id: "itsTheStag", next: "signSaysNo" },
    ],
    isByPhone: true,
  },
  inStagLobby: {
    sentences: [29, 28, 31],
    choices: [
      { id: "whatDoYouSee", next: "seesStag" },
      { id: "whatDoYouHear", next: "hearsStag" },
    ],
    isByPhone: true,
  },
  backInStagLobby: {
    sentences: [31, 12],
    choices: [
      { id: "whatDoYouSee", next: "seesStag" },
      { id: "whatDoYouHear", next: "hearsStag" },
    ],
    isByPhone: true,
  },
  seesStag: {
    sentences: [40, 23],
    choices: [
      { id: "whatDoYouHear", next: "hearsStag" },
      { id: "itsTheMill", next: "signSaysNo" },
      { id: "itsTheLighthouse", next: "signSaysNo" },
      { id: "itsTheStag", next: "readsTheSign" },
    ],
    isByPhone: true,
  },
  hearsStag: {
    sentences: [41, 19],
    choices: [
      { id: "whatDoYouSee", next: "seesStag" },
      { id: "itsTheMill", next: "signSaysNo" },
      { id: "itsTheLighthouse", next: "signSaysNo" },
      { id: "itsTheStag", next: "readsTheSign" },
    ],
    isByPhone: true,
  },
  readsTheSign: { ...plain(36, 23, 22), isByPhone: true },
  signSaysNo: { ...plain(30, 27, 35), isByPhone: true },
  meetsInLobby: plain(15, 39),
  worriesInLobby: plain(36, 29),
  staysInLobby: plain(34, 26),
  leavesLobby: plain(18, 30),
  isInAnother: plain(27, 17),
  findsThem: plain(28),
  wasHereAllAlong: plain(22),
  fetchesMother: plain(24, 28),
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
  givesUpOnBreakfast: plain(10, 24),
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
  phonesLuggageDown: {
    sentences: [31, 33],
    choices: [
      { id: "seeToIt", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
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
  bookedRoom: { ...BOOKED_ROOM, sentences: [33, 14] },
  proofNapkin: { ...SHOWS_PROOF, sentences: [29, 31, 30] },
  proofLetter: { ...SHOWS_PROOF, sentences: [29, 31, 24] },
  proofPostcard: { ...SHOWS_PROOF, sentences: [23, 31, 37] },
  proofOtherInn: { ...SHOWS_PROOF, sentences: [28, 36, 31] },
  proofLastYear: { ...SHOWS_PROOF, sentences: [22, 35, 34] },
  proofWetInk: { ...SHOWS_PROOF, sentences: [28, 31, 36] },
  getsClaim: plain(31, 27),
  concedes: plain(3, 28),
  sitsDown: plain(34, 29),
  sitsIn: { ...SITS_IN, sentences: [20, 36] },
  chantsRoom: shouted(28),
  chantsWhen: shouted(31),
  chantsFloor: shouted(39),
  chantsKnees: shouted(31),
  endsSitIn: plain(21, 31),
  neilArrives: { ...NEEDS_ROOM, sentences: [39, 36, 28, 36] },
  carlaArrives: { ...NEEDS_ROOM, sentences: [42, 37, 44] },
  neilTurnedAway: { ...plain(22, 28), outcome: "turnAway" },
  carlaTurnedAway: { ...plain(20, 17), outcome: "turnAway" },
  hearsHerNotSleeping: { ...plain(35), isShouted: "everywhere" },
  snoreIsOpinion: { ...plain(44), isShouted: "everywhere" },
  toStopCoughing: { ...plain(27), isShouted: "everywhere" },
  toStopWhistling: { ...plain(45), isShouted: "everywhere" },
  neilComplains: plain(38),
  carlaComplains: plain(36, 9),
  neilIsPleased: plain(37, 18),
  carlaIsPleased: plain(43, 17),
  neilLeaves: plain(20, 21),
  carlaLeaves: plain(38, 31),
  neilLeavesCross: plain(37, 34),
  carlaLeavesCross: plain(29, 38),
  asksForHisTowel: {
    sentences: [41, 29],
    choices: [
      { id: "bringTowel", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  asksForHisCoffee: {
    sentences: [37, 36],
    choices: [
      { id: "bringCoffee", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
  asksForHisSheets: {
    sentences: [39, 31],
    choices: [
      { id: "bringSheets", next: "thanksOnPhone" },
      { id: "onMyWay", next: "thanksOnPhone" },
    ],
    isByPhone: true,
  },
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
  ...STORY_LINES,
}
