import { HEARTS, type Wishes } from "@/src/game/sim/refuge/wishes"
import {
  MAKES,
  type LastingId,
  type Made,
  type MakeId,
} from "@/src/game/sim/refuge/making"
import {
  PEOPLE,
  type Bag,
  type PersonId,
  type Refuge,
  type Thing,
  type With,
} from "@/src/game/sim/refuge/state"
import { MADE_ROUNDS } from "@/src/outside/town/sim/gives"
import type { Next, SignId } from "./guide"

/*
 * All that is said in the diner. Lines go by the names that talk.ts in sim/refuge gives them. Only in
 * English for now, as it is there to be tried out.
 */

export const NAMES: Readonly<Record<PersonId, string>> = {
  ...{ mother: "Nora", son: "Toby", mechanic: "Lorne", cook: "Opal" },
}

const MOTHER = {
  first:
    "He's burning up. He won't make it through tonight without medicine. Please.",
  again: "It's back. It comes back every night. He needs more. I'm so sorry.",
  asks: "Did you find it? Tell me you found it.",
  none: "Nothing? No. No, that's all right. You went. You did go.",
  promisedNone: "You said you'd find it. You looked right at him and said it.",
  lied: "Nothing at all out there. Well. I'll sit with him.",
  warm: "He's stopped shaking. It isn't medicine. But he's stopped shaking.",
  thanks: "Listen. That's him breathing. Isn't that something?",
  gone: "I've folded his things. I don't know who I folded them for.",
  promisedGone: "You promised him. He told me not to be cross with you.",
  knows: "I found the box. It was in with the tins. You had it all along.",
  way1: "The ambulance went into the woods. It never came out.",
  self1: "I used to have a kitchen with a window. I hated the curtains.",
  others1: "Lorne thinks I don't hear him. It's one room, Lorne.",
  way2: "The ambulance again. They carried boxes of it. There must be more.",
  self2: "I count his breaths. I get to a hundred, and then I start again.",
  others2: "Opal says she's eaten. Look at her wrists.",
  promise: "Thank you. I'll tell him. He likes it when I have news.",
  believes: "No. Of course. How would there be. Of course there isn't.",
  eats: "I'll give him half. Don't look at me like that. I'll have the rest.",
  treat: "For me? I'd forgotten that there were things like this.",
  heater: "It works! Toby, put your feet here. No, HERE. Oh, look at him.",
  dosed: "There. There. All done, my love. He didn't even cry. I did.",
}

const SON = {
  first: "I'm fine. Everybody whispers, but I'm fine.",
  again: "I slept! I dreamt about soup. Not even good soup.",
  evening: "You smell of outside. Was it big?",
  better: "It's gone all quiet in my head. It's nice.",
  self1: "I can't feel my feet. Don't tell her. She'll do the face.",
  others1: "Lorne let me hold his spanner. He said I hold it wrong.",
  self2: "If I don't wake up, Lorne can have the blanket.",
  others2: "I drew us. That's you. That's the tall one. He's only standing.",
  eats: "Is it peaches? It's beans. I like beans. I do.",
  treat: "Is it mine? Mine to KEEP?",
  dosed: "Ow. That was nothing. Was that it? Ow.",
}

const MECHANIC = {
  first:
    "Machine's dead. We're all breathing soup. Get me a battery, or petrol.",
  again: "It ran out before you were up. Eats whatever I give it, that thing.",
  proud: "Hear that hum? That's me. That's all me. You carried the scrap.",
  runs: "She's running. Breathe in. Go on. That's free.",
  eyes: "That's medicine you've got. My hand's gone green, you know.",
  waits: "Still dead. Bring me something with a spark in it.",
  cold: "You've picked your favourites. Fine. I only keep you breathing.",
  way1: "Cars still have petrol in them. Batteries, try the gas station.",
  self1: "Cut my hand on the thing. It's nothing. It's gone a funny colour.",
  others1:
    "I'll say it, then. One box of medicine, and a boy who's going anyway.",
  way2: "Two bits of scrap and I'll mend her for good. No more begging.",
  self2: "I fixed lifts. Forty years. Nobody says thank you to a lift man.",
  others2: "All right. I like the kid. That's between us two.",
  othersAfter:
    "I said he was going anyway. I did say that. I said it out loud.",
  eats: "Cold? Good. I like it cold. I don't. Thanks.",
  treat: "What do you want for it? Nothing? What's wrong with you?",
  hand: "Ahh. That's better. She's looking at me. Is she looking at me?",
  mends: "Give me that. And that. HA! She'll outlive the lot of us.",
  starts: "That'll do her till morning. Go to bed. Breathe.",
}

