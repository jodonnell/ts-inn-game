import type { StoryPersonId } from "../config/storyPeople"
import type { LineId } from "../dialogue"

/** What the guests of stories say in place of what others would: see named.ts. */
export const STORY_OWN_LINES: Readonly<
  Record<StoryPersonId, Partial<Record<LineId, LineId>>>
> = {
  smith: {
    ...{ needsRoom: "smithArrives", needsRoomAngry: "smithArrives" },
    ...{ goodbyeHappy: "smithLeaves", goodbye: "smithLeaves" },
  },
  jones: {
    ...{ needsRoom: "jonesArrives", needsRoomAngry: "jonesArrives" },
    ...{ goodbye: "gordonTips", goodbyeHappy: "gordonTips" },
    goodbyeUnhappy: "gordonTips",
  },
  helen: {
    ...{ needsRoom: "helenArrives", needsRoomAngry: "helenArrives" },
    ...{ goodbye: "helenLeavesSecret", goodbyeHappy: "helenLeavesSecret" },
    goodbyeUnhappy: "helenLeavesSecret",
  },
  helenKnowing: {
    needsRoom: "helenArrivesKnowing",
    needsRoomAngry: "helenArrivesKnowing",
    ...{ goodbye: "helenLeavesSecret", goodbyeHappy: "helenLeavesSecret" },
    goodbyeUnhappy: "helenLeavesSecret",
  },
  helenTold: {
    ...{ goodbye: "helenLeavesTold", goodbyeHappy: "helenLeavesTold" },
    goodbyeUnhappy: "helenLeavesTold",
  },
  helenCross: {
    ...{ goodbye: "helenLeavesCollided", goodbyeHappy: "helenLeavesCollided" },
    goodbyeUnhappy: "helenLeavesCollided",
  },
  brown: {
    ...{ needsRoom: "brownArrives", needsRoomAngry: "brownArrives" },
    ...{ goodbye: "brownLeaves", goodbyeHappy: "brownLeaves" },
    goodbyeUnhappy: "brownLeaves",
  },
  brownSulks: {
    ...{
      needsRoom: "brownArrivesSulking",
      needsRoomAngry: "brownArrivesSulking",
    },
    ...{ goodbye: "brownLeaves", goodbyeHappy: "brownLeaves" },
    goodbyeUnhappy: "brownLeaves",
  },
  pell: {
    ...{ needsRoom: "pellArrives", needsRoomAngry: "pellArrives" },
    settledIn: "pellSettles",
    ...{ goodbye: "pellLeaves", goodbyeHappy: "pellLeaves" },
    goodbyeUnhappy: "pellLeaves",
  },
  pellAlone: {
    settledIn: "pellIsAlone",
    ...{ goodbye: "pellIsAlone", goodbyeHappy: "pellIsAlone" },
    goodbyeUnhappy: "pellIsAlone",
  },
  helenAlone: {
    ...{ needsRoom: "helenComesBack", needsRoomAngry: "helenComesBack" },
    assigned: "helenGetsRoom",
    ...{ goodbye: "helenSleptElsewhere", goodbyeHappy: "helenSleptElsewhere" },
    goodbyeUnhappy: "helenSleptElsewhere",
  },
  helenRested: {
    ...{ goodbye: "helenSleptWell", goodbyeHappy: "helenSleptWell" },
    goodbyeUnhappy: "helenSleptWell",
  },
  helenBusiness: {
    ...{ needsRoom: "helenOnBusiness", needsRoomAngry: "helenOnBusiness" },
    ...{ goodbye: "helenLeavesBusiness", goodbyeHappy: "helenLeavesBusiness" },
    goodbyeUnhappy: "helenLeavesBusiness",
  },
  buyerOne: {
    ...{ needsRoom: "buyerOneArrives", needsRoomAngry: "buyerOneArrives" },
  },
  buyerTwo: {
    ...{ needsRoom: "buyerTwoArrives", needsRoomAngry: "buyerTwoArrives" },
  },
  gordonRegular: {
    ...{ needsRoom: "gordonAsUsual", needsRoomAngry: "gordonAsUsual" },
    ...{ goodbye: "gordonLeavesAgain", goodbyeHappy: "gordonLeavesAgain" },
    goodbyeUnhappy: "gordonLeavesAgain",
  },
  helenRegular: {
    ...{ needsRoom: "helenAsUsual", needsRoomAngry: "helenAsUsual" },
    ...{ goodbye: "helenLeavesAgain", goodbyeHappy: "helenLeavesAgain" },
    goodbyeUnhappy: "helenLeavesAgain",
  },
  bianca: {
    ...{ needsRoom: "biancaIsGuest", needsRoomAngry: "biancaIsGuest" },
    settledIn: "biancaIsOff",
    ...{ goodbye: "biancaSlept", goodbyeHappy: "biancaSlept" },
    goodbyeUnhappy: "biancaSlept",
  },
  neilBack: {
    ...{ needsRoom: "neilIsBack", needsRoomAngry: "neilIsBack" },
    settledIn: "neilRemembers",
    ...{ goodbye: "neilLeavesAlone", goodbyeHappy: "neilLeavesAlone" },
    goodbyeUnhappy: "neilLeavesAlone",
  },
  carlaBack: {
    ...{ needsRoom: "carlaIsBack", needsRoomAngry: "carlaIsBack" },
    ...{ goodbye: "carlaLeavesAlone", goodbyeHappy: "carlaLeavesAlone" },
    goodbyeUnhappy: "carlaLeavesAlone",
  },
  neilAgain: {
    ...{ needsRoom: "neilComesAgain", needsRoomAngry: "neilComesAgain" },
    ...{ goodbye: "neilLeavesFar", goodbyeHappy: "neilLeavesFar" },
    goodbyeUnhappy: "neilLeavesFar",
  },
  carlaAgain: {
    ...{ needsRoom: "carlaComesAgain", needsRoomAngry: "carlaComesAgain" },
    ...{ goodbye: "carlaLeavesFar", goodbyeHappy: "carlaLeavesFar" },
    goodbyeUnhappy: "carlaLeavesFar",
  },
  neilNear: {
    ...{ goodbye: "neilLeavesNear", goodbyeHappy: "neilLeavesNear" },
    goodbyeUnhappy: "neilLeavesNear",
  },
  carlaNear: {
    ...{ goodbye: "carlaLeavesNear", goodbyeHappy: "carlaLeavesNear" },
    goodbyeUnhappy: "carlaLeavesNear",
  },
  neilFriend: {
    ...{ needsRoom: "neilAsFriend", needsRoomAngry: "neilAsFriend" },
    ...{ goodbye: "neilAsksHowSheSlept", goodbyeHappy: "neilAsksHowSheSlept" },
    goodbyeUnhappy: "neilAsksHowSheSlept",
  },
  carlaFriend: {
    ...{ needsRoom: "carlaAsFriend", needsRoomAngry: "carlaAsFriend" },
    ...{ goodbye: "carlaAsksHowHeSlept", goodbyeHappy: "carlaAsksHowHeSlept" },
    goodbyeUnhappy: "carlaAsksHowHeSlept",
  },
  carlaNew: {
    ...{ needsRoom: "carlaBringsNeil", needsRoomAngry: "carlaBringsNeil" },
    ...{ goodbye: "carlaLeavesNeil", goodbyeHappy: "carlaLeavesNeil" },
    goodbyeUnhappy: "carlaLeavesNeil",
  },
  neilNew: {
    ...{ needsRoom: "neilIsNew", needsRoomAngry: "neilIsNew" },
    ...{ goodbye: "neilIsNotHim", goodbyeHappy: "neilIsNotHim" },
    goodbyeUnhappy: "neilIsNotHim",
  },
  idaFirst: {
    ...{ needsRoom: "idaArrives", needsRoomAngry: "idaArrives" },
    ...{ goodbye: "idaLeavesFirst", goodbyeHappy: "idaLeavesFirst" },
    goodbyeUnhappy: "idaLeavesFirst",
  },
  idaAgain: {
    ...{ needsRoom: "idaArrivesAgain", needsRoomAngry: "idaArrivesAgain" },
    ...{ goodbye: "idaLeavesAgain", goodbyeHappy: "idaLeavesAgain" },
    goodbyeUnhappy: "idaLeavesAgain",
  },
  idaKnowing: {
    ...{ needsRoom: "idaArrivesKnowing", needsRoomAngry: "idaArrivesKnowing" },
    ...{ goodbye: "idaLeavesKnowing", goodbyeHappy: "idaLeavesKnowing" },
    goodbyeUnhappy: "idaLeavesKnowing",
  },
  idaRegular: {
    ...{ needsRoom: "idaAsUsual", needsRoomAngry: "idaAsUsual" },
    ...{ goodbye: "idaLeavesRegular", goodbyeHappy: "idaLeavesRegular" },
    goodbyeUnhappy: "idaLeavesRegular",
  },
  idaPacked: {
    ...{ goodbye: "idaPaysPacked", goodbyeHappy: "idaPaysPacked" },
    goodbyeUnhappy: "idaPaysPacked",
  },
  idaPoor: {
    ...{ goodbye: "idaPaysPoor", goodbyeHappy: "idaPaysPoor" },
    goodbyeUnhappy: "idaPaysPoor",
  },
  idaLight: {
    ...{ goodbye: "idaPaysLight", goodbyeHappy: "idaPaysLight" },
    goodbyeUnhappy: "idaPaysLight",
  },
  prudence: {
    ...{ needsRoom: "prudenceArrives", needsRoomAngry: "prudenceArrives" },
    ...{ goodbye: "prudenceLeaves", goodbyeHappy: "prudenceLeaves" },
    goodbyeUnhappy: "prudenceLeaves",
  },
  prudenceWrites: {
    ...{ needsRoom: "prudenceMovesIn", needsRoomAngry: "prudenceMovesIn" },
    ...{ goodbye: "prudenceIsDone", goodbyeHappy: "prudenceIsDone" },
    goodbyeUnhappy: "prudenceIsDone",
  },
  dotsFare: {
    ...{ needsRoom: "fareArrives", needsRoomAngry: "fareArrives" },
    ...{ goodbye: "fareLeaves", goodbyeHappy: "fareLeaves" },
    goodbyeUnhappy: "fareLeaves",
  },
  dotsOther: {
    ...{ needsRoom: "otherArrives", needsRoomAngry: "otherArrives" },
    ...{ goodbye: "otherLeaves", goodbyeHappy: "otherLeaves" },
    goodbyeUnhappy: "otherLeaves",
  },
  dotGuest: {
    ...{ needsRoom: "dotArrives", needsRoomAngry: "dotArrives" },
    ...{ goodbye: "dotLeaves", goodbyeHappy: "dotLeaves" },
    goodbyeUnhappy: "dotLeaves",
  },
  dotFree: {
    ...{ needsRoom: "dotArrives", needsRoomAngry: "dotArrives" },
    ...{ goodbye: "dotLeavesFree", goodbyeHappy: "dotLeavesFree" },
    goodbyeUnhappy: "dotLeavesFree",
  },
}
