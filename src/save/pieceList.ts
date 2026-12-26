/*
 * The pieces of text that have a character of their own in save codes, each by its place here:
 * see pieces.ts. They are what most lengthened codes on 2026-12-26, and are frozen since.
 * Players have codes that go by them, so none may move, go or be added, also when the game has
 * no such line, field or thing any more. Nothing new belongs here either: it is packed as it is.
 */

const piecesIn = (text: string): readonly string[] => text.trim().split(/\s+/)

/** Those with the characters that JSON never has as they are, from U+0000 on. */
export const SHORTEST = piecesIn(`
  "room": "x": ,"y": "lobby" {"room":"lobby","x": "guest- :true ","place": null "place": "id":
  "alarm": "is": "random": "day": "unanswered": "waited": "kind": "nearWebs": "wrong":
  "awaitsLuggage": "doing": "room-5" "ordinary" "room-3" "hallway" "done":true {"id":"egg-
  {"done":true} "holdall-1-guest- "room-2" "room-4"
`)

/** And those with the characters from U+0080 on. */
export const SHORT = piecesIn(`
  ,"state":{"step": "goose":"gone" "mice":{"room-3":"gone"} "arrivals": "bins": "boards":
  "closedRooms": "cups": "doors": "earned": "fire": "fixtures": "goose": "gooseReturns": "grudge":
  "guests": "hen": "inspections": "keys": "laundry": "litter": "luggage": "maid": "mice": "mud":
  "paidUp": "payments": "phone": "playFrom": "players": "power": "raccoon": "reopensOn": "spent":
  "stormHit": "takenBefore": "towels": "trevor": "troubles": "valued": "visit": "wind": "back":
  "board": "calls": "clogged": "does": "due": "eggs":[ "from": "inAll": "inSince": "laid": "line":
  "lasts": false "loot": "missed": "mortgage": "onDay": "rings": "seen": "sheets": "shift":
  "shop": "sits": "smokes": "step": "until": "wages": "washer": "web": "what": "bird":{"place":
  "here":{"place": "shift":{"from": "way":[ {"at": {"kind":"player","id":" {"kind":"used"}
  {"kind":"inWash"} {"linen":"used"} {"linen":"none"} "at": "bellSteps": "bitten": "busy":
  "busyUntil": "by": "calledAt": "choice": "decided": "gooseBit": "kept": "left": "luggageCame":
  "moveX": "moveY": "named": "nearBoards": "outing": "plumber": "said": "says": "seat":
  "seesLitter": "shut": "sinceMud": "slipped": "steps": "through": "waited":null,"unanswered":
  "waited":2400, "wrong":"both" "luggageCame":"late" "outing":{"at": "says":{"line":"
  "plumber":{"isReal": "knows":" ","since": "soaked-guest" "named":"edgar" "named":"kevin"
  "named":"percy" "sleeper-room- {"room":"hallway","x": {"room":"room-1","x":
  {"room":"room-2","x": {"room":"room-3","x": {"room":"room-4","x": {"room":"room-5","x":
  {"room":"street","x": {"room":"manager-room","x": null,"lobby", "manager-room" "room-1" "street"
  "supply-closet" "hallway/lobby" "hallway/supply-closet" "lobby/manager-room" "lobby/street"
  "hallway/room-1" "hallway/room-2" "hallway/room-3" "hallway/room-4" "hallway/room-5" "easygoing"
  "hurried" "earlyBird" "nightOwl" "partyAnimal" "work" "vacation" "party" "rest" "comeIn" "wait"
  "walk" "inspect" "stay" "return" "complain" "bringKey" "checkOut" "leave" "goOut" "out"
  "comeBack" "goSit" "sit" "goUp" "goAsk" "ask" "plumb" "reading" "working" "sleeping" "toBed"
  "both" "mess" "first" "later" "late" "inTime" "noticed" "coffee" "towel" "bin" "toilet" "sheets"
  "cobweb" "ready" "couldChoose" "complained" "longWait" "disturbed" "woken" "heardSinging"
  "heardChoir" "heardWasher" "heardKaraoke" "heardHiccups" "hiccupsCured" "heardAlarm" "ignored"
  "sawLitter" "sawCobwebs" "sawBrokenFloor" "doorLeftOpen" "mouse" "mouseGoneAtOnce" "sawMouse"
  "sawRaccoon" "trevorHome" "trevorGone" "gooseBit" "slipped" "stung" "heardBell" "lateWish"
  "leftOut" "noCoffee" "missedTaxi" "madeUp" "notMadeUp" "expectedMore" "luggageSoon"
  "luggageLate" "carriedLuggage" "cookies" "bathrobes" "coaxed" "carriedOut" "holdall-2-guest-
  "holdall-3-guest- "suitcase-1-guest- "suitcase-2-guest- "suitcase-3-guest- "wrapper-
  "coffee-machine": "bed-3": "room-3-towels": -pillow": "good-goldClock" "good-vase"
  "good-candlestick" "good-bust" "good-gramophone" "mud:mud- "litter: "web: "board: "after":
  "again": "ajar": "alone": "answer": "asked": "asks": "astray": "ate": "awake": "bags": "balls":
  "barks": "bat": "batComesBy": "bedWaits": "bees": "began": "bell": "bids": "blocked": "booked":
  "bookedAt": "bookings": "breakfast": "brokenBed": "buckets": "bus": "call": "came": "cans":
  "carries": "cat": "checkOutAt": "choir": "claims": "comes": "costs": "count": "cup": "dark":
  "dog": "dogComesOn": "door": "dropsAt": "dryer": "duet": "early": "ends": "envy": "far": "fed":
  "fedUp": "feud": "feudWaits": "fighters": "flies": "foam": "freedAt": "friends": "geyser":
  "goes": "goesHome": "guest": "hallMud": "heard": "heldBy": "hiccups": "hiccupsAt": "hides":
  "home": "hour": "hourOff": "how": "hurry": "inBed": "innOwns": "inspector": "jobs": "keepsakes":
  "kitchen": "last": "lays": "leaks": "leaves": "lockedIn": "look": "looked": "looks": "mark":
  "message": "met": "mudLeft": "mug": "nap": "newBed": "next": "nextAt": "noted": "numbers":
  "oldKeys": "on": "openSince": "opensOn": "over": "owner": "pair": "parrot": "partyWaits":
  "pileUp": "pottersTo": "prints": "priscilla": "priscillaWaits": "proof": "reads": "reservation":
  "reserves": "rests": "reviewer": "riders": "ring": "ringsAt": "rises": "rooms": "seanceBy":
  "seats": "seenBy": "served": "shoe": "shower": "singersGo": "sitsIn": "skunk": "sleepwalks":
  "smoke": "smokedOut": "snack": "snowFight": "soundUntil": "spare": "spots": "spreadsFrom":
  "stolen": "stop": "stopped": "stormIn": "stuckAt": "takes": "taxiAt": "then": "thick": "thief":
  "thiefWaits": "tips": "tipsy": "to": "toddler": "toddlerWaits": "toilets": "told": "took":
  "trainAt": "upset": "valuer": "version": "voice": "walker": "wants": "warmth": "webs":
  "wedding": "went": "were": "who": "with": "wontLeave": "writes": "about" "andStayOut"
  "askForTools" "askWhatsWrong" "asks" "atMachine" "badly" "bangs" "bed" "bell" "caller" "carla"
  "carried" "charges" "clean" "clover" "desk" "dog" "dressed" "dryLinen" "enters" "floor"
  "follows" "foundOut" "fussy" "getCoffee" "giggles" "gloats" "goIn" "goSteal" "goes" "goesHome"
  "guest" "heart" "heels" "henParty" "hisses" "holdsOut" "home" "homes" "honks" "hotWaterForTwo"
  "inPajamas" "itFollowsMe" "lastYear" "leaves" "letter" "lost" "loudly" "mug" "napkin" "naps"
  "neil" "never" "notReady" "notYet" "off" "onWay" "otherInn" "ouch" "outside" "panics" "planner"
  "postcard" "potter" "protest" "rests" "returnTowel" "roams" "runs" "sally" "shakes" "showers"
  "sitting" "stalks" "star" "strays" "stripBed" "struts" "stuck" "swapWash" "takeDry" "takeTowel"
  "takeUsedTowels" "takesBed" "theLights" "thermos" "toAsk" "toDesk" "toLose" "toShower" "toast"
  "told" "trembles" "unseen" "waits" "wakes" "walks" "washLinen" "wedding" "wet" "wetInk"
  "needsRoom" "coldAndTired" "needsRoomAgain" "needsRoomImpatient" "needsRoomAngry" "callsOut"
  "callsOutAngry" "givesUp" "willWait" "willWaitLonger" "choosesMaster" "turnedAway" "assigned"
  "reassigned" "complaint" "complaintAgain" "waitsForKey" "asksForPromised" "asksIfReady"
  "bidsForRoom" "bidsAgain" "wantedItMore" "asksForReserved" "asksForReservedAgain" "takesOther"
  "hasToldEverybody" "willWaitUntilReady" "willLookAgain" "isBetter" "settledIn" "comesToDie"
  "needsRoomToday" "needsRoomByDay" "needsRoomEarly" "dontMindMe" "waitsSeated" "isThatDecor"
  "smellsNoCoffee" "countsCobwebs" "boardIsLoose" "writesItDown" "notOneCobweb" "turnedAwayToday"
  "assignedToday" "reassignedToday" "isBetterToday" "settledInToday" "percyArrives" "percyGetsKey"
  "percySettlesIn" "percyLeaves" "turnedAwayFull" "getOut" "getOutAgain" "stillThere"
  "triesToSleep" "asksTheTime" "stopThatClock" "howManyClocks" "wasOnlyTheDemo" "isAFeature"
  "needsRoomForClocks" "settledInWithClocks" "leavesOneClock" "twoToTheStation" "isThisMyStop"
  "neverMetThisSheep" "wokeInHallway" "whoIsInMyBed" "whatAreYouDoing" "comeBackLater"
  "dontYouKnock" "doYouMind" "getOutNow" "whyStillHere" "leaveMeAlone" "whoTurnedOffTheLights"
  "cannotSeeMyHand" "isTheDarkExtra" "tryTheFuseBox" "stubbedMyToe" "lickedMyFoot" "whoIsRinging"
  "inEveryTooth" "answerThatBell" "wasOnLastPage" "whoseHandIsThis" "wasNotMyCoffee"
  "whoIsBreathingOnMe" "whatWasThat" "readFireNotice" "coffeeWouldHelp" "countedTheBoards"
  "wantsAnotherSky" "heardOfHisBoat" "socksAreLouder" "saidJustAShower" "beFirmWithIt"
  "wouldRatherBeWet" "angryInRoom" "leafInMyMouth" "doorAgain" "isThatAGoose" "knowsMyWalk"
  "didItBite" "lightAgain" "smokeEverybodyOut" "isThatBreakfast" "isItMe" "isTheStreetExtra"
  "paidForABed" "nobodyLookAtMe" "toiletRunsOver" "waterEverywhere" "bringAMop" "moonOnLock"
  "starOnLock" "heartOnLock" "cloverOnLock" "wrongKey" "stuckHello" "stuckWashing" "stuckHearsYou"
  "stuckSoap" "stuckLivesHere" "stuckMeeting" "stuckTowels" "outSoon" "outAtLast" "doorGaveWay"
  "toiletErupts" "toiletGurgles" "slippersSwim" "ringWentDown" "needsPlunger" "thirtyYears"
  "thereItIs" "getsRingBack" "ringIsGone" "washerWakes" "washerKnocks" "washerPasses" "bedBroke"
  "spareInCloset" "sleepsOnFloor" "bedIsHere" "bedIsHereLate" "takesYourBed" "whatIsThatNoise"
  "mouseIsHuge" "mouseLookedAtMe" "mouseOnMyFoot" "mouseHasNapkin" "mouseInMyBin" "binRustles"
  "getItOut" "busComesIn" "busAsks" "busFindsOne" "busThanks" "busBlocked" "busStrays" "busMissed"
  "mouseComes" "givesAllAway" "helpYourselves" "wantsItBack" "missesHerThings" "hasOneBack"
  "hasAllBack" "leavesTheRest" "ifSheInsists" "saidToTakeOne" "wouldHaveWantedIt" "beesInMyRoom"
  "beesStungMe" "trevorIsOut" "notTheLady" "wearsABowTie" "trevorFollows" "trevorIsHome"
  "trevorWasChased" "trevorIsGone" "hiccups" "hiccupsAskForScare" "hiccupsWatchDoor" "sawYouCreep"
  "drinksWater" "scaredOutOfThem" "bat" "batInMyHair" "batLovesMyLamp" "notSleepingInThere"
  "putOutTheLight" "batComes" "sawBat" "batOut" "batOutAtOnce" "isNotMyRoom" "isMyRoom"
  "cannotSeeMyShoes" "trodOnSomething" "whoseBathIsThis" "rainsOnMyBed" "isAnybodyThere"
  "somethingChatters" "thatWasMyKnee" "askWhereTheSpoonsAre" "holdsMyHand" "itHearsUs"
  "itIsInTheRoom" "wontGoUpYet" "areThoseMine" "sheSaidGoodnight" "toddlerRanOff" "toddlerIsBack"
  "toddlerWoreOut" "gooseBitMe" "slippedOnEgg" "introducesDog" "thanksForWalk" "hearsDog"
  "whatIsThatSmell" "iCanTasteIt" "burnMyCoat" "notSoClose" "isThatASkunk" "snowballHitMe"
  "mouseOut" "mouseOutAtOnce" "checksOut" "checksOutAgain" "goodbyeHappy" "goodbye"
  "goodbyeUnhappy" "leavesKey" "wontLeave" "holdsOutForCoffee" "holdsOutForTowel" "takesThePay"
  "inNoHurry" "goesHappily" "sheetsAreGone" "givesIn" "leavesInAHurry" "bedIsTaken" "roomIsTaken"
  "talksAtDesk" "wasInWrongRoom" "wantsAnother" "whoAreYou" "acceptsSorry" "callsTrain"
  "needsTrain" "offToTrain" "runsToTrain" "isMiserable" "regretsComing" "longsToLeave"
  "asksToShutDoor" "doorWasOpen" "anybodyCouldWalkIn" "saysHello" "asksToPass" "isNoBother"
  "isThatYou" "eyesFollowMe" "whatDidItCost" "hums" "humsAgain" "lovesMornings" "upForHours"
  "nightIsYoung" "notTiredYet" "yawns" "nearlyAsleep" "headHurts" "isTooBright" "dutyCalls"
  "mustNotBeLate" "doneForToday" "putsFeetUp" "muchToSee" "forgetsHome" "dressedToDance"
  "dontWaitUp" "couldDoWithCoffee" "nobodyBeforeCoffee" "hadToGetOut" "stretchesLegs"
  "mindsNotebook" "asksSpelling" "notesIt" "sings" "singsOn" "singsMore" "singsGoodNight"
  "singsSoftly" "singsSoftlyOn" "choirBegins" "choirGoesOn" "choirSwells" "choirEnds"
  "choirThanks" "choirSulks" "saysSorry" "snoresInWardrobe" "snoresInBath" "snoresInCart"
  "snoresBehindSettee" "snoresInCoats" "snoresInYourBed" "taxiNow" "taxiGone" "isTheOther"
  "whereIsEverybody" "wallClockIsSlow" "watchIsNeverWrong" "upSinceFiveTwice" "couldHaveSlept"
  "foundOutTheTime" "ohMyBack" "goesAsFastAsSheCan" "youShouldSeeWhatTheyLeave" "isOnHerBreak"
  "fiveMoreMinutes" "hasBusToCatch" "willBeDirtyTomorrow" "isGarbageDay" "worksFullDays"
  "worksShortDays" "chewsGum" "losesGum" "gumSticks" "gumIsNoCigarette" "mayHaveCoffee"
  "losesCoffee" "noCoffeeNoHurry" "wontMakeAny" "hiredLyle" "gotRidOfLyle" "toldYouSo"
  "hearsNoLyle" "wouldHaveSatAbout" "seesLyle" "isThatWork" "missedOne" "stillFirstJob"
  "walksAroundIt" "isAPleasure" "isCalledFloor" "leftItForHer" "stillFirstRoom" "justFixedThat"
  "comesFromBank" "listsThat" "listsMore" "findsNoMoneyFunny" "likesATour" "goesOnAlone"
  "bankWillBeGlad" "findsNothingHere" "inspectorComes" "notesMouse" "notesBin" "notesMud"
  "notesLitter" "notesWeb" "notesBoard" "inspectorChats" "inspectorChatsOn" "inspectorDrinks"
  "inspectorSeesThrough" "inspectorHadCoffee" "inspectorPasses" "inspectorFines" "wearsFourTowels"
  "wearsTheCurtains" "seesTheirBreath" "whoLetTheFireOut" "mustacheIsFrozen" "putWoodOnTheFire"
  "myTeaIsSolid" "canFeelMyToes" "dontLetItGoOut" "notMovingTillSpring" "asksForTowel"
  "asksForCoffee" "enviesCoffee" "saysToiletBlocked" "saysBinIsFull" "saysCobweb" "asksForSheets"
  "thanksOnPhone" "plannerAsks" "hensAsk" "fussyAsks" "thermosAsks" "comesTomorrow"
  "asksElsewhere" "hasBooked" "hensArrive" "fussyArrives" "thermosArrives" "turnedAwayBooked"
  "asksForTowelAtDesk" "toiletBlockedAtDesk" "asksForCoffeeAtDesk" "binIsFullAtDesk"
  "cobwebAtDesk" "asksForSheetsAtDesk" "thanksAtDesk" "neverMind" "leftShoe" "cameForShoe"
  "waitsForShoe" "getsShoe" "leavesWithoutShoe" "forgivesForShoe" "comesForShoe" "getsTowel"
  "getsTowelLate" "toiletWorks" "toiletWorksLate" "getsCoffee" "getsCoffeeLate" "getsBinEmptied"
  "getsBinEmptiedLate" "getsCobwebSwept" "getsCobwebSweptLate" "getsSheets" "getsSheetsLate"
  "lovesBreakfast" "breakfastIsBurnt" "breakfastIsLate" "breakfastIsCold" "givesUpOnBreakfast"
  "portersTowel" "portersToilet" "portersCoffee" "portersBin" "portersCobweb" "portersSheets"
  "promisedTowel" "promisedCoffee" "promisedSheets" "promisedNoMore" "wasQuicker" "rangTooShort"
  "findsRoomMadeUp" "findsRoomNotMadeUp" "buysSnack" "plumberOffers" "plumberSaysWho"
  "plumberSaysTools" "plumberSaysFault" "plumberFumblesWho" "plumberFumblesTools"
  "plumberFumblesFault" "plumberStarts" "plumberSentOff" "plumberHelpsHimself" "plumberAtWork"
  "plumberDone" "plumberDoneWell" "madeItWorse" "isThatToLieThere" "somebodyCouldTrip"
  "doesNobodyTidy" "notMyLuggage" "wantsLuggage" "wantsLuggageStill" "wantsLuggageNow"
  "getsLuggageSoon" "getsLuggage" "getsLuggageLate" "asksLuggageDown" "asksLuggageDownAgain"
  "getsLuggageDown" "asksToShower" "goesToShower" "waitsForShower" "isItMyTurn" "waitsNoLonger"
  "humsInShower" "isIceCold" "soapInMyEars" "whoUsedItAll" "whatKindOfInn" "machineIsEmpty"
  "onlyWantedOne" "smellsGood" "justWhatINeeded" "hasReservation" "charmingPlace" "noRush"
  "helpsHimself" "wontMind" "getsTheKids" "sleptWell" "itsABirthday" "needsToHide" "lightsMustGo"
  "whereDoIHide" "cantStayDown" "lightsAreOn" "stopBreathing" "surprise" "forYourTrouble"
  "surpriseAnyway" "wrongWeek" "goesDown" "likesCarpet" "likesCabinets" "seesAWall" "isSurprised"
  "sawItAll" "whatDidIMiss" "napArrives" "napRun" "napDoor" "napPhone" "napBell" "napShout"
  "napTread" "napThanks" "napNoPay" "weddingAsks" "weddingSeat" "weddingMud" "weddingFire"
  "weddingCoffee" "weddingNotReady" "weddingBegins" "weddingRing" "weddingWed" "weddingRuined"
  "whatThe" "whoseAreThese" "askedForQuiet" "thereAreMore" "looksOut" "looksOutToo" "looksOutLast"
  "wantsMaster" "wasHereFirst" "noIWas" "isWettest" "toBackOfLine" "stopShoving" "heldDoorForYou"
  "hasBadBack" "overDeadBody" "bookedRoom" "proofNapkin" "proofLetter" "proofPostcard"
  "proofOtherInn" "proofLastYear" "proofWetInk" "getsClaim" "concedes" "sitsDown" "sitsIn"
  "chantsRoom" "chantsWhen" "chantsFloor" "chantsKnees" "endsSitIn" "neilArrives" "carlaArrives"
  "neilTurnedAway" "carlaTurnedAway" "hearsHerNotSleeping" "snoreIsOpinion" "toStopCoughing"
  "toStopWhistling" "neilComplains" "carlaComplains" "neilIsPleased" "carlaIsPleased" "neilLeaves"
  "carlaLeaves" "neilLeavesCross" "carlaLeavesCross" "asksForHisTowel" "asksForHisCoffee"
  "asksForHisSheets" "tellsOfMap" "tellsOfLake" "tellsOfShouting" "tellsOfSandwich"
  "tellsOfGettingLost" "tellsOfSeat" "asksAboutMap" "asksAboutLake" "asksAboutShouting"
  "asksAboutSandwich" "asksAboutGettingLost" "asksAboutSeat" "wontSpeakFirst" "warmsToIt"
  "takesItBadly" "wantsMessenger" "wantsToHear" "makesUp" "makesUpToo" "hadEnough" "hadEnoughToo"
  "whatIsIt" "likewise" "goodbyeWithLoot" "nothingToSee" "isForAFriend" "foundItLikeThis"
  "isInsulted" "isCaught" "hungover" "quarreled" "keptApart" "heardQuarrel" "washerBanged"
  "wrongRoom" "strangerCameIn" "foundInBed" "inFoam" "wetBed" "heardDog" "dogWalked"
  "smelledSkunk" "lostWay" "strangerIn" "stuckLong" "letOutSoon" "wetSlippers" "coldShower"
  "smokedOut" "sawGhost" "goodSeance" "snowed" "toddlerBack" "toddlerLate" "accused" "wasCold"
  "notReserved" "hourEarly" "coopedUp" "goodBreakfast" "burntBreakfast" "lateBreakfast"
  "coldBreakfast" "noBreakfast" "likedLobby" "satIn" "madePeace" "stillNotSpeaking" "goodParty"
  "partySpoiled" "ringBack" "ringLost" "newBedSoon" "noNewBed" "keepsakesBack" "keepsakesLost"
  "least" "most" "longCord" "properPlunger" "fuseLabels" "biggerBins" "doormat" "spareLinen"
  "bigCoffeeMachine" "goodHammer" "oiledHinges" "betterPipes" "lobbySofa" "deskCookies"
  "doorClosers" "tipJar" "fasterWasher" "vendingMachine" "earplugs" "portrait" "parrot" "cat"
  "karaoke" "kitchen" "goodBroom" "betterMop" "runningShoes" "basket" "keyRing" "bed:room-1"
  "bed:room-2" "bed:room-3" "bed:room-4" "bed:room-5" "bed-1": "room-1-towels": "room-1-pillow":
  "bed-2": "room-2-towels": "room-2-pillow": "room-3-pillow": "bed-4": "room-4-towels":
  "room-4-pillow": "bed-5": "room-5-towels": "room-5-pillow": "phonesLuggageDown" "readyLights"
  "begsForRoom" "leftBox" "motherIsInIt" "comesForMother" "cameForBox" "waitsForBox" "getsBox"
  "getsBoxCold" "looksForJane" "youAreNotJane" "areYouJane" "softWall" "wallWasSoft" "thereSheIs"
  "noJaneAtAll" "wasAsleep" "notYourDoor" "noJaneHere" "tryNextDoor" "isHerBob" "lostBob"
  "waitsUpForBob" "inMillLobby" "backInMillLobby" "seesMill" "hearsMill" "inLighthouseLobby"
  "backInLighthouseLobby" "seesLighthouse" "hearsLighthouse" "inStagLobby" "backInStagLobby"
  "seesStag" "hearsStag" "readsTheSign" "signSaysNo" "meetsInLobby" "worriesInLobby"
  "staysInLobby" "leavesLobby" "isInAnother" "findsThem" "wasHereAllAlong" "fetchesMother"
  "nobodyCounts" "oneMoreSlice" "asleepInAMinute" "goesNowhere" "ateHalf" "goesHungry" "getsMore"
  "ownsUp" "wentWithout" "paysForCheese" "isLetOff" "ramonaComes" "ramonaEatsOff" "ramonaIdle"
  "ramonaLeaves" "ramonaNext" "mortimerComes" "mortimerNext" "mortimerLaidOut" "mortimerIdle"
  "mortimerLeaves" "smithArrives" "smithAsks" "smithPays" "smithSighs" "smithLeaves"
  "biancaArrives" "biancaLeaves" "biancaNoShow" "itsABrochure" "smithGetsEarring" "helenPhones"
  "helenBelieves" "helenUnderstands" "helenIsTold" "jonesArrives" "helenArrives"
  "helenArrivesKnowing" "helenSits" "helenDoubts" "helenGivesUp" "biancaIsBack" "biancaGoesUp"
  "biancaWaits" "biancaAgain" "biancaGoesHome" "helenAsks" "helenIsAtEase" "helenKnows"
  "helenEnjoys" "helenGetsEarring" "helenCollides" "helenSeesEarrings" "helenLeavesTold"
  "helenLeavesSecret" "helenLeavesCollided" "biancaIsCaught" "gordonIsFine" "gordonEnjoys"
  "gordonIsWarned" "gordonIsCaught" "gordonIsThrownOut" "gordonWantsMoney" "gordonIsPaid"
  "gordonIsRefused" "gordonOnSettee" "gordonLeavesCollided" "gordonTips" "gordonBooks"
  "gordonIsBooked" "gordonSulks" "brownArrives" "brownArrivesSulking" "brownIsPleased"
  "brownIsHurt" "brownLeaves" "gordonOffers" "gordonIsSaved" "gordonHopes" "helenAsksAgain"
  "helenHangsUp" "helenHopedSooner" "helenKnowsAlready" "helenComesBack" "helenGetsRoom"
  "helenSeesRoom" "helenSleptWell" "helenSleptElsewhere" "helenOnBusiness" "helenLeavesBusiness"
  "buyerOneArrives" "buyerTwoArrives" "pellArrives" "pellSettles" "pellLeaves" "pellIsAlone"
  "helenForKeys" "helenTakesKeys" "helenWaits" "helenIsWaiting" "helenGivesUpKeys" "gordonIsUp"
  "gordonTalks" "helenListens" "gordonGoesOn" "helenGoesOn" "helenDrivesHome" "gordonDrivesBehind"
  "gordonAsUsual" "gordonLeavesAgain" "helenAsUsual" "helenLeavesAgain" "biancaIsGuest"
  "biancaIsOff" "biancaSlept" "cardFromGreen" "cardOfGlass" "cardFromHelenQuiet"
  "cardFromGordonAlone" "cardFromBoth" "cardOfBed" "cardFromHelen" "cardOfLake" "neilIsBack"
  "neilRemembers" "neilGetsUmbrella" "neilLeavesAlone" "carlaIsBack" "carlaAsks" "carlaHears"
  "carlaGuesses" "carlaIsAnnoyed" "carlaTakesUmbrella" "carlaLeavesAlone" "neilComesAgain"
  "carlaComesAgain" "neilAsksIfAsleep" "carlaSaysYes" "neilIsToo" "carlaMissesSnoring"
  "neilOnWall" "carlaOnWall" "neilLeavesNear" "carlaLeavesNear" "neilLeavesFar" "carlaLeavesFar"
  "carlaWantsWedding" "carlaDoesAgain" "carlaKnewIt" "neilAsFriend" "carlaAsFriend"
  "neilAsksHowSheSlept" "carlaAsksHowHeSlept" "carlaBringsNeil" "neilIsNew" "carlaLeavesNeil"
  "neilIsNotHim" "neilPhones" "neilHearsTaller" "neilHearsAlike" "neilMightAsk" "photoOfTwo"
  "cardFromTownHall" "cardOfTwoTables" "cardOfOtherCarla" "lyleSeesSpot" "sallyLeftSpot"
  "lyleAsksWhatFor" "sallyForCompany" "sallyHasBucket" "lyleWasInWay" "sallyWasInCloset"
  "lyleWasFast" "sallyAsksHowLong" "lyleSaysTomorrow" "sallyAsksTomorrow" "sallyMissesJoan"
  "lyleNotAnymore" "sallyNamesJoan" "sallyAsksWhere" "lyleHasTruck" "sallyWasOnBus" "lyleInSpirit"
  "lyleOnLadder" "sallyOnBreak" "lyleOnTop" "sallyDontBeLong" "lyleLastCoffee" "sallyKnowsThat"
  "lyleIsThirsty" "sallySawHimLean" "lyleDontWalk" "sallyWalkedThere" "lyleWhatWasWrong"
  "sallyAsksPay" "lyleGentleman" "sallySoTellMe" "lylePraisesBed" "sallyWhatWants" "lyleJustWell"
  "sallyGetOut" "sallyCalls" "lyleCalls" "sallyAsksForJoan" "sallyIsPleased" "sallyMindsJoan"
  "lyleAsksOfWeb" "lyleLeavesWeb" "lyleSweepsWeb" "cardOfLyle" "cardIsPaid" "cardIsUnpaid"
  "sallyAsksOfLyle" "sallyAsksWhich" "sallyIsntAsking" "lyleIsBack" "lyleOfHer" "lyleOfBoards"
  "sallyMadeTooMuch" "sallyNeverMadeIt" "sallyIsBusy" "lyleHadFood" "lyleOnSalt" "lyleThanksInn"
  "vanManOffers" "pellOffers" "lyleHasOffer" "lyleGetsRaise" "lyleIsOff" "lyleOfSally"
  "sallyHearsKindly" "sallyWillTalk" "sallyHearsCoolly" "sallyWontTalk" "lyleStillHasOffer"
  "lyleHasTools" "sallyMindStep" "sallyHasComb" "sallyHangsComb" "sallyWontSendComb" "combOnBoard"
  "idaArrives" "idaHeardPhone" "idaHeardNothing" "idaForgot" "idaSaysWall" "idaLeavesFirst"
  "idaArrivesAgain" "idaSawSun" "idaSawNoSun" "idaWontSay" "idaKnowsWall" "idaLeavesAgain"
  "idaArrivesKnowing" "idaKnowsRoom" "idaLeavesKnowing" "idaAsUsual" "idaLeavesRegular"
  "idaHasCup" "idaHasShoe" "idaHasHat" "idaGivesBack" "idaKeepsIt" "idaGetsCase" "idaPaysPacked"
  "idaPaysPoor" "idaPaysLight" "idaAsksForBus" "idaIsReady" "idaIsUnsure" "idaIsOff" "caseIsShut"
  "caseStaysShut" "caseInside" "caseIsShutAgain" "caseWithoutMoney" "caseWithoutLetter"
  "cardFromSea" "cardFromFurther" "prudenceArrives" "prudenceIsHurt" "prudenceReadsFirst"
  "prudenceReadsSecond" "prudenceReadsCoops" "prudenceSoftens" "prudenceSharpens" "prudenceBlooms"
  "prudenceLeaves" "creweComes" "creweWaits" "creweAsks" "creweAsksOwed" "creweBelieves"
  "crewePays" "creweSeesBooks" "creweSeesHole" "creweIsDisgusted" "prudenceMovesIn"
  "prudenceIsStuck" "prudenceDidThat" "prudenceSuspects" "prudenceIsDone" "dotAsksOfHat"
  "dotAsksOfOther" "dotIsTold" "dotRespectsThat" "dotIsQuiet" "dotIsBroke" "dotIsBrokeLyle"
  "dotIsBrokePoor" "dotIsBrokePoorLyle" "dotGetsMoney" "dotGetsLyle" "dotWalks" "dotPaysMoney"
  "dotPaysInKind" "dotBringsOther" "fareArrives" "fareLeaves" "otherArrives" "otherLeaves"
  "dotArrives" "dotAsksPrice" "dotIsTouched" "dotPaysUsual" "dotLeaves" "dotLeavesFree" "taxiSign"
  "hintsHat" "hintsCall" "hintsBothPells" "hintsBrown" "hintsAlibi" "hintsPell" "hintsBusiness"
  "hintsSuitcases" "hintsCarKeys" "hintsOstranders" "hintsNeil" "hintsCarla" "hintsBothAgain"
  "hintsWedding" "hintsFriends" "hintsStrangers" "hintsJoan" "hintsGrandmother" "hintsCasserole"
  "hintsOffer" "hintsStays" "hintsLeaves" "hintsIda" "hintsIdaAgain" "hintsIdaKnows" "hintsBank"
  "hintsLetter" "hintsCrewe" "hintsNovel" "hintsDot" "hintsNoise" "hintsPaysBack" "hintsLastRide"
  "noTaxi"
`)