const COOK = {
  first: "Cupboard's bare, hon. I made a list. The list says 'food'.",
  again: "Morning went. I've boiled the kettle twice, for the company.",
  fell: "Lorne dragged you in by the boots. Sit. Don't argue. Sit.",
  served: "Bowls are up! Take it round to them. They like it from you.",
  sees: "Is that food? Bring wood too, and I make two tins do for three.",
  nothing: "Well. You came back. I'd rather have you than a ham.",
  way1: "Houses kept tins. Search low down. People hide food from guests.",
  self1: "I had this place eleven years. We were never this full.",
  others1: "Nora gives him hers. Every time. So that's two who don't eat.",
  way2: "Try further out. It's worse there. That's why there's still food.",
  self2: "I ate earlier. I did. Stop counting, hon.",
  others2: "Lorne shouts because he's scared. I hum. You go outside.",
  othersAfter: "I keep putting out five bowls. My hands do it. I let them.",
  eats: "Me? Oh. No, give it to... All right. All right, hon.",
  treat: "Look at that! I'm going to put it on the shelf and look at it.",
  cooks: "Stand back, all of you! This is what this place is FOR.",
}

/** What each says who asks for one thing before a trip, and how they are about it later. */
const WISHES: Readonly<Record<PersonId, Readonly<Record<string, string>>>> = {
  mother: {
    "wants.medicine": "He's burning up. Medicine. That's all I ask. Please.",
    "wants.battery": "His heater's dead. One battery, and he'd stop shaking.",
    "wants.food": "Something to eat. For him. All right. For me.",
    glad: "You asked what I needed, and then you went and got it.",
    hopes: "Is that it? Is that what I think it is?",
    without: "No? No. That's all right. You went. You did go.",
  },
  son: {
    "wants.treat": "Could you find something nice? It can be anything.",
    "wants.food": "I'm not hungry. If there was peaches, though.",
    glad: "You remembered! I told them that you would.",
    hopes: "What's in the bag? Is it for me? Is it?",
    without: "It's okay. I didn't really want it.",
  },
  mechanic: {
    "wants.battery": "Machine's dead. A battery'll get us through the night.",
    "wants.fuel": "She'll run on petrol. Get me petrol. Cars have it.",
    "wants.metal": "Two bits of scrap and I'll mend her for good.",
    "wants.medicine": "My hand's gone green. I'm asking. I don't like asking.",
    "wants.food": "I fix things better with something in me. Food. Anything.",
    glad: "You're all right. Don't tell anybody that I said so.",
    hopes: "What've you got there? Give it here, then.",
    without: "So you forgot. Fine. I'll write it on your hand next time.",
  },
  cook: {
    "wants.food": "Cupboard's bare, hon. One tin, and I make it stretch.",
    "wants.wood": "The stove's cold. Bring me wood, hon, and it's a kitchen.",
    glad: "Look at this place. It nearly smells like a diner.",
    hopes: "Is that for my kitchen? Oh, hand it over, hon.",
    without: "Well. You came back. I'd rather have you than a ham.",
    stove: "There she goes. Come here. Warm your hands, hon.",
  },
}

const PLACES = {
  "bed.lies": "Your cot. Whatever they have now is what they have tonight.",
  "bed.early": "Your cot. It isn't night yet, and they need things.",
  "door.late": "Something is walking about in the lot. Not again tonight.",
  "door.out": "The lot. Then the trees. The mask is on its hook.",
  "shelf.has": "All there is. It stays here, whatever happens out there.",
  "shelf.empty": "Bare boards. What you bring home goes here.",
  "station.waits":
    "Two screens and a stick. It wants somebody out there to follow.",
  "fire.warm": "You've eaten. The fire's warm. Opal hums something.",
  "fire.eats": "You haven't eaten. Nobody would say a word if you did.",
  "fire.empty": "You haven't eaten. The fire's warm, at least.",
  "fire.ate": "You eat it standing up, with your back to them.",
}

const named = (who: string, all: Readonly<Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(all).map(([line, text]) => [`${who}.${line}`, text]),
  )
const LINES: Readonly<Record<string, string>> = {
  ...{ ...named("mother", MOTHER), ...named("son", SON), ...PLACES },
  ...{ ...named("mechanic", MECHANIC), ...named("cook", COOK) },
  ...Object.fromEntries(
    Object.entries(WISHES).flatMap(([who, all]) =>
      Object.entries(named(who, all)),
    ),
  ),
}
export const lineOf = (line: string): string => LINES[line] ?? ""

