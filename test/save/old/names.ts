/*
 * What saves name, as the game had it on 2026-12-26, when players had it. All of it has to stay,
 * or a saved game that names it doesn't open any more. What is new needs no line here.
 */

const namesIn = (text: string): readonly string[] => text.trim().split(/\s+/)

/** Events of later days. A save has them by their place, so their order stays too. */
export const EVENTS = namesIn(`
  mouse goose-returns hen bees raccoon mouse-rubbish trevor coffee-envy edgar hiccups alarms
  stuck-bell choir wont-leave reviewer vanished fake-plumber valuer inspector two-singers
  early-guest cold bat dog skunk reservation double-booked ostranders wrong-hook locked-in
  room-numbers not-speaking tour-bus nap-convention surprise-party wedding geyser ring hot-water
  foam walking-washer roof-leaks train clocks smoke seance snowball-fight storm-in sleepwalker
  toddler broken-bed thief shoe priscilla box other-lobby bob night-cheese
`)

/** What guests give stars for, or take them off */
export const REASONS = namesIn(`
  couldChoose bed floor both longWait disturbed woken hungover heardHiccups hiccupsCured
  heardSinging heardChoir heardWasher heardKaraoke heardAlarm quarreled keptApart heardQuarrel
  washerBanged ignored sawLitter sawCobwebs sawBrokenFloor doorLeftOpen wrongRoom strangerCameIn
  foundInBed foundAsleep mouse mouseGoneAtOnce bobBack bobLost fedAtNight billedForFood
  toddlerBack toddlerLate keepsakesBack keepsakesLost sawMouse sawRaccoon trevorHome trevorGone
  bat batOutAtOnce heardDog dogWalked inFoam wetBed gooseBit slipped stung heardBell smelledSkunk
  lostWay strangerIn satIn stuckLong letOutSoon wetSlippers coldShower smokedOut sawGhost
  goodSeance snowed newBedSoon noNewBed accused lateWish leftOut missedTaxi noTaxi wasCold
  noCoffee goodBreakfast burntBreakfast lateBreakfast coldBreakfast noBreakfast notReserved
  hourEarly coopedUp madeUp bathrobes notMadeUp luggageSoon luggageLate carriedLuggage cookies
  expectedMore coaxed carriedOut likedLobby madePeace stillNotSpeaking goodParty partySpoiled
  ringBack ringLost
`)

/** What players and the inn can buy */
export const WARES = namesIn(`
  goodBroom betterMop runningShoes basket keyRing longCord properPlunger fuseLabels biggerBins
  doormat spareLinen bigCoffeeMachine goodHammer oiledHinges betterPipes lobbySofa deskCookies
  bathrobes doorClosers tipJar fasterWasher vendingMachine earplugs portrait parrot cat karaoke
  kitchen readyLights
`)

/** Guests with a name, each with the look that they have in a save, if it is their own */
export const LOOKS: Readonly<Record<string, number | undefined>> = {
  ...{ percy: 9, edgar: 10, kevin: undefined },
  ...{ neil: 11, carla: 12, smith: 14 },
  ...{ jones: 14, neilBack: 11, carlaBack: 12 },
  ...{ neilAgain: 11, carlaAgain: 12, neilNear: 11 },
  ...{ carlaNear: 12, neilFriend: 11, carlaFriend: 12 },
  ...{ carlaNew: 12, neilNew: undefined, idaFirst: 17 },
  ...{ idaAgain: 17, idaKnowing: 17, idaRegular: 17 },
  ...{ idaPacked: 17, idaPoor: 17, idaLight: 17 },
  ...{ prudence: 18, prudenceWrites: 18, dotsFare: undefined },
  ...{ dotsOther: undefined, dotGuest: 20, dotFree: 20 },
  ...{ helen: 16, helenKnowing: 16, helenTold: 16 },
  ...{ helenCross: 16, brown: 14, brownSulks: 14 },
  ...{ pell: 14, pellAlone: 14, helenAlone: 16 },
  ...{ helenRested: 16, helenBusiness: 16, buyerOne: undefined },
  ...{ buyerTwo: undefined, gordonRegular: 14, helenRegular: 16 },
  ...{ bianca: 15 },
}