const THING_NAMES: Readonly<Record<Thing, string>> = {
  ...{ food: "Food", bowl: "A hot bowl", medicine: "Medicine" },
  ...{ battery: "Battery", metal: "Scrap", fuel: "Petrol" },
  ...{ wood: "Wood", treat: "Something nice" },
}
export const thingOf = (thing: Thing): string => THING_NAMES[thing]

/** What somebody asks for, on the page of what is needed. */
export const wishOf = (who: PersonId, what: Thing): string => {
  if (what === "medicine")
    return who === "mother" ? "medicine for Toby" : "medicine for his hand"
  if (what === "battery" && who === "mother") return "a battery for the heater"
  return {
    ...{ food: "food", bowl: "a hot bowl", battery: "a battery" },
    ...{ metal: "two pieces of scrap", fuel: "petrol", wood: "wood" },
    treat: "something nice",
  }[what]
}

/** On their side of what is given, before they have anything. */
export const askedText = (who: PersonId, what: Thing, has: boolean): string =>
  `Asked for ${wishOf(who, what)}. ${has ? TEXT.dragIt : TEXT.none}`

/** Why they won't have it. */
export const refusalOf = (
  who: PersonId,
  why: "few" | "fed" | "useless",
): string => {
  const name = NAMES[who]
  if (why === "few") return `${name} needs more than one of those.`
  if (why === "fed") return `${name} has eaten.`
  return `${name} has no use for that now.`
}

const GIVES: Readonly<Record<Thing, string>> = {
  ...{ food: "Give some food", bowl: "Give a hot bowl" },
  ...{ medicine: "Give the medicine", battery: "Give the battery" },
  ...{ metal: "Give two pieces of scrap", fuel: "Give the petrol" },
  ...{ wood: "Give the wood", treat: "Give something nice" },
}
/** Where a thing goes, if that isn't to who is talked to for themselves. */
const GIVES_TO: Readonly<Record<string, string>> = {
  "mother give:medicine": "Here. Let's get it into him",
  "son give:medicine": "Hold out your arm. It's medicine",
  "mother give:battery": "Take the battery, for his heater",
  "mechanic give:medicine": "Take the medicine, for your hand",
}
const ASKS: Readonly<Record<string, string>> = {
  "mother ask:way": "Where would I find medicine?",
  "mechanic ask:way": "Where do I look for that?",
  "cook ask:way": "Where would there be food?",
  "son ask:self": "How are you really?",
}
const OTHERS: Readonly<Record<string, string>> = {
  "ask:self": "How are you holding up?",
  "ask:others": "And the others?",
  promise: "I'll find it. I promise.",
  lie: "There was none. I'm sorry. (You keep it.)",
  pot: "Put all the food in the pot, and the wood under it",
  "eat:food": "Eat some of the food",
  "eat:bowl": "Eat a hot bowl",
  sleep: "Lie down. Let the night come",
  go: "Go out",
  fly: "Fly the drone. The other one goes out",
}
const MADE: Readonly<Record<MakeId, string>> = {
  aerial: "A longer pole for the aerial. The drone goes higher",
  frame: "A frame for the backpack. It holds more",
  vest: "Sew plates into a vest. It takes a hit",
  smoke: "Fill a tin that smokes. They lose you in it",
  rounds: `Make ${MADE_ROUNDS.cartridges.gives} rounds for the pistol`,
}
/** So many of each, as what one has is called too. */
export const countedOf = (bag: Partial<Bag>): string =>
  Object.entries(bag)
    .filter(([, many]) => many > 0)
    .map(([what, many]) => `${many}× ${thingOf(what as Thing).toLowerCase()}`)
    .join(", ")
const LASTS: Readonly<Record<LastingId, string>> = {
  aerial: "the longer aerial",
  frame: "the frame",
  vest: "the vest",
}
/** What was made and is there. */
export const madeText = ({ owns, rounds, smokes }: Made): string =>
  [
    ...owns.map((each) => LASTS[each]),
    ...(rounds > 0 ? [`${rounds} rounds`] : []),
    ...(smokes > 0 ? [`smoke ×${smokes}`] : []),
  ].join(", ")
/** What it takes to make it. */
export const recipeOf = (id: MakeId): string => countedOf(MAKES[id].of)

export const answerOf = (who: With, choice: string): string => {
  if (choice === "bye")
    return who === "door" || who === "bed" ? "Not yet" : "Later"
  const known = GIVES_TO[`${who} ${choice}`] ?? ASKS[`${who} ${choice}`]
  if (known) return known
  const [does, what] = choice.split(":")
  if (does === "make") return MADE[what as MakeId]
  return does === "give" ? GIVES[what as Thing] : (OTHERS[choice] ?? "")
}

const REPORT: Readonly<Record<string, string>> = {
  "son.died": "Toby died before it got light.",
  "mother.found": "Nora found the medicine among your things.",
  "son.slept": "Toby slept. The medicine held.",
  "son.warm": "Toby lived. It was the warmth, and it won't be enough twice.",
  "mother.stole": "Some of the food you kept is gone. Toby has crumbs on him.",
  "mother.shared": "Nora gave Toby half of hers.",
  "son.hungry": "Toby asked for food once, and then not again.",
  "air.bad": "The machine stood still. Everybody woke with a headache.",
  "air.tonight": "The machine ran until morning, and stopped.",
  "air.mended": "The machine hummed all night.",
  "hand.1": "Lorne kept his hand under the blanket.",
  "hand.2": "Lorne can't close his hand any more.",
  "mother.sad": "Nora said it's fine. She said it twice.",
  "son.sad": "Toby said that it didn't matter.",
  "mechanic.sad": "Lorne says he knew it.",
  "cook.sad": "Opal cooked nothing, and hummed nothing.",
  "mother.left": "Nora carried Toby out before it got light. They're gone.",
  "mechanic.left": "Lorne's tools are gone, and so is Lorne.",
  "cook.left": "Opal's apron is on its hook. Opal isn't here.",
  "mother.gives": "Nora has filled a tin for you. It smokes.",
  "son.gives": "Toby found you some scrap and wood, under the booths.",
  "mechanic.gives": "Lorne left five rounds in your boot.",
  "cook.gives": "Opal has put by two tins for you.",
  "cook.skipped": "Opal said she had eaten. She hadn't.",
  "mechanic.hungry": "Lorne went to bed hungry, and said so.",
  "you.hungry": "You dreamt of eating. You'll feel that outside.",
  "mechanic.spares":
    "Lorne left six rounds in your boot. He won't talk about it.",
}
export const reportOf = (line: string): string => REPORT[line] ?? ""

const GLAD: Readonly<Record<PersonId, string>> = {
  mother: "Nora slept until it got light.",
  son: "Toby woke up first, and told everybody.",
  mechanic: "Lorne whistled. Then he saw you, and stopped.",
  cook: "Opal hummed over the pots.",
}
/** What is told of who got what they asked for. */
export const gladOf = (who: PersonId): string => GLAD[who]

/** At the cot, of who could still be given something. */
export const stillText = (who: readonly PersonId[]): string => {
  const names = who.map((each) => NAMES[each])
  const last = names.pop()
  const all = names.length > 0 ? `${names.join(", ")} and ${last}` : last
  return `You still have what ${all} asked for.`
}

/** Over their heads as one comes in: with something, with nothing, or carried. */
export const BARKS: Readonly<
  Record<"something" | "nothing" | "fell", Readonly<Record<PersonId, string>>>
> = {
  something: {
    ...{ mother: "Did you find it? Did you?", son: "They're back!" },
    ...{ mechanic: "What'd you get? What'd you GET?", cook: "You're alive!" },
  },
  nothing: {
    ...{ mother: "Did you find it? Did you?", son: "They're back!" },
    ...{ mechanic: "That's it? Turn your pockets out.", cook: "You're alive!" },
  },
  fell: {
    ...{ mother: "Are they breathing?", son: "Mum? Who is it?" },
    ...{ mechanic: "Heavier than they look.", cook: "Oh, hon. Oh, no." },
  },
}