/** Lines */
export const LINES = namesIn(`
  needsRoom coldAndTired needsRoomAgain needsRoomImpatient needsRoomAngry callsOut callsOutAngry
  givesUp willWait willWaitLonger choosesMaster turnedAway assigned reassigned complaint
  complaintAgain waitsForKey asksForPromised asksIfReady bidsForRoom bidsAgain wantedItMore
  asksForReserved asksForReservedAgain takesOther hasToldEverybody willWaitUntilReady
  willLookAgain isBetter settledIn comesToDie needsRoomToday needsRoomByDay begsForRoom
  needsRoomEarly dontMindMe waitsSeated isThatDecor smellsNoCoffee countsCobwebs boardIsLoose
  writesItDown notOneCobweb turnedAwayToday assignedToday reassignedToday isBetterToday
  settledInToday percyArrives percyGetsKey percySettlesIn percyLeaves turnedAwayFull getOut
  getOutAgain stillThere triesToSleep asksTheTime stopThatClock howManyClocks wasOnlyTheDemo
  isAFeature needsRoomForClocks settledInWithClocks leavesOneClock twoToTheStation isThisMyStop
  neverMetThisSheep wokeInHallway whoIsInMyBed whatAreYouDoing comeBackLater dontYouKnock
  doYouMind getOutNow whyStillHere leaveMeAlone whoTurnedOffTheLights cannotSeeMyHand
  isTheDarkExtra tryTheFuseBox stubbedMyToe lickedMyFoot whoIsRinging inEveryTooth answerThatBell
  wasOnLastPage whoseHandIsThis wasNotMyCoffee whoIsBreathingOnMe whatWasThat readFireNotice
  coffeeWouldHelp countedTheBoards wantsAnotherSky heardOfHisBoat socksAreLouder saidJustAShower
  beFirmWithIt wouldRatherBeWet angryInRoom leafInMyMouth doorAgain isThatAGoose knowsMyWalk
  didItBite lightAgain smokeEverybodyOut isThatBreakfast isItMe isTheStreetExtra paidForABed
  nobodyLookAtMe toiletRunsOver waterEverywhere bringAMop moonOnLock starOnLock heartOnLock
  cloverOnLock wrongKey stuckHello stuckWashing stuckHearsYou stuckSoap stuckLivesHere
  stuckMeeting stuckTowels outSoon outAtLast doorGaveWay toiletErupts toiletGurgles slippersSwim
  ringWentDown needsPlunger thirtyYears thereItIs getsRingBack ringIsGone washerWakes washerKnocks
  washerPasses bedBroke spareInCloset sleepsOnFloor bedIsHere bedIsHereLate takesYourBed
  whatIsThatNoise mouse mouseIsHuge mouseLookedAtMe mouseOnMyFoot mouseHasNapkin mouseInMyBin
  binRustles getItOut busComesIn busAsks busFindsOne busThanks busBlocked busStrays busMissed
  mouseComes givesAllAway helpYourselves wantsItBack missesHerThings hasOneBack hasAllBack
  leavesTheRest ifSheInsists saidToTakeOne wouldHaveWantedIt sawMouse beesInMyRoom beesStungMe
  sawRaccoon trevorIsOut notTheLady wearsABowTie trevorFollows trevorIsHome trevorWasChased
  trevorIsGone hiccups hiccupsAskForScare hiccupsWatchDoor sawYouCreep drinksWater scaredOutOfThem
  bat batInMyHair batLovesMyLamp notSleepingInThere putOutTheLight batComes sawBat batOut
  batOutAtOnce isNotMyRoom isMyRoom cannotSeeMyShoes trodOnSomething whoseBathIsThis rainsOnMyBed
  isAnybodyThere somethingChatters thatWasMyKnee askWhereTheSpoonsAre holdsMyHand itHearsUs
  itIsInTheRoom wontGoUpYet areThoseMine sheSaidGoodnight toddlerRanOff toddlerIsBack
  toddlerWoreOut gooseBitMe slippedOnEgg introducesDog thanksForWalk hearsDog whatIsThatSmell
  iCanTasteIt burnMyCoat notSoClose isThatASkunk snowballHitMe mouseOut mouseOutAtOnce checksOut
  checksOutAgain goodbyeHappy goodbye goodbyeUnhappy leavesKey wontLeave holdsOutForCoffee
  holdsOutForTowel takesThePay inNoHurry goesHappily sheetsAreGone givesIn leavesInAHurry
  bedIsTaken roomIsTaken talksAtDesk wasInWrongRoom wantsAnother whoAreYou acceptsSorry callsTrain
  needsTrain offToTrain runsToTrain isMiserable regretsComing longsToLeave asksToShutDoor
  doorWasOpen anybodyCouldWalkIn saysHello asksToPass isNoBother isThatYou eyesFollowMe
  whatDidItCost hums humsAgain lovesMornings upForHours nightIsYoung notTiredYet yawns
  nearlyAsleep headHurts isTooBright dutyCalls mustNotBeLate doneForToday putsFeetUp muchToSee
  forgetsHome dressedToDance dontWaitUp couldDoWithCoffee nobodyBeforeCoffee hadToGetOut
  stretchesLegs mindsNotebook asksSpelling notesIt sings singsOn singsMore singsGoodNight
  singsSoftly singsSoftlyOn choirBegins choirGoesOn choirSwells choirEnds choirThanks choirSulks
  saysSorry snoresInWardrobe snoresInBath snoresInCart snoresBehindSettee snoresInCoats
  snoresInYourBed taxiNow taxiGone isTheOther whereIsEverybody wallClockIsSlow watchIsNeverWrong
  upSinceFiveTwice couldHaveSlept foundOutTheTime ohMyBack goesAsFastAsSheCan
  youShouldSeeWhatTheyLeave isOnHerBreak fiveMoreMinutes hasBusToCatch willBeDirtyTomorrow
  isGarbageDay worksFullDays worksShortDays chewsGum losesGum gumSticks gumIsNoCigarette
  mayHaveCoffee losesCoffee noCoffeeNoHurry wontMakeAny hiredLyle gotRidOfLyle toldYouSo
  hearsNoLyle wouldHaveSatAbout seesLyle isThatWork missedOne stillFirstJob walksAroundIt
  isAPleasure isCalledFloor leftItForHer stillFirstRoom justFixedThat ramonaComes ramonaNext
  ramonaEatsOff ramonaIdle ramonaLeaves mortimerComes mortimerNext mortimerLaidOut mortimerIdle
  mortimerLeaves comesFromBank listsThat listsMore findsNoMoneyFunny likesATour goesOnAlone
  bankWillBeGlad findsNothingHere inspectorComes notesMouse notesBin notesMud notesLitter notesWeb
  notesBoard inspectorChats inspectorChatsOn inspectorDrinks inspectorSeesThrough
  inspectorHadCoffee inspectorPasses inspectorFines wearsFourTowels wearsTheCurtains
  seesTheirBreath whoLetTheFireOut mustacheIsFrozen putWoodOnTheFire myTeaIsSolid canFeelMyToes
  dontLetItGoOut notMovingTillSpring asksForTowel asksForCoffee enviesCoffee saysToiletBlocked
  saysBinIsFull saysCobweb asksForSheets thanksOnPhone plannerAsks hensAsk fussyAsks thermosAsks
  comesTomorrow asksElsewhere hasBooked hensArrive fussyArrives thermosArrives turnedAwayBooked
  asksForTowelAtDesk toiletBlockedAtDesk asksForCoffeeAtDesk binIsFullAtDesk cobwebAtDesk
  asksForSheetsAtDesk thanksAtDesk neverMind leftShoe cameForShoe waitsForShoe getsShoe
  leavesWithoutShoe forgivesForShoe comesForShoe leftBox motherIsInIt comesForMother cameForBox
  waitsForBox getsBox getsBoxCold looksForJane youAreNotJane areYouJane softWall wallWasSoft
  thereSheIs noJaneAtAll wasAsleep notYourDoor noJaneHere tryNextDoor isHerBob lostBob
  nobodyCounts oneMoreSlice asleepInAMinute goesNowhere ateHalf goesHungry getsMore ownsUp
  wentWithout paysForCheese isLetOff waitsUpForBob inMillLobby backInMillLobby seesMill hearsMill
  inLighthouseLobby backInLighthouseLobby seesLighthouse hearsLighthouse inStagLobby
  backInStagLobby seesStag hearsStag readsTheSign signSaysNo meetsInLobby worriesInLobby
  staysInLobby leavesLobby isInAnother findsThem wasHereAllAlong fetchesMother getsTowel
  getsTowelLate toiletWorks toiletWorksLate getsCoffee getsCoffeeLate getsBinEmptied
  getsBinEmptiedLate getsCobwebSwept getsCobwebSweptLate getsSheets getsSheetsLate lovesBreakfast
  breakfastIsBurnt breakfastIsLate breakfastIsCold givesUpOnBreakfast portersTowel portersToilet
  portersCoffee portersBin portersCobweb portersSheets promisedTowel promisedCoffee promisedSheets
  promisedNoMore wasQuicker rangTooShort findsRoomMadeUp findsRoomNotMadeUp buysSnack
  plumberOffers plumberSaysWho plumberSaysTools plumberSaysFault plumberFumblesWho
  plumberFumblesTools plumberFumblesFault plumberStarts plumberSentOff plumberHelpsHimself
  plumberAtWork plumberDone plumberDoneWell madeItWorse isThatToLieThere somebodyCouldTrip
  doesNobodyTidy notMyLuggage wantsLuggage wantsLuggageStill wantsLuggageNow getsLuggageSoon
  getsLuggage getsLuggageLate asksLuggageDown phonesLuggageDown asksLuggageDownAgain
  getsLuggageDown asksToShower goesToShower waitsForShower isItMyTurn waitsNoLonger humsInShower
  isIceCold soapInMyEars whoUsedItAll whatKindOfInn machineIsEmpty onlyWantedOne smellsGood
  justWhatINeeded hasReservation charmingPlace noRush helpsHimself wontMind getsTheKids sleptWell
  itsABirthday needsToHide lightsMustGo whereDoIHide cantStayDown lightsAreOn stopBreathing
  surprise forYourTrouble surpriseAnyway wrongWeek goesDown likesCarpet likesCabinets seesAWall
  isSurprised sawItAll whatDidIMiss napArrives napRun napDoor napPhone napBell napShout napTread
  napThanks napNoPay weddingAsks weddingSeat weddingMud weddingFire weddingCoffee weddingNotReady
  weddingBegins weddingRing weddingWed weddingRuined whatThe whoseAreThese askedForQuiet
  thereAreMore looksOut looksOutToo looksOutLast wantsMaster wasHereFirst noIWas isWettest
  toBackOfLine stopShoving heldDoorForYou hasBadBack overDeadBody bookedRoom proofNapkin
  proofLetter proofPostcard proofOtherInn proofLastYear proofWetInk getsClaim concedes sitsDown
  sitsIn chantsRoom chantsWhen chantsFloor chantsKnees endsSitIn neilArrives carlaArrives
  neilTurnedAway carlaTurnedAway hearsHerNotSleeping snoreIsOpinion toStopCoughing toStopWhistling
  neilComplains carlaComplains neilIsPleased carlaIsPleased neilLeaves carlaLeaves neilLeavesCross
  carlaLeavesCross asksForHisTowel asksForHisCoffee asksForHisSheets tellsOfMap tellsOfLake
  tellsOfShouting tellsOfSandwich tellsOfGettingLost tellsOfSeat asksAboutMap asksAboutLake
  asksAboutShouting asksAboutSandwich asksAboutGettingLost asksAboutSeat wontSpeakFirst warmsToIt
  takesItBadly wantsMessenger wantsToHear makesUp makesUpToo hadEnough hadEnoughToo whatIsIt
  likewise goodbyeWithLoot nothingToSee isForAFriend foundItLikeThis isInsulted isCaught
  smithArrives smithAsks smithPays smithSighs smithLeaves biancaArrives biancaLeaves biancaNoShow
  itsABrochure smithGetsEarring helenPhones helenBelieves helenUnderstands helenIsTold
  jonesArrives helenArrives helenArrivesKnowing helenSits helenDoubts helenGivesUp biancaIsBack
  biancaGoesUp biancaWaits biancaAgain biancaGoesHome helenAsks helenIsAtEase helenKnows
  helenEnjoys helenGetsEarring helenCollides helenSeesEarrings helenLeavesTold helenLeavesSecret
  helenLeavesCollided biancaIsCaught gordonIsFine gordonEnjoys gordonIsWarned gordonIsCaught
  gordonIsThrownOut gordonWantsMoney gordonIsPaid gordonIsRefused gordonOnSettee
  gordonLeavesCollided gordonTips gordonBooks gordonIsBooked gordonSulks brownArrives
  brownArrivesSulking brownIsPleased brownIsHurt brownLeaves gordonOffers gordonIsSaved
  gordonHopes helenAsksAgain helenHangsUp helenHopedSooner helenKnowsAlready helenComesBack
  helenGetsRoom helenSeesRoom helenSleptWell helenSleptElsewhere helenOnBusiness
  helenLeavesBusiness buyerOneArrives buyerTwoArrives pellArrives pellSettles pellLeaves
  pellIsAlone helenForKeys helenTakesKeys helenWaits helenIsWaiting helenGivesUpKeys gordonIsUp
  gordonTalks helenListens gordonGoesOn helenGoesOn helenDrivesHome gordonDrivesBehind
  gordonAsUsual gordonLeavesAgain helenAsUsual helenLeavesAgain biancaIsGuest biancaIsOff
  biancaSlept cardFromGreen cardOfGlass cardFromHelenQuiet cardFromGordonAlone cardFromBoth
  cardOfBed cardFromHelen cardOfLake neilIsBack neilRemembers neilGetsUmbrella neilLeavesAlone
  carlaIsBack carlaAsks carlaHears carlaGuesses carlaIsAnnoyed carlaTakesUmbrella carlaLeavesAlone
  neilComesAgain carlaComesAgain neilAsksIfAsleep carlaSaysYes neilIsToo carlaMissesSnoring
  neilOnWall carlaOnWall neilLeavesNear carlaLeavesNear neilLeavesFar carlaLeavesFar
  carlaWantsWedding carlaDoesAgain carlaKnewIt neilAsFriend carlaAsFriend neilAsksHowSheSlept
  carlaAsksHowHeSlept carlaBringsNeil neilIsNew carlaLeavesNeil neilIsNotHim neilPhones
  neilHearsTaller neilHearsAlike neilMightAsk photoOfTwo cardFromTownHall cardOfTwoTables
  cardOfOtherCarla lyleSeesSpot sallyLeftSpot lyleAsksWhatFor sallyForCompany sallyHasBucket
  lyleWasInWay sallyWasInCloset lyleWasFast sallyAsksHowLong lyleSaysTomorrow sallyAsksTomorrow
  sallyMissesJoan lyleNotAnymore sallyNamesJoan sallyAsksWhere lyleHasTruck sallyWasOnBus
  lyleInSpirit lyleOnLadder sallyOnBreak lyleOnTop sallyDontBeLong lyleLastCoffee sallyKnowsThat
  lyleIsThirsty sallySawHimLean lyleDontWalk sallyWalkedThere lyleWhatWasWrong sallyAsksPay
  lyleGentleman sallySoTellMe lylePraisesBed sallyWhatWants lyleJustWell sallyGetOut sallyCalls
  lyleCalls sallyAsksForJoan sallyIsPleased sallyMindsJoan lyleAsksOfWeb lyleLeavesWeb
  lyleSweepsWeb cardOfLyle cardIsPaid cardIsUnpaid sallyAsksOfLyle sallyAsksWhich sallyIsntAsking
  lyleIsBack lyleOfHer lyleOfBoards sallyMadeTooMuch sallyNeverMadeIt sallyIsBusy lyleHadFood
  lyleOnSalt lyleThanksInn vanManOffers pellOffers lyleHasOffer lyleGetsRaise lyleIsOff
  lyleOfSally sallyHearsKindly sallyWillTalk sallyHearsCoolly sallyWontTalk lyleStillHasOffer
  lyleHasTools sallyMindStep sallyHasComb sallyHangsComb sallyWontSendComb combOnBoard idaArrives
  idaHeardPhone idaHeardNothing idaForgot idaSaysWall idaLeavesFirst idaArrivesAgain idaSawSun
  idaSawNoSun idaWontSay idaKnowsWall idaLeavesAgain idaArrivesKnowing idaKnowsRoom
  idaLeavesKnowing idaAsUsual idaLeavesRegular idaHasCup idaHasShoe idaHasHat idaGivesBack
  idaKeepsIt idaGetsCase idaPaysPacked idaPaysPoor idaPaysLight idaAsksForBus idaIsReady
  idaIsUnsure idaIsOff caseIsShut caseStaysShut caseInside caseIsShutAgain caseWithoutMoney
  caseWithoutLetter cardFromSea cardFromFurther prudenceArrives prudenceIsHurt prudenceReadsFirst
  prudenceReadsSecond prudenceReadsCoops prudenceSoftens prudenceSharpens prudenceBlooms
  prudenceLeaves creweComes creweWaits creweAsks creweAsksOwed creweBelieves crewePays
  creweSeesBooks creweSeesHole creweIsDisgusted prudenceMovesIn prudenceIsStuck prudenceDidThat
  prudenceSuspects prudenceIsDone dotAsksOfHat dotAsksOfOther dotIsTold dotRespectsThat dotIsQuiet
  dotIsBroke dotIsBrokeLyle dotIsBrokePoor dotIsBrokePoorLyle dotGetsMoney dotGetsLyle dotWalks
  dotPaysMoney dotPaysInKind dotBringsOther fareArrives fareLeaves otherArrives otherLeaves
  dotArrives dotAsksPrice dotIsTouched dotPaysUsual dotLeaves dotLeavesFree taxiSign hintsHat
  hintsCall hintsBothPells hintsBrown hintsAlibi hintsPell hintsBusiness hintsSuitcases
  hintsCarKeys hintsOstranders hintsNeil hintsCarla hintsBothAgain hintsWedding hintsFriends
  hintsStrangers hintsJoan hintsGrandmother hintsCasserole hintsOffer hintsStays hintsLeaves
  hintsIda hintsIdaAgain hintsIdaKnows hintsBank hintsLetter hintsCrewe hintsNovel hintsDot
  hintsNoise hintsPaysBack hintsLastRide
`)