export const TEXT = {
  day: (day: number) =>
    `The ${["first", "second", "third", "fourth", "last"][day - 1]} night`,
  hearts: (many: number) => `${many} of ${HEARTS.most} hearts`,
  isAsked: "What they need tonight",
  eaten: "Who has eaten",
  you: "You",
  friend: "Your friend",
  ate: (isYou: boolean, has: boolean) =>
    isYou
      ? has
        ? "You've eaten"
        : "You haven't eaten"
      : has
        ? "Your friend has eaten"
        : "Your friend hasn't eaten",
  needs: {
    medicine: "Toby: medicine, or he dies tonight",
    medicineKept: "Toby: he's had his medicine",
    warm: "Toby: warm. That works once",
    air: "Lorne: battery, petrol, or two scrap for the air",
    airKept: "Lorne: the air is on",
    food: "Opal: food, and wood to cook it",
  },
  has: "You have:",
  prompt: {
    ...{ mother: "Talk to Nora", son: "Talk to Toby" },
    ...{ mechanic: "Talk to Lorne", cook: "Talk to Opal" },
    ...{ bed: "Your cot", fire: "The fire", door: "The door" },
    ...{ shelf: "The shelf", station: "The desk" },
  } satisfies Record<With, string>,
  shot: "Hold E. Let go in the light part.",
  shotMissed: "He flinched. Again. Gently.",
  begins: "They need more than you can carry. Talk to them, then go out.",
  morning: "Morning",
  wake: "Get up",
  end: "Two nights",
  endOfTrips: "Five nights",
  endAlone: "Nobody is left",
  again: "Play again",
  friendAgain: "Your friend can start another game.",
  lastHeart: "One heart left. Without it, they go.",
  forBoth: "The night comes for you both.",
  ambulance: "Ambulance",
  nothing: "Nothing",
  belongings: "What you have",
  dragHere: "Drag something here",
  dragIt: "Drag it here.",
  none: "You have none.",
  dragTo: (name: string) => `Drag it over to ${name}.`,
  giveBy: "Drag it over, or press W and then E.",
  ready: "Made for out there:",
  close: "close",
} as const

/** What there is to do next, on the first day of two, or of one with a helper. */
export const nextText = (next: Next, isHelped: boolean): string => {
  switch (next) {
    case "leave":
      return isHelped
        ? "Go out by the door, or fly the drone from the desk. Your helper does the other."
        : "One of you goes out by the door. The other flies the drone from the desk."
    case "give":
      return "Take them what they asked for."
    case "eat":
      return "You haven't eaten. The fire's warm."
    case "sleep":
      return isHelped
        ? "Lie down on your cot, and let the night come."
        : "Lie down on your cot. The night comes for you both."
  }
}
/** Over where that is done. */
export const SIGNS: Readonly<Record<SignId, string>> = {
  ...{ door: "The door: walk", station: "The desk: fly" },
  ...{ fire: "The fire: eat", bed: "Your cot: sleep" },
}

const MANY = ["None", "One", "Two", "Three"] as const
const NIGHTS = ["first", "second", "third", "fourth", "fifth"] as const
/** How it went, in one line. */
export const endText = (
  { people, day }: Pick<Refuge, "people" | "day">,
  wishes: Wishes,
): string => {
  const stay = PEOPLE.filter((who) => people[who].alive)
  if (stay.length === 0)
    return `The last of them left after the ${NIGHTS[day - 1]} night.`
  const hearts = stay.reduce((sum, who) => sum + wishes[who].hearts, 0)
  const all = PEOPLE.length * HEARTS.most
  const who =
    stay.length === PEOPLE.length
      ? "All four"
      : `${MANY[stay.length]} of the four`
  return `${who} stayed. ${hearts} of ${all} hearts.`
}

const LOVED: Readonly<Record<PersonId, string>> = {
  mother: "Nora sleeps for the first time in days.",
  son: "Toby has drawn you. You're the tall one now.",
  mechanic: "Lorne calls you by your name.",
  cook: "Opal has put out a bowl with your name on it.",
}

/** What is said of each at the very end. */
export const endOf = (
  who: PersonId,
  { alive, trust }: Readonly<{ alive: boolean; trust: number }>,
  {
    hand,
    machine,
    wishes,
  }: Readonly<{ hand: string; machine: string; wishes?: Wishes }>,
): string => {
  if (wishes) {
    const { hearts } = wishes[who]
    if (!alive) return `${NAMES[who]} is gone.`
    if (hearts >= HEARTS.most) return LOVED[who]
    if (hearts >= HEARTS.starts) return `${NAMES[who]} is glad that you stayed.`
    return `${NAMES[who]} is still here. Just.`
  }
  switch (who) {
    case "son":
      return alive ? "Toby is alive. He's asking for soup." : "Toby is dead."
    case "mother":
      if (trust <= -3) return "Nora hasn't looked at you since."
      return trust >= 3
        ? "Nora sleeps for the first time in days."
        : "Nora says good morning, and nothing else."
    case "mechanic":
      if (hand === "bad") return "Lorne will lose the hand."
      return machine === "mended"
        ? "Lorne sits by his machine, and is unbearable about it."
        : "Lorne says the machine won't last."
    case "cook":
      return trust > 0
        ? "Opal has set out bowls for tomorrow."
        : "Opal says that she's eaten."
  }
}
